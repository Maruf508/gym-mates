// Only the Node process can read the key. Never forward provider errors or credentials.
export function quoteService(key, send = fetch) {
  const cache = new Map();
  const routes = {
    daily: "quoteoftheday",
    random: "randomquotes",
    browse: "quotes",
  };
  return async (kind) => {
    if (!key || !Object.hasOwn(routes, kind)) return null;
    const now = Date.now(),
      previous = cache.get(kind);
    if (previous?.expires > now) return previous.result;
    const expires =
      kind === "daily"
        ? (Math.floor(now / 86400000) + 1) * 86400000
        : now + (kind === "random" ? 15000 : 3600000);
    const result = (async () => {
      try {
        const r = await send("https://api.api-ninjas.com/v2/" + routes[kind], {
          headers: { "X-Api-Key": key },
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        if (!r.ok) return null;
        const raw = await r.json(),
          item = Array.isArray(raw) ? raw[0] : raw;
        if (typeof item?.quote !== "string" || !item.quote.trim()) return null;
        return {
          text: item.quote,
          author: typeof item.author === "string" ? item.author : "Unknown",
        };
      } catch {
        return null;
      }
    })();
    cache.set(kind, { expires, result });
    const value = await result;
    if (!value) cache.set(kind, { expires: now + 60000, result });
    return value;
  };
}
