// promiseCache.js (soft-capped Promise cache from the article; same code as the MDX)
// - Same key returns the same Promise, so use() never sees a "new" one.
// - Settled Promises are tagged with status/value/reason, so use() can read them without suspending.
// - Pending and rejected Promises are never evicted automatically; only fulfilled ones are.

const MAX_ENTRIES = 50;
const cache = new Map(); // key -> Promise (Map keeps insertion order: oldest first)

function track(promise) {
  promise.status = 'pending';
  promise.then(
    (value) => {
      promise.status = 'fulfilled';
      promise.value = value;
    },
    (reason) => {
      promise.status = 'rejected';
      promise.reason = reason;
    }
  );
  return promise;
}

export function getCached(key, load) {
  if (cache.has(key)) {
    const promise = cache.get(key);
    cache.delete(key); // move to the "newest" end
    cache.set(key, promise);
    return promise;
  }

  const promise = track(load());
  cache.set(key, promise);

  for (const [oldKey, oldPromise] of cache) {
    if (cache.size <= MAX_ENTRIES) break;
    // Only evict fulfilled entries. Pending ones are still needed, and rejected ones
    // must stay until invalidate() so the error can actually reach the Error Boundary.
    if (oldKey !== key && oldPromise.status === 'fulfilled') cache.delete(oldKey);
  }

  return promise;
}

export function invalidate(key) {
  cache.delete(key);
}

export function clearCache() {
  cache.clear();
}

export function cacheSize() { return cache.size; }
