import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const page = readFileSync(new URL("../docs/status.html", import.meta.url), "utf8");
const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
const config = JSON.parse(scripts.find(script => script[1].includes("health-config"))[2]);
const source = scripts.find(script => !script[1].includes("health-config"))[2];

async function check(fetch) {
  const elements = {
    "health-config": { textContent: JSON.stringify(config) },
    "health-check": { disabled: false, addEventListener() {} },
    "health-result": { dataset: {}, textContent: "" },
    "health-details": { textContent: "" },
  };
  const context = {
    document: { getElementById: id => elements[id] },
    fetch, AbortController, setTimeout, clearTimeout, performance,
    console: { error() {} },
  };
  vm.runInNewContext(`${source}\nglobalThis.finished = checkHealth;`, context);
  while (elements["health-check"].disabled) await new Promise(resolve => setTimeout(resolve, 1));
  return elements;
}

test("public status page checks the configured API without a session", async () => {
  const elements = await check(async (url, options) => {
    assert.match(url, /^https:\/\/.+\/functions\/v1\/api$/);
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(JSON.parse(options.body).action, "health");
    return Response.json({ success: true, result: { database: "healthy" } });
  });
  assert.equal(elements["health-result"].dataset.state, "healthy");
  assert.match(elements["health-details"].textContent, /ms/);
  assert.equal(elements["health-check"].disabled, false);
});

test("status page displays database, malformed response and network failures", async () => {
  for (const fetch of [
    async () => Response.json({ success: false }, { status: 503 }),
    async () => Response.json({ success: true, result: {} }),
    async () => { throw new Error("Network unavailable"); },
  ]) {
    const elements = await check(fetch);
    assert.equal(elements["health-result"].dataset.state, "error");
    assert.equal(elements["health-check"].disabled, false);
  }
});
