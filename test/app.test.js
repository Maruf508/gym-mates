import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import sharp from "sharp";
import { createApp } from "../server.js";
const app = createApp(":memory:"),
  db = app.locals.db;
let server, url, alice, bob;
const password = "horse-bike-cafe-341";
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/api/";
});
after(() => {
  server.close();
  db.close();
});
async function call(route, body, cookie = "") {
  const form = body instanceof FormData;
  return fetch(url + route, {
    method: body ? "POST" : "GET",
    headers: {
      "X-Gym": "1",
      cookie,
      ...(!form && { "Content-Type": "application/json" }),
    },
    body: !body ? undefined : form ? body : JSON.stringify(body),
  });
}
const auth = (handle, action = "register", pw = password) =>
  call("auth", { handle, action, password: pw });
const token = (r) => r.headers.get("set-cookie").split(";")[0];
const state = async (c) => (await call("state", null, c)).json();
const update = (cookie, action, target, extra = {}) =>
  call("change", { action, target, ...extra }, cookie);
const post = { category: "Running", text: "Intervals", tags: "#run" };
test("six example posts and no guest writes", async () => {
  assert.equal((await state()).posts.length, 6);
  assert.equal((await update("", "post", "", post)).status, 401);
  assert.equal((await fetch(url + "change", { method: "POST" })).status, 403);
});
test("account validation and independent salted password hashes", async () => {
  assert.equal((await auth("alice", "register", "abc")).status, 400);
  assert.equal((await auth("bad name")).status, 400);
  const r = await auth("alice");
  assert.match(r.headers.get("set-cookie"), /HttpOnly.*SameSite=Strict/i);
  alice = token(r);
  bob = token(await auth("bobby"));
  const rows = db.prepare("SELECT * FROM accounts").all();
  assert.notEqual(rows[0].salt, rows[1].salt);
  assert.notDeepEqual(rows[0].hash, rows[1].hash);
  assert.equal(rows[0].hash.length, 64);
  assert.equal((await auth("alice")).status, 400);
  assert.equal(
    (await auth("alice", "login", "incorrect-password")).status,
    401,
  );
  assert.equal(
    (await state(token(await auth("alice", "login")))).actor,
    "alice",
  );
});
test("create, edit and delete require authorship, supplied image URLs ignored", async () => {
  await update(alice, "post", "", {
    ...post,
    image: "external",
    author: "bobby",
  });
  const p = (await state()).posts[0];
  assert.equal(p.image, "");
  assert.equal(p.author, "alice");
  for (const action of ["edit", "delete"])
    assert.equal((await update(bob, action, p.id, post)).status, 400);
  await update(alice, "edit", p.id, { ...post, text: "Long run" });
  assert.equal((await state()).posts[0].text, "Long run");
  await update(alice, "delete", p.id);
  assert.equal((await state()).posts.length, 6);
});
test("following, likes and private bookmarks toggle", async () => {
  assert.equal((await update(alice, "follow", "alice")).status, 400);
  for (let i = 0; i < 2; i++) {
    for (const a of ["like", "save", "follow"])
      await update(alice, a, a === "follow" ? "bobby" : "workout0");
    const s = await state(alice),
      m = s.members.find((x) => x.id === "alice");
    assert.equal(m.following.includes("bobby"), !i);
    assert.equal(s.posts[0].likes.includes("alice"), !i);
    assert.equal(m.saved.includes("workout0"), !i);
    assert.equal(
      (await state(bob)).members.find((x) => x.id === "alice").saved,
      undefined,
    );
  }
});
test("comment author can remove comment, others cannot", async () => {
  await update(alice, "comment", "workout0", { text: "Great" });
  const comment = (await state()).posts[0].comments.at(-1).id;
  assert.equal(
    (await update(bob, "removeComment", "workout0", { comment })).status,
    400,
  );
  assert.equal(
    (await update(alice, "removeComment", "workout0", { comment })).status,
    200,
  );
});
test("invalid content never persists", async () => {
  for (const props of [
    { text: " " },
    { text: "a".repeat(801) },
    { category: "fake" },
  ])
    assert.equal(
      (await update(alice, "post", "", { ...post, ...props })).status,
      400,
    );
  assert.equal((await state()).posts.length, 6);
});
const png = await sharp({
  create: { width: 8, height: 8, channels: 3, background: "red" },
})
  .png()
  .withMetadata()
  .toBuffer();
function upload(bytes, type = "image/png") {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...post, action: "post" }))
    form.append(k, v);
  form.append("image", new Blob([bytes], { type }), "lift.png");
  return call("change", form, alice);
}
test("rejects invalid, mislabeled and oversized photos", async () => {
  for (const r of [
    await upload("fake"),
    await upload(png, "image/jpeg"),
    await upload(Buffer.alloc(5242881)),
  ])
    assert.equal(r.status, 400);
  assert.equal((await state()).posts.length, 6);
});
test("uploaded image is re-encoded, metadata removed and deleted with post", async () => {
  assert.equal((await upload(png)).status, 200);
  const p = (await state()).posts[0],
    link = new URL(p.image, url);
  const r = await fetch(link);
  assert.equal(r.headers.get("content-type"), "image/webp");
  assert.equal(
    (await sharp(Buffer.from(await r.arrayBuffer())).metadata()).exif,
    undefined,
  );
  await update(alice, "delete", p.id);
  assert.equal((await fetch(link)).status, 404);
});
test("logout invalidates the session", async () => {
  await call("logout", {}, alice);
  assert.equal((await state(alice)).actor, null);
  assert.equal((await update(alice, "like", "workout1")).status, 401);
});
test("message privacy across separate HTTP sessions", async () => {
  const first = token(await auth("alice", "login")),
    other = token(await auth("charlie"));
  await update(first, "invite", "bobby");
  assert.equal((await state(other)).invites.length, 0);
  await update(bob, "accept", "alice");
  assert.equal(
    (await update(first, "message", "bobby", { text: "Saturday?" })).status,
    200,
  );
  assert.equal((await state(bob)).messages.at(-1).text, "Saturday?");
  assert.equal((await state(other)).messages.length, 0);
  assert.equal((await state()).messages.length, 0);
  assert.equal(
    (await update(other, "message", "alice", { text: "Friday?" })).status,
    400,
  );
});
