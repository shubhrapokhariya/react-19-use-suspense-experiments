// An earlier, simpler cache used by e4. It tracks "settled" in a side object and does NOT set
// promise.status, so it cannot skip the fallback for an already-resolved Promise (e5 covers that).
const MAX_ENTRIES = 50;
const cache = new Map();

function getUser(id, fetchUser) {
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cache.set(id, hit);
    return hit.promise;
  }
  const entry = { settled: false, promise: null };
  entry.promise = fetchUser(id);
  entry.promise.then(
    () => { entry.settled = true; },
    () => { entry.settled = true; },
  );
  cache.set(id, entry);
  for (const [key, e] of cache) {
    if (cache.size <= MAX_ENTRIES) break;
    if (e.settled && key !== id) cache.delete(key);
  }
  return entry.promise;
}

function invalidateUser(id) { cache.delete(id); }
function clearUserCache() { cache.clear(); }
function _size() { return cache.size; }

module.exports = { getUser, invalidateUser, clearUserCache, _size };
