// NPI (National Provider Identifier) Organizations implementation

import { NpiMethodArgs, SearchResponse, CodeResult } from './types.js';
import {
  validateTerms,
  validateMaxList,
  validateOffset,
  validateCount,
  validateAndProcessAdditionalQuery,
  makeApiRequest,
} from './utils.js';
import { DEFAULT_NPI_DISPLAY_FIELDS, decodeNpiRow, indexDisplayFields } from './npi-rows.js';

export async function searchNpiOrganizations(args: NpiMethodArgs): Promise<SearchResponse> {
  // Validate parameters
  const terms = validateTerms(args.terms);
  const maxList = validateMaxList(args.maxList);
  const offset = validateOffset(args.offset);
  const count = validateCount(args.count);

  // Set defaults for NPI Organizations
  const searchFields = args.searchFields || 'NPI,name.full,provider_type,addr_practice.full';
  const displayFields = args.displayFields || DEFAULT_NPI_DISPLAY_FIELDS;

  // Build API URL
  const params = new URLSearchParams({
    terms,
    maxList: maxList.toString(),
    count: count.toString(),
    offset: offset.toString(),
    sf: searchFields,
    df: displayFields,
    cf: 'NPI',
  });

  // Add optional parameters
  if (args.extraFields && typeof args.extraFields === 'string') {
    params.append('ef', args.extraFields.trim());
  }

  // Process and validate additionalQuery to handle parentheses issues
  const processedQuery = validateAndProcessAdditionalQuery(args.additionalQuery);
  if (processedQuery !== undefined) {
    params.append('q', processedQuery);
  } else if (
    args.additionalQuery &&
    typeof args.additionalQuery === 'string' &&
    args.additionalQuery.trim() === ''
  ) {
    // Handle the specific case of whitespace-only strings that tests expect to be added as empty parameter
    params.append('q', '');
  }

  const apiUrl = `https://clinicaltables.nlm.nih.gov/api/npi_org/v3/search?${params.toString()}`;

  try {
    const [totalCount, codes, extraData, displayStrings] = await makeApiRequest(apiUrl);

    // Transform the results into NPI Organizations format
    const columns = indexDisplayFields(displayFields);
    const results: CodeResult[] = [];
    if (Array.isArray(codes) && Array.isArray(displayStrings)) {
      for (let i = 0; i < codes.length; i++) {
        results.push(decodeNpiRow(codes[i], displayStrings[i], columns, extraData, i));
      }
    }

    return {
      method: 'npi-organizations',
      totalCount: totalCount || 0,
      results,
      pagination: {
        offset,
        count: results.length,
        hasMore: totalCount > offset + results.length,
      },
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to search NPI Organization records: ${error.message}`);
    }
    throw new Error('Failed to search NPI Organization records: Unknown error');
  }
}
