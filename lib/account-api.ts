"use client";

type CachedRead = { request: Promise<Response>; freshUntil: number };
const reads = new Map<string, CachedRead>();
let writesInFlight = 0;

/** Coalesce reads from different widgets and reuse recent results across tabs. */
export async function fetchAccountApi(path: string, init: RequestInit) {
  const method = init.method ?? "GET";
  if (method !== "GET") {
    writesInFlight += 1;
    reads.clear();
    try {
      return await fetch(path, init);
    } finally {
      // A server action can update more than one resource, even on a partial failure.
      writesInFlight -= 1;
      reads.clear();
    }
  }

  const authorization = new Headers(init.headers).get("Authorization");
  if (!authorization || init.signal || writesInFlight > 0) return fetch(path, init);
  const key = `${authorization} ${path}`;
  const now = Date.now();

  for (const [cachedKey, entry] of reads) {
    if (entry.freshUntil <= now) reads.delete(cachedKey);
  }
  const cached = reads.get(key);
  if (cached) return (await cached.request).clone();

  const ttl = path === "/api/notifications" ? 10000 : 5000;
  const entry: CachedRead = {
    freshUntil: Infinity,
    request: fetch(path, init),
  };
  reads.set(key, entry);
  try {
    const response = await entry.request;
    if (response.ok) {
      entry.freshUntil = Date.now() + ttl;
    } else if (reads.get(key) === entry) {
      reads.delete(key);
    }
    return response.clone();
  } catch (error) {
    if (reads.get(key) === entry) reads.delete(key);
    throw error;
  }
}
