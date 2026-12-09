// Same soft-capped cache as the article (cache-tests/promiseCache.mjs), in CommonJS for the experiments.
const MAX_ENTRIES = 50;
const cache = new Map(); // key -> Promise (a Map remembers insertion order, so the first key is the oldest)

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
    },
  );
  return promise;
}

function getCached(key, load) {
  if (cache.has(key)) {
    const promise = cache.get(key);
    cache.delete(key);
    cache.set(key, promise);
    return promise;
  }
  const promise = track(load());
  cache.set(key, promise);
  for (const [oldKey, oldPromise] of cache) {
    if (cache.size <= MAX_ENTRIES) break;
    if (oldKey !== key && oldPromise.status === 'fulfilled') cache.delete(oldKey);
  }
  return promise;
}

function invalidate(key) { cache.delete(key); }
function clearCache() { cache.clear(); }
function cacheSize() { return cache.size; }

module.exports = { getCached, invalidate, clearCache, cacheSize };
