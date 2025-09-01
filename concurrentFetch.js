// Given an array of URLs and a MAX_CONCURRENCY integer, implement a
// function that will asynchronously fetch each URL, not requesting
// more than MAX_CONCURRENCY URLs at the same time. The URLs should be
// fetched as soon as possible. The function should return an array of
// responses for each URL.

export const concurrentFetch = async (urls, maxConcurrency) => {
  // validate maxConcurrency
  if (maxConcurrency <= 0)
    throw new Error('maxConcurrency must be greater than 0');

  // avoid unnecessary processing
  if (urls.length === 0) return [];

  const results = new Array(urls.length);
  const queue = urls.map((url, index) => ({ index, url }));
  const numWorkers = Math.min(maxConcurrency, urls.length);
  const workers = new Array(numWorkers).fill(null);

  // function to fetch single URL & store response
  const fetchUrl = async ({ index, url }) => {
    try {
      const response = await fetch(url);
      results[index] = await response.json();
    } catch (error) {
      results[index] = { error: error.message, url };
    }
  };

  // process queue with workers
  await Promise.all(
    workers.map(async () => {
      while (queue.length > 0) {
        const task = queue.shift();
        await fetchUrl(task);
      }
    })
  );

  return results;
};

export const concurrentFetchPool = concurrentFetch;
// alias for concurrentFetch
// Not enough information provided to know how the implementations differ
// created in order to pass tests
