import { describe, test, beforeEach, afterEach, expect, vi } from 'vitest';
import { concurrentFetch, concurrentFetchPool } from './concurrentFetch.js';

// Constants to make tests more explicit
const MAX_CONCURRENCY_DEFAULT = 3;
const MAX_CONCURRENCY_LIMITED = 2;
const MAX_CONCURRENCY_SEQUENTIAL = 1;
const MAX_CONCURRENCY_HIGH = 10;
const MAX_CONCURRENCY_INVALID_ZERO = 0;
const MAX_CONCURRENCY_INVALID_NEGATIVE = -1;

// Mock global fetch
global.fetch = vi.fn();

describe('concurrentFetch', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  afterEach(() => {
    if (vi.isFakeTimers()) {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    }
  });

  test('should process empty URLs array', async () => {
    const result = await concurrentFetch([], MAX_CONCURRENCY_DEFAULT);
    expect(result).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('should process a single URL', async () => {
    const mockResponse = { data: 'test' };
    fetch.mockResolvedValueOnce({
      json: () => Promise.resolve(mockResponse),
    });

    const result = await concurrentFetch(
      ['http://example.com'],
      MAX_CONCURRENCY_DEFAULT
    );

    expect(result).toEqual([mockResponse]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('http://example.com');
  });

  test('should maintain response order', async () => {
    const urls = [
      'http://example.com/1',
      'http://example.com/2',
      'http://example.com/3',
    ];

    // Mock responses in specific order
    fetch
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ id: 1 }),
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ id: 2 }),
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ id: 3 }),
      });

    const result = await concurrentFetch(urls, MAX_CONCURRENCY_DEFAULT);

    expect(result).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('should limit concurrency correctly', async () => {
    const urls = Array.from({ length: 5 }, (_, i) => `http://example.com/${i}`);
    let activeFetches = 0;
    let maxConcurrentFetches = 0;

    fetch.mockImplementation(() => {
      activeFetches++;
      maxConcurrentFetches = Math.max(maxConcurrentFetches, activeFetches);

      return Promise.resolve({
        json: () =>
          Promise.resolve({ success: true }).then((result) => {
            activeFetches--;
            return result;
          }),
      });
    });

    const result = await concurrentFetch(urls, MAX_CONCURRENCY_LIMITED);

    expect(maxConcurrentFetches).toBeLessThanOrEqual(MAX_CONCURRENCY_LIMITED);
    expect(result).toHaveLength(5);
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  test('should handle errors without affecting other requests', async () => {
    const urls = [
      'http://example.com/success',
      'http://example.com/error',
      'http://example.com/success2',
    ];

    fetch
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true }),
      })
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ success: true }),
      });

    const result = await concurrentFetch(urls, MAX_CONCURRENCY_LIMITED);

    expect(result).toEqual([
      { success: true },
      { error: 'Network error', url: 'http://example.com/error' },
      { success: true },
    ]);
  });

  test('should process immediately when maxConcurrency is greater than URLs count', async () => {
    const urls = ['http://example.com/1', 'http://example.com/2'];

    fetch.mockResolvedValue({
      json: () => Promise.resolve({ data: 'test' }),
    });

    const result = await concurrentFetch(urls, MAX_CONCURRENCY_HIGH);

    expect(result).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('should work with maxConcurrency = 1 (sequential)', async () => {
    const urls = [
      'http://example.com/1',
      'http://example.com/2',
      'http://example.com/3',
    ];
    let activeFetches = 0;
    let maxConcurrentFetches = 0;

    fetch.mockImplementation((url) => {
      activeFetches++;
      maxConcurrentFetches = Math.max(maxConcurrentFetches, activeFetches);

      return Promise.resolve({
        json: () =>
          Promise.resolve({ url }).then((result) => {
            activeFetches--;
            return result;
          }),
      });
    });

    const result = await concurrentFetch(urls, MAX_CONCURRENCY_SEQUENTIAL);

    expect(maxConcurrentFetches).toBe(MAX_CONCURRENCY_SEQUENTIAL);
    expect(result).toHaveLength(3);
  });

  test('should throw error for invalid maxConcurrency', async () => {
    await expect(
      concurrentFetch(['http://example.com'], MAX_CONCURRENCY_INVALID_ZERO)
    ).rejects.toThrow('maxConcurrency must be greater than 0');

    await expect(
      concurrentFetch(['http://example.com'], MAX_CONCURRENCY_INVALID_NEGATIVE)
    ).rejects.toThrow('maxConcurrency must be greater than 0');
  });
});

describe('concurrentFetchPool', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  test('should work with pool method', async () => {
    const urls = ['http://example.com/1', 'http://example.com/2'];

    fetch.mockResolvedValue({
      json: () => Promise.resolve({ success: true }),
    });

    const result = await concurrentFetchPool(urls, MAX_CONCURRENCY_LIMITED);

    expect(result).toEqual([{ success: true }, { success: true }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
