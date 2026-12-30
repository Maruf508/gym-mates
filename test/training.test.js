import assert from "node:assert/strict";
import test from "node:test";
import { provider } from "../fitness.js";
import { createApp } from "../server.js";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import vm from "node:vm";
test("imperial conversion and local calculator", () => {
  const ctx = {
    document: { addEventListener() {} },
    location: { pathname: "/" },
  };
  vm.runInNewContext(
    readFileSync("docs/train.js", "utf8") + ";this.training=Training",
    ctx,
  );
  const x = ctx.training.metric({
    units: "Imperial",
    feet: 5,
    inches: 10,
    weight: 165,
  });
  assert.equal(x.height, 177.8);
  assert.ok(Math.abs(x.weight - 74.84) < 0.01);
  const v = ctx.training.estimate({
    units: "Metric",
    age: 25,
    height: 180,
    weight: 78,
    gender: "male",
    activityLevel: "sedentary",
  });
  assert.equal(v.bmi, 24.1);
  assert.equal(v.bmr, 1785);
  assert.equal(v.tdee, 2454);
  const sample = ctx.training.estimate({
    units: "Metric",
    height: 180,
    weight: 80,
    gender: "male",
    age: 30,
    activityLevel: "active",
  });
  assert.equal(sample.bmr, 1780);
  assert.equal(sample.tdee, 2919);
  const goal = ctx.training.macros(sample, "Build muscle");
  assert.equal(goal.kcal, 3065);
  assert.equal(goal.p + goal.c + goal.f, 100);
  assert.equal(goal.protein, 192);
  assert.throws(() =>
    ctx.training.estimate({ height: 0, weight: 70, age: 30 }),
  );
});
test("invalid credentials, blocked routes and provider limits", async () => {
  await assert.rejects(
    provider("bad", async () => new Response("", { status: 401 }))("equipment"),
    /credentials/,
  );
  await assert.rejects(provider("bad")("../example"), /values/);
  let n = 0;
  const ask = provider("demo", async () => {
    n++;
    return new Response("", { status: 429, headers: { "retry-after": "30" } });
  });
  for (let i = 0; i < 2; i++) await assert.rejects(ask("categories"), /quota/);
  assert.equal(n, 1);
});
test("deduplicates live reads without caching body metrics", async () => {
  let n = 0;
  const ask = provider("test", async () => {
    n++;
    return Response.json({});
  });
  await Promise.all([ask("equipment"), ask("equipment")]);
  await ask("equipment");
  assert.equal(n, 1);
  await ask("calculator/bmi", { height: 172, weight: 72 });
  await ask("calculator/bmi", { height: 172, weight: 72 });
  assert.equal(n, 3);
});
test("private account journal, stale saves, admin lock, coach tool flow and deletion", async () => {
  process.env.OPENAI_API_KEY = "test";
  process.env.GYMFIT_API_KEY = "test";
  process.env.ADMIN_HANDLE = "reserved";
  const app = createApp(":memory:"),
    server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const original = global.fetch;
  const call = async (path, body, cookie = "") =>
    original("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      headers: { "X-Gym": "1", "Content-Type": "application/json", cookie },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
    });
  try {
    assert.equal((await call("fit")).status, 401);
    const login = async (handle) =>
      (
        await call("auth", {
          action: "register",
          password: "example-long-pwd",
          handle,
        })
      ).headers
        .get("set-cookie")
        .split(";")[0];
    const a = await login("journal1"),
      b = await login("journal2");
    const record = { data: { profile: { goal: "Strength" } }, rev: 0 };
    assert.equal((await call("fit/save", record, a)).status, 200);
    assert.equal((await call("fit/save", record, a)).status, 409);
    assert.deepEqual((await (await call("fit", null, b)).json()).data, {});
    assert.equal((await call("fit/admin", {}, b)).status, 403);
    assert.equal(
      (await call("fit/gym", { path: "usage/current" }, b)).status,
      400,
    );
    assert.equal(
      (await call("fit/coach", { message: "workout" }, b)).status,
      400,
    );
    let count = 0;
    global.fetch = async (url) => {
      if (String(url).includes("gymfit-api.com"))
        return Response.json({
          results: [{ name: "Test movement", id: "test" }],
        });
      count++;
      return Response.json({
        output:
          count === 1
            ? [
                {
                  type: "function_call",
                  call_id: "test",
                  name: "exercise_search",
                  arguments: '{"query":"test","equipment":"","difficulty":""}',
                },
              ]
            : [{ type: "message", content: [{ text: "Test plan" }] }],
      });
    };
    const response = await (
      await call("fit/coach", { message: "plan", consent: true }, a)
    ).json();
    assert.equal(response.text, "Test plan");
    assert.equal(response.cards[0].id, "test");
    await call("fit/erase", {}, a);
    assert.deepEqual((await (await call("fit", null, a)).json()).data, {});
  } finally {
    global.fetch = original;
    server.close();
    app.locals.db.close();
  }
});
