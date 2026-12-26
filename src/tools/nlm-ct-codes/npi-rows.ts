// Row decoding shared by the NPI individual and organization searches

import { CodeResult } from './types.js';

export const DEFAULT_NPI_DISPLAY_FIELDS = 'NPI,name.full,provider_type,addr_practice.full';

// Clinical Tables extra fields and the public result keys they fill
const EXTRA_FIELD_KEYS: ReadonlyArray<readonly [field: string, key: keyof CodeResult]> = [
  ['name.last', 'lastName'],
  ['name.first', 'firstName'],
  ['name.middle', 'middleName'],
  ['name.credential', 'credential'],
  ['name.prefix', 'namePrefix'],
  ['name.suffix', 'nameSuffix'],
  ['addr_practice.line1', 'practiceAddressLine1'],
  ['addr_practice.line2', 'practiceAddressLine2'],
  ['addr_practice.city', 'practiceCity'],
  ['addr_practice.state', 'practiceState'],
  ['addr_practice.zip', 'practiceZip'],
  ['addr_practice.phone', 'practicePhone'],
  ['addr_practice.fax', 'practiceFax'],
  ['addr_practice.country', 'practiceCountry'],
  ['addr_mailing.full', 'mailingAddress'],
  ['addr_mailing.line1', 'mailingAddressLine1'],
  ['addr_mailing.line2', 'mailingAddressLine2'],
  ['addr_mailing.city', 'mailingCity'],
  ['addr_mailing.state', 'mailingState'],
  ['addr_mailing.zip', 'mailingZip'],
  ['addr_mailing.phone', 'mailingPhone'],
  ['addr_mailing.fax', 'mailingFax'],
  ['addr_mailing.country', 'mailingCountry'],
  ['name_other.full', 'otherNameFull'],
  ['name_other.last', 'otherNameLast'],
  ['name_other.first', 'otherNameFirst'],
  ['name_other.middle', 'otherNameMiddle'],
  ['name_other.credential', 'otherNameCredential'],
  ['name_other.prefix', 'otherNamePrefix'],
  ['name_other.suffix', 'otherNameSuffix'],
  ['other_ids', 'otherIds'],
  ['licenses', 'licenses'],
  ['misc.auth_official.last', 'authorizedOfficialLast'],
  ['misc.auth_official.first', 'authorizedOfficialFirst'],
  ['misc.auth_official.middle', 'authorizedOfficialMiddle'],
  ['misc.auth_official.credential', 'authorizedOfficialCredential'],
  ['misc.auth_official.title', 'authorizedOfficialTitle'],
  ['misc.auth_official.prefix', 'authorizedOfficialPrefix'],
  ['misc.auth_official.suffix', 'authorizedOfficialSuffix'],
  ['misc.auth_official.phone', 'authorizedOfficialPhone'],
  ['misc.replacement_NPI', 'replacementNPI'],
  ['misc.EIN', 'ein'],
  ['misc.enumeration_date', 'enumerationDate'],
  ['misc.last_update_date', 'lastUpdateDate'],
  ['misc.is_sole_proprietor', 'isSoleProprietor'],
  ['misc.is_org_subpart', 'isOrgSubpart'],
  ['misc.parent_LBN', 'parentLBN'],
  ['misc.parent_TIN', 'parentTIN'],
];

// These flags are kept even when the provider returns an empty or false value
const FLAG_FIELDS = new Set(['misc.is_sole_proprietor', 'misc.is_org_subpart']);

/** Map each requested display field to its column in the returned rows. */
export function indexDisplayFields(displayFields: string): Map<string, number> {
  const columns = new Map<string, number>();
  displayFields.split(',').forEach((field, index) => {
    const name = field.trim();
    if (!columns.has(name)) columns.set(name, index);
  });
  return columns;
}

/** Decode one row. Display fields that were not requested are returned as empty strings. */
export function decodeNpiRow(
  npi: string,
  displayRow: unknown,
  columns: Map<string, number>,
  extraData: Record<string, any[]> | null | undefined,
  rowIndex: number
): CodeResult {
  const display = (field: string): string => {
    const column = columns.get(field);
    if (column === undefined || !Array.isArray(displayRow) || column >= displayRow.length) return '';
    return displayRow[column];
  };

  const result: CodeResult = {
    code: npi,
    npi,
    fullName: display('name.full'),
    providerType: display('provider_type'),
    practiceAddress: display('addr_practice.full'),
  };

  for (const [field, key] of EXTRA_FIELD_KEYS) {
    const value = extraData?.[field]?.[rowIndex];
    if (FLAG_FIELDS.has(field) ? value !== undefined : value) {
      Object.assign(result, { [key]: value });
    }
  }
  return result;
}
