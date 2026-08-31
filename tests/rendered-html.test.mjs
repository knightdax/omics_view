import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("renders the local multi-omics portal", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /MLOmics Portal/);
  assert.match(html, /Browse cohorts by cancer type/);
  assert.match(html, />Studies</);
  assert.match(html, />Benchmark</);
  assert.match(html, />Download</);
  assert.match(html, />Agent</);
  assert.match(html, /COLLECTION STRUCTURE/);
  assert.match(html, /Run benchmark/);
  assert.match(html, /lang="en"/);
  assert.doesNotMatch(html, /[\u4e00-\u9fff]/);
});

test("deep links render the portal instead of a 404", async () => {
  for (const path of ["/studies", "/studies/GS-BRCA", "/benchmark/classification", "/download", "/agent"]) {
    const response = await render(path);
    assert.equal(response.status, 200, `${path} should render`);
    assert.match(await response.text(), /MLOmics Portal/);
  }
});

test("frontend targets the local Python API", async () => {
  const page = await readFile(new URL("../app/[[...slug]]/page.tsx", import.meta.url), "utf8");
  const agent = await readFile(new URL("../app/agent-center.tsx", import.meta.url), "utf8");
  assert.match(page, /NEXT_PUBLIC_MLOMICS_API/);
  assert.match(page, /http:\/\/127\.0\.0\.1:8000/);
  assert.match(page, /\/api\/data\/ingest/);
  assert.match(page, /\/api\/data\/ingest\/batch/);
  assert.match(page, /\/api\/data\/files/);
  assert.match(page, /download_url/);
  assert.match(page, /\/api\/benchmarks\/run/);
  assert.match(page, /\/api\/benchmarks\/readiness/);
  assert.match(page, /\/api\/analysis\/run/);
  assert.match(page, /\/api\/analysis\/readiness/);
  assert.match(page, /\/api\/results/);
  assert.match(page, /Multi-omics heatmap/);
  assert.match(page, /Modify query/);
  assert.match(page, /Correlation/);
  assert.match(page, /Clinical \/ labels/);
  assert.match(agent, /\/api\/agent\/chat/);
  assert.match(agent, /\/api\/agent\/test/);
  assert.match(agent, /Helix/);
  assert.doesNotMatch(agent, /OpenAI-compatible|value="openai"|protocol:\s*config/);
  assert.match(page, /downloadResult/);
  assert.match(page, /\/api\/jobs\/" \+ job\.id \+ "\/cancel/);
  assert.match(page, /DownloadCenter/);
  assert.match(page, /\/api\/studies\//);
  assert.match(page, /classification_series/);
  assert.doesNotMatch(page, /Math\.random|mock|demo data/i);
});

test("the agent is presented as Helix, never as its underlying vendor", async () => {
  const agent = await readFile(new URL("../app/agent-center.tsx", import.meta.url), "utf8");
  const html = await (await render("/agent")).text();

  for (const source of [agent, html]) {
    // "claude-sonnet-4-5" is an operator-supplied model id and may stay.
    assert.doesNotMatch(source, /claude(?!-)/i, "vendor name leaked into the UI");
    assert.doesNotMatch(source, /anthropic\.com\/claude|Claude Code/i);
  }
  assert.match(agent, /HELIX AGENT/);
});

test("routes map onto the paths the portal advertises", async () => {
  const page = await readFile(new URL("../app/[[...slug]]/page.tsx", import.meta.url), "utf8");
  for (const path of ["/studies/", "/benchmark/", "/download", "/runs", "/agent"]) {
    assert.match(page, new RegExp(path.replace(/\//g, "\\/")));
  }
  assert.match(page, /popstate/);
  assert.match(page, /pushState/);
});
