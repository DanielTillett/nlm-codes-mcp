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
  return Response.json([3, ['ABC'], null, [['Example', 'ABC']]]);
};
