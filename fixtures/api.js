globalThis.fetch = async (url, options) => {
  const params = new URL(url).searchParams;
  if (params.has('maxList')) throw new Error('Duplicate paging parameters');
  if (!options.signal) throw new Error('Missing timeout');
  if (params.get('terms') === 'incomplete') return Response.json([20, [], null, []]);
  if (params.get('terms') === 'bad') return Response.json([1, ['1'], null, []]);
  if (params.get('count') !== '3' || params.get('offset') !== '2') throw new Error('Invalid page');
  if (url.includes('/conditions/')) {
    return Response.json([3, ['123'], { request: [Object.fromEntries(params)] }, [['Example']]]);
  }
  if (url.includes('/npi_idv/') || url.includes('/npi_org/')) {
    const row = {
      NPI: '1000000001', 'name.full': 'Example', provider_type: 'Specialty',
      'addr_practice.full': '1 Test St',
    };
    const extra = {
      gender: ['F'], 'name.last': ['Last'], 'addr_practice.city': [''], licenses: [[{ number: 'L1' }]],
      'misc.is_org_subpart': [false],
    };
    return Response.json([3, [row.NPI], params.has('ef') ? extra : null,
      [params.get('df').split(',').map(field => row[field.trim()] ?? null)]]);
  }
  return Response.json([3, ['ABC'], null, [['Example', 'ABC']]]);
};
