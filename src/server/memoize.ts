import "server-only";

/** Wraps an async function so its result (or in-flight call) is reused for `ms`. Failures are not kept. */
export function memoizeFor<T>(ms: number, fn: () => Promise<T>): () => Promise<T> {
  let cached: { promise: Promise<T>; expiresAt: number } | null = null;
  return () => {
    const now = Date.now();
    if (cached && now < cached.expiresAt) return cached.promise;
    const promise = fn();
    cached = { promise, expiresAt: now + ms };
    promise.catch(() => {
      if (cached?.promise === promise) cached = null;
    });
    return promise;
  };
}
