const assert = require("node:assert/strict");
const { test } = require("node:test");

test("unparsed HTTP 200 from Apps Script counts as success and other failures do not", async () => {
  const { forwardLead, handle, LEAD_UPSTREAM } = await import("../src/worker.mjs");
  const body = JSON.stringify({ name: "TEST", phone: "0900000000", event_id: "evt-1" });
  const unparsed = await forwardLead(new Request("https://www.victoriafitness.vn/api/lead", { method: "POST", body }), async () => new Response("<html>saved</html>", { status: 200 }));
  assert.equal(unparsed.status, 200);
  assert.equal((await unparsed.json()).ok, true);

  const explicit = await forwardLead(new Request("https://www.victoriafitness.vn/api/lead", { method: "POST", body }), async () => new Response(JSON.stringify({ ok: false }), { status: 200 }));
  assert.equal(explicit.status, 502);

  const down = await forwardLead(new Request("https://www.victoriafitness.vn/api/lead", { method: "POST", body }), async () => new Response("nope", { status: 500 }));
  assert.equal(down.status, 502);

  const seen = [];
  const env = { ASSETS: { async fetch(request) { seen.push(new URL(request.url).pathname); return new Response("page", { status: 200 }); } } };
  const stillOpen = await handle(new Request("https://www.victoriafitness.vn/"), env, () => { throw new Error("redirect bug"); });
  assert.equal(await stillOpen.text(), "page");
  assert.equal(seen[0], "/");
  assert.equal(LEAD_UPSTREAM.includes("AKfycbwoL-TDGnhNWOBGRDvj-9rJm0UabvWtd1sJVCqs48g_Vwh05w7Q9q55d6QoLP0btpV5"), true);
  assert.equal(unparsed.headers.get("x-robots-tag"), null);
});

test("non-POST /api requests stay 405 and tell crawlers not to index", async () => {
  const { handle, forwardLead } = await import("../src/worker.mjs");
  const seen = [];
  const env = { ASSETS: { async fetch(request) { seen.push(new URL(request.url).pathname); return new Response("page", { status: 200, headers: { "content-type": "text/html" } }); } } };
  const calls = [];

  const getLead = await handle(new Request("https://www.victoriafitness.vn/api/lead"), env, () => { throw new Error("redirect"); }, async (url) => { calls.push(url); throw new Error("forward"); });
  assert.equal(getLead.status, 405);
  assert.equal(getLead.headers.get("x-robots-tag"), "noindex");
  assert.deepEqual(await getLead.json(), { ok: false, error: "method" });
  assert.equal(calls.length, 0);

  const getQuery = await handle(new Request("https://www.victoriafitness.vn/api/lead?gclid=1"), env);
  assert.equal(getQuery.status, 405);
  assert.equal(getQuery.headers.get("x-robots-tag"), "noindex");

  const head = await handle(new Request("https://www.victoriafitness.vn/api/lead", { method: "HEAD" }), env);
  assert.equal(head.status, 405);
  assert.equal(head.headers.get("x-robots-tag"), "noindex");

  const getOther = await handle(new Request("https://www.victoriafitness.vn/api/other"), env);
  assert.equal(getOther.status, 405);
  assert.equal(getOther.headers.get("x-robots-tag"), "noindex");
  assert.deepEqual(await getOther.json(), { ok: false, error: "method" });

  const getApi = await handle(new Request("https://www.victoriafitness.vn/api"), env);
  assert.equal(getApi.status, 405);
  assert.equal(getApi.headers.get("x-robots-tag"), "noindex");
  assert.equal(seen.length, 0);

  const post = await forwardLead(
    new Request("https://www.victoriafitness.vn/api/lead", { method: "POST", body: JSON.stringify({ name: "TEST" }) }),
    async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }),
  );
  assert.equal(post.status, 200);
  assert.equal((await post.json()).ok, true);
  assert.equal(post.headers.get("x-robots-tag"), null);

  const home = await handle(new Request("https://www.victoriafitness.vn/"), env);
  assert.equal(home.status, 200);
  assert.equal(await home.text(), "page");
  assert.equal(home.headers.get("x-robots-tag"), null);
  assert.deepEqual(seen, ["/"]);
});
