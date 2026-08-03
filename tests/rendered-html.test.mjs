import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the real-data explorer", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /MLOmics Data Explorer/);
  assert.match(html, /定义真实数据查询/);
  assert.match(html, /AIBIC\/MLOmics/);
  assert.match(html, /论文主队列/);
  assert.match(html, /BRCA/);
  assert.match(html, /671/);
  assert.match(html, /不再生成任何演示数字/);
  assert.doesNotMatch(html, /体细胞突变|p = 0\.013|演示数据已载入/);
});

test("query route is wired to the official MLOmics source", async () => {
  const [route, catalog] = await Promise.all([
    readFile(new URL("../app/api/query/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/mlomics.ts", import.meta.url), "utf8"),
  ]);

  assert.match(catalog, /huggingface\.co\/datasets\/AIBIC\/MLOmics\/resolve\/main/);
  assert.match(catalog, /Classification_datasets\/GS-/);
  assert.match(catalog, /Clustering_datasets/);
  assert.match(route, /response\.body\.getReader\(\)/);
  assert.match(route, /reader\.cancel\(\)/);
  assert.match(route, /revalidate/);
  assert.doesNotMatch(route, /Math\.random|mock|fixture/i);
});
