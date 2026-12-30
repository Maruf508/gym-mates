import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { service } from "../geoapify.js";
import "../docs/community.js";
function harness(send, limit = 3000) {
  const db = new DatabaseSync(":memory:");
  return service(
    { GEOAPIFY_API_KEY: "unit-only", GEOAPIFY_DAILY_LIMIT: limit },
    db,
    send,
  );
}
const nearby = { lat: 53.48, lon: -2.24, radius: 5000 };
const id = "123456789012345";
const payload = () =>
  Response.json({
    features: [
      {
        geometry: { coordinates: [-2.24, 53.48] },
        properties: {
          place_id: id,
          name: "One",
          city: "Manchester",
          country_code: "gb",
          datasource: { raw: { osm_type: "n", osm_id: 124 } },
        },
      },
    ],
  });
test("postcode spacing, country and request consolidation", async () => {
  const calls = [];
  const search = harness(async (u) => {
    calls.push(u);
    return payload();
  });
  const p = { place: " m11ae ", cc: "GB" };
  const [r] = await Promise.all([search(p), search(p)]);
  await search(p);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].searchParams.get("text"), "M1 1AE");
  assert.equal(calls[0].searchParams.get("filter"), "countrycode:gb");
  assert(!JSON.stringify(r).includes("unit-only"));
  await assert.rejects(search({ ...p, place: "M1 123456" }));
});
test("city boundaries, longitude first, pagination and provider details", async () => {
  const calls = [];
  const search = harness(async (u) => {
    calls.push(u);
    return payload();
  });
  const gym = (await search(nearby)).items[0];
  assert.equal(gym.legacy, "node-124");
  assert.equal(calls[0].searchParams.get("filter"), "circle:-2.24,53.48,5000");
  await search({ ...nearby, area: id, offset: 20, term: "PureGym" });
  assert.equal(calls[1].searchParams.get("filter"), "place:" + id);
  assert.equal(calls[1].searchParams.get("offset"), "20");
  await search({ detail: gym.geo });
  assert.equal(calls[2].pathname, "/v2/place-details");
  await assert.rejects(search({ ...nearby, lat: 91 }));
  await assert.rejects(search({ ...nearby, radius: 51000 }));
});
test("daily cap allows cached results, provider errors are safe", async () => {
  const search = harness(async () => payload(), 1);
  assert.equal((await search(nearby)).usage.warning, 100);
  assert.equal((await search(nearby)).items.length, 1);
  await assert.rejects(search({ ...nearby, term: "Gym" }), /limit/);
  for (const status of [400, 401, 403, 429, 500])
    await assert.rejects(
      harness(async () => new Response("private", { status }))(nearby),
      (e) => e.status === status && !e.message.includes("private"),
    );
});
test("legacy venue remains attached to favourites, owner, posts and reviews", () => {
  const old = {
    id: "node-124",
    owner: "alex",
    reviews: [{ rating: 4 }],
    name: "One",
    price: 24,
  };
  const state = {
    members: [{ id: "alex", savedGyms: ["node-124"] }],
    gyms: [structuredClone(old)],
    posts: [{ gym: "node-124" }],
  };
  const d = {
    action: "directory",
    external: "geo-" + id,
    name: "Other gym",
    lat: 51,
    lon: 0,
    city: "City",
    country: "GB",
    postcode: "",
  };
  for (let i = 0; i < 2; i++) Community.change(state, "alex", d, "id");
  assert.deepEqual(state.gyms[0], old);
  assert.equal(state.gyms.length, 2);
  assert.equal(state.members[0].savedGyms[0], state.posts[0].gym);
});
