// Shared utilities for NLM Clinical Tables API methods

export function validateTerms(terms: any): string {
  if (!terms || typeof terms !== 'string') {
    throw new Error('The "terms" parameter is required and must be a string');
  }
  return terms.trim();
}

export function validateMaxList(maxList: any): number {
  return Math.min(Math.max(maxList || 7, 1), 500);
}

export function validateOffset(offset: any): number {
  return Math.max(offset || 0, 0);
}

export function validateCount(count: any): number {
  return Math.min(Math.max(count || 7, 1), 500);
}

// Keep the caller's Boolean grouping intact.
export function validateAndProcessAdditionalQuery(query?: string): string | undefined {
  return query?.trim() || undefined;
}

export async function makeApiRequest(url: string): Promise<any> {
  const endpoint = new URL(url);
  // Clinical Tables uses count with offset. Avoid sending conflicting page sizes.
  if (endpoint.searchParams.has('count')) endpoint.searchParams.delete('maxList');
  const response = await fetch(endpoint.href, {
    signal: AbortSignal.timeout(30000),
    headers: {
      'User-Agent': 'codes-mcp-server/0.1.2',
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  // Parse the API response format: [totalCount, codes, extraData, displayStrings, codeSystems]
  if (!Array.isArray(data) || !Number.isInteger(data[0]) || data[0] < 0 ||
      !Array.isArray(data[1]) || !Array.isArray(data[3]) || data[1].length !== data[3].length) {
    throw new Error('Invalid API response format');
  }

  const offset = Number(new URL(url).searchParams.get('offset') || 0);
  if (offset < data[0] && !data[1].length) throw new Error('Incomplete NLM result page');
  return data;
}
