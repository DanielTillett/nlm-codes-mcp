import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const client = new Client({ name: 'test', version: '1' });
const name = 'nlm_ct_codes';
before(async () => {
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['--import', './fixtures/api.js', 'build/index.js'],
  }));
  assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), [name]);
});
after(() => client.close());

async function call(method, args = {}) {
  const result = await client.callTool({ name, arguments: { method, ...args } });
  const text = result.content[0].text;
  if (result.isError) throw new Error(text);
  return JSON.parse(text);
}

test('forwards documented field names, grouping and pagination', async () => {
  const rows = await call('conditions', { terms: ' example ', maxList: 3, offset: 2,
    searchFields: 'name', displayFields: 'name', additionalQuery: 'a OR (b AND c)' });
  assert.equal(rows[0].request.terms, 'example');
  assert.equal(rows[0].request.df, 'name');
  assert.equal(rows[0].request.sf, 'name');
  assert.equal(rows[0].request.q, 'a OR (b AND c)');
});

test('uses returned codes independently of display column order', async () => {
  const page = await call('icd-10-cm', { terms: 'example', displayFields: 'name,code', count: 3, offset: 2 });
  assert.deepEqual(page.results, [{ code: 'ABC', name: 'Example' }]);
  assert.equal(page.pagination.hasMore, false);
});

test('rejects invalid input and inconsistent upstream rows', async () => {
  await assert.rejects(call('conditions', { terms: '  ' }), /terms/);
  await assert.rejects(call('conditions', { terms: 'x', offset: 7499 }), /offset/);
  await assert.rejects(call('conditions', { terms: 'bad' }), /Invalid API response/);
});

test('does not advertise more results after an incomplete page', async () => {
  await assert.rejects(call('icd-10-cm', { terms: 'incomplete' }), /Incomplete NLM/);
});

const npiMethods = ['npi-individuals', 'npi-organizations'];
const npiRow = { code: '1000000001', npi: '1000000001', fullName: '', providerType: '', practiceAddress: '' };

test('maps NPI display columns by name in any order', async () => {
  const complete = { ...npiRow, fullName: 'Example', providerType: 'Specialty', practiceAddress: '1 Test St' };
  const cases = [
    [{}, complete],
    [{ displayFields: 'NPI,provider_type,name.full,addr_practice.full' }, complete],
    [{ df: 'addr_practice.full, name.full, provider_type, NPI' }, complete],
    [{ displayFields: 'provider_type,NPI' }, { ...npiRow, providerType: 'Specialty' }],
    [{ displayFields: 'name.full' }, { ...npiRow, fullName: 'Example' }],
    [{ displayFields: 'gender,name.full' }, { ...npiRow, fullName: 'Example' }],
  ];
  for (const method of npiMethods) {
    for (const [fields, expected] of cases) {
      const page = await call(method, { terms: 'example', count: 3, offset: 2, ...fields });
      assert.deepEqual(page.results, [expected], method + ' ' + JSON.stringify(fields));
    }
  }
});

test('keeps NPI extra fields under their existing keys', async () => {
  for (const method of npiMethods) {
    const page = await call(method, { terms: 'example', count: 3, offset: 2,
      displayFields: 'name.full', extraFields: 'gender,name.last,addr_practice.city,licenses,misc.is_org_subpart' });
    assert.deepEqual(page.results, [{
      ...npiRow, fullName: 'Example', lastName: 'Last', licenses: [{ number: 'L1' }], isOrgSubpart: false,
      ...(method === 'npi-individuals' ? { gender: 'F' } : {}),
    }]);
  }
});
