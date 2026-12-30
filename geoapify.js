import "./docs/geo.js";
const categories = "sport.fitness.fitness_centre,sport.fitness.gym";
const validId = (id) =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{10,300}$/.test(id);
function fail(message, status = 400) {
  throw Object.assign(Error(message), { status, public: true });
}
function read(f) {
  const p = f.properties || {},
    [lon, lat] = f.geometry?.coordinates || [];
  if (!validId(p.place_id) || !Geo.valid(lat, lon)) return;
  const city = p.city || p.town || p.village || p.municipality || "";
  const a = {
    lat,
    lon,
    id: p.place_id,
    city,
    country: p.country_code?.toUpperCase() || "",
    postcode: p.postcode || "",
    type: p.result_type,
    state: p.state,
    bbox: f.bbox,
  };
  const name =
    [
      ...new Set(
        [
          p.housenumber,
          p.street,
          p.suburb,
          city,
          p.postcode,
          p.state,
          p.country,
        ].filter(Boolean),
      ),
    ].join(", ") || p.formatted;
  const raw = p.datasource?.raw || {},
    t = {};
  for (const [k, v] of Object.entries({
    ...raw,
    "addr:street": p.street || raw["addr:street"],
    "addr:housenumber": p.housenumber || raw["addr:housenumber"],
    website: p.website || raw.website,
    phone: p.contact?.phone || raw.phone,
    email: p.contact?.email || raw.email,
    opening_hours: p.opening_hours || raw.opening_hours,
    brand: p.brand || raw.brand,
    operator: p.operator || raw.operator,
    categories: p.categories?.join(", "),
  })) {
    if (typeof v === "string" || typeof v === "number")
      t[k] = String(v).slice(0, 600);
  }
  const legacy =
    raw.osm_type && raw.osm_id
      ? { n: "node", w: "way", r: "relation" }[raw.osm_type[0].toLowerCase()] +
        "-" +
        raw.osm_id
      : null;
  return {
    area: { ...a, name },
    gym: {
      ...a,
      id: "geo-" + p.place_id,
      geo: p.place_id,
      legacy,
      t,
      name: p.name || p.brand || raw.name || "Unnamed fitness centre",
      reviews: [],
    },
  };
}
export function service(env = process.env, db, send = fetch) {
  const cache = new Map(),
    pending = new Map();
  db.exec(
    "CREATE TABLE IF NOT EXISTS geocredits(day TEXT PRIMARY KEY,used INTEGER)",
  );
  const max = Math.min(
    3000,
    Math.max(1, Number(env.GEOAPIFY_DAILY_LIMIT) || 3000),
  );
  let next = 0;
  const date = () => new Date().toISOString().slice(0, 10);
  function usage() {
    const used =
      db.prepare("SELECT used FROM geocredits WHERE day=?").get(date())?.used ||
      0;
    return {
      used,
      max,
      warning: [100, 90, 75, 50].find((n) => used * 100 >= n * max) || 0,
    };
  }
  async function get(path, params) {
    const key = path + new URLSearchParams(params);
    if (cache.get(key)?.until > Date.now()) return cache.get(key).data;
    if (pending.has(key)) return pending.get(key);
    if (!env.GEOAPIFY_API_KEY)
      fail("Live gym search needs a Geoapify server key.", 503);
    if (usage().used >= max)
      fail("Daily gym search limit reached. Try tomorrow.", 429);
    const start = Math.max(next, Date.now());
    if (start - Date.now() > 4000)
      fail("Please wait before searching again.", 429);
    next = start + 225;
    db.prepare(
      "INSERT INTO geocredits VALUES(?,1) ON CONFLICT(day) DO UPDATE SET used=used+1",
    ).run(date());
    const task = (async () => {
      await new Promise((r) => setTimeout(r, Math.max(0, start - Date.now())));
      const u = new URL(
        path,
        env.GEOAPIFY_BASE_URL || "https://api.geoapify.com",
      );
      if (u.protocol !== "https:")
        fail("Check the provider configuration.", 503);
      u.search = new URLSearchParams({
        ...params,
        apiKey: env.GEOAPIFY_API_KEY,
      });
      let r;
      try {
        r = await send(u, {
          redirect: "error",
          signal: AbortSignal.timeout(26000),
        });
      } catch {
        fail("Gym search timed out or disconnected. Retry shortly.", 503);
      }
      if (!r.ok)
        fail(
          [401, 403].includes(r.status)
            ? "Geoapify rejected the server key."
            : r.status === 429
              ? "Geoapify limit reached. Please try later."
              : r.status === 400
                ? "Location or boundary not recognised."
                : "Gym search temporarily unavailable.",
          r.status,
        );
      const body = await r.json();
      if (!Array.isArray(body.features))
        fail("Incomplete location response.", 502);
      const data = body.features.map(read).filter(Boolean);
      if (body.features.length && !data.length)
        fail("Location coordinates unavailable.", 502);
      if (cache.size >= 200) cache.delete(cache.keys().next().value);
      cache.set(key, { data, until: Date.now() + 900000 });
      return data;
    })();
    pending.set(key, task);
    try {
      return await task;
    } finally {
      pending.delete(key);
    }
  }
  return async (b) => {
    let items;
    if (b.detail) {
      if (!validId(b.detail)) fail("Invalid gym.");
      items = (
        await get("/v2/place-details", { id: b.detail, features: "details" })
      ).map((x) => x.gym);
    } else if (typeof b.place === "string") {
      let text = b.place.trim().replace(/\s+/g, " ");
      if (!/^[A-Z]{2}$/.test(b.cc) || text.length < 2 || text.length > 130)
        fail("Enter a location and country.");
      if (
        b.cc === "GB" &&
        !b.suggest &&
        /^[a-z]{1,2}\d[\da-z ]*$/i.test(text)
      ) {
        text = text.toUpperCase().replaceAll(" ", "");
        if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(text))
          text = text.slice(0, -3) + " " + text.slice(-3);
        else if (!/^[A-Z]{1,2}\d[A-Z\d]?$/.test(text))
          fail("Check the postcode, for example M1 1AE.");
      }
      items = (
        await get("/v1/geocode/" + (b.suggest ? "autocomplete" : "search"), {
          text,
          filter: "countrycode:" + b.cc.toLowerCase(),
          limit: 5,
        })
      ).map((x) => x.area);
    } else {
      const { lat, lon, radius, area, term = "", offset = 0 } = b;
      if (
        !Geo.valid(lat, lon) ||
        !Number.isInteger(radius) ||
        radius < 500 ||
        radius > 50000 ||
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset > 980 ||
        offset % 20 ||
        typeof term !== "string" ||
        term.length > 100 ||
        (area && !validId(area))
      )
        fail("Check the search area or gym name.");
      const params = {
        categories,
        limit: 20,
        offset,
        bias: "proximity:" + lon + "," + lat,
        ...(term ? { name: term } : {}),
      };
      const circle = "circle:" + lon + "," + lat + "," + radius;
      const run = (filter) => get("/v2/places", { ...params, filter });
      let rows;
      try {
        rows = await run(area ? "place:" + area : circle);
      } catch (e) {
        if (!area || e.status !== 400) throw e;
        rows = await run(circle);
      }
      if (!rows.length && area && !offset) rows = await run(circle);
      items = rows.map((x) => x.gym);
    }
    return { items, usage: usage() };
  };
}
