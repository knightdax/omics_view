import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { transform } from "esbuild";

const sourceUrl = new URL("../app/markdown.tsx", import.meta.url);
const source = await readFile(sourceUrl, "utf8");

// Compile the real component so these tests exercise shipped code, not a copy.
// It lands inside the project so `react/jsx-runtime` still resolves.
const { code } = await transform(source, {
  loader: "tsx",
  format: "esm",
  jsx: "automatic",
});
const cacheDir = new URL("../node_modules/.cache/mlomics/", import.meta.url);
await mkdir(cacheDir, { recursive: true });
const compiled = new URL(`markdown-${process.pid}.mjs`, cacheDir);
await writeFile(compiled, code, "utf8");
const { __test__, MarkdownText } = await import(compiled.href);
const { parseBlocks } = __test__;

test("renderer never injects HTML", () => {
  assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
  assert.equal(typeof MarkdownText, "function");
});

test("chat markdown parses into the blocks the stylesheet targets", () => {
  const blocks = parseBlocks(
    [
      "你好！欢迎使用 **MLOmics 工作台**！",
      "",
      "### 主要功能",
      "",
      "| 功能 | 说明 |",
      "|------|------|",
      "| **浏览研究** | 查看数据集 |",
      "| 基准测试 | 运行官方方法 |",
      "",
      "---",
      "",
      "- **分类任务**：Pan-cancer、BRCA",
      "- 使用 `GS-BRCA` 作为示例",
      "",
      "1. 第一步",
      "2. 第二步",
      "",
      "> 引用样例",
      "",
      "```python",
      "print('hi')",
      "```",
    ].join("\n"),
  );

  assert.deepEqual(
    blocks.map((block) => block.kind),
    ["paragraph", "heading", "table", "rule", "list", "list", "quote", "code"],
  );

  const table = blocks.find((block) => block.kind === "table");
  assert.deepEqual(table.header, ["功能", "说明"]);
  assert.equal(table.rows.length, 2);
  assert.deepEqual(table.rows[0], ["**浏览研究**", "查看数据集"]);

  const [bullets, ordered] = blocks.filter((block) => block.kind === "list");
  assert.equal(bullets.ordered, false);
  assert.equal(ordered.ordered, true);
  assert.deepEqual(ordered.items, ["第一步", "第二步"]);

  const code = blocks.find((block) => block.kind === "code");
  assert.equal(code.language, "python");
  assert.equal(code.text, "print('hi')");
  assert.equal(blocks.find((block) => block.kind === "heading").level, 3);
});

test("a paragraph containing pipes is not mistaken for a table", () => {
  const blocks = parseBlocks("Use a | b to pipe values.\nSecond line.");
  assert.deepEqual(blocks.map((block) => block.kind), ["paragraph"]);
});

test("fenced code keeps markdown-looking lines verbatim", () => {
  const blocks = parseBlocks(["```", "# not a heading", "- not a list", "```"].join("\n"));
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].kind, "code");
  assert.equal(blocks[0].text, "# not a heading\n- not a list");
});

test("ragged table rows do not drop or shift cells", () => {
  const blocks = parseBlocks(
    ["| a | b | c |", "|---|---|---|", "| 1 | 2 |", "| 1 | 2 | 3 | 4 |"].join("\n"),
  );
  const table = blocks[0];
  assert.equal(table.kind, "table");
  assert.deepEqual(table.header, ["a", "b", "c"]);
  assert.deepEqual(table.rows[0], ["1", "2"]);
  assert.deepEqual(table.rows[1], ["1", "2", "3", "4"]);
});

test("renders assistant markdown to safe React elements", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const html = renderToStaticMarkup(
    createElement(MarkdownText, null, [
      "### Results",
      "",
      "| Method | F1 |",
      "|---|---|",
      "| **XGBoost** | 0.84 |",
      "",
      "See [docs](https://example.com) and `GS-BRCA`.",
      "",
      "<script>alert(1)</script>",
    ].join("\n")),
  );

  assert.match(html, /<table>/);
  assert.match(html, /<th>Method<\/th>/);
  assert.match(html, /<strong>XGBoost<\/strong>/);
  assert.match(html, /<code>GS-BRCA<\/code>/);
  assert.match(html, /<a href="https:\/\/example\.com"/);
  assert.doesNotMatch(html, /\|---\|/);
  // React escapes text, so injected markup can never become live HTML.
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test("javascript URLs are neutralised", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const html = renderToStaticMarkup(
    createElement(MarkdownText, null, "[click](javascript:alert(1))"),
  );
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /href="#"/);
});
