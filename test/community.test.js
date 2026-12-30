import test from "node:test";
import assert from "node:assert/strict";
import { quoteService } from "../quotes.js";
import "../docs/community.js";
const { seed, privateView, change } = globalThis.Community;
test("friendship requires consent and messages are visible only to participants", () => {
  const s = seed(),
    a = "mia",
    b = "ayla";
  const send = () =>
    change(s, a, { action: "message", target: b, text: "Training?" }, "msg");
  assert.throws(send);
  change(s, a, { action: "invite", target: b });
  assert.throws(() => change(s, a, { action: "accept", target: b }));
  change(s, b, { action: "accept", target: a });
  send();
  for (const actor of [a, b, "theo", undefined]) {
    const view = privateView(structuredClone(s), actor);
    assert.equal(view.messages.length, [a, b].includes(actor) ? 1 : 0);
  }
  change(s, b, { action: "unfriend", target: a });
  assert.throws(send);
});
test("gym reviews update and posting requires a valid gym", () => {
  const s = seed();
  change(
    s,
    "mia",
    {
      action: "gym",
      name: "Test Gym",
      city: "London",
      country: "GB",
      postcode: "E1 4NS",
    },
    "club",
  );
  for (const rating of ["3", "5"])
    change(s, "mia", {
      action: "review",
      target: "club",
      rating,
      text: "Great",
    });
  assert.equal(s.gyms[0].reviews.length, 1);
  assert.equal(s.gyms[0].reviews[0].rating, 5);
  const d = {
    action: "post",
    text: "Squats",
    category: "Strength",
    gym: "club",
    tags: "",
  };
  change(s, "mia", d, "session");
  assert.equal(s.posts[0].gym, "club");
  assert.throws(() => change(s, "mia", { ...d, gym: "invalid" }, "bad"));
});
test("playlist service allowlist and deletion rights", () => {
  const s = seed(),
    d = {
      action: "playlist",
      title: "Sets",
      style: "House",
      url: "https://open.spotify.com/playlist/example",
    };
  assert.throws(() =>
    change(s, "mia", { ...d, url: "https://example.org" }, "x"),
  );
  change(s, "mia", d, "mix");
  assert.throws(() => change(s, "theo", { action: "unlist", target: "mix" }));
  change(s, "mia", { action: "unlist", target: "mix" });
});
test("provider routes, cache and fallback", async () => {
  const calls = [];
  const q = quoteService("test", async (url, opts) => {
    assert.equal(opts.headers["X-Api-Key"], "test");
    calls.push(url.split("/").pop());
    return Response.json([{ quote: "A new day", author: "Example" }]);
  });
  for (const k of ["daily", "daily", "random", "browse"])
    assert.equal((await q(k)).text, "A new day");
  assert.deepEqual(calls, ["quoteoftheday", "randomquotes", "quotes"]);
  assert.equal(await quoteService(null)("daily"), null);
  assert.equal(
    await quoteService("test", async () => {
      throw Error();
    })("daily"),
    null,
  );
});
