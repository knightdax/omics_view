/** Guards against markup that renders without a matching stylesheet rule. */
import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { transform } from "esbuild";

const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const source = await readFile(new URL("../app/markdown.tsx", import.meta.url), "utf8");

const { code } = await transform(source, { loader: "tsx", format: "esm", jsx: "automatic" });
const cacheDir = new URL("../node_modules/.cache/mlomics/", import.meta.url);
await mkdir(cacheDir, { recursive: true });
const compiled = new URL(`markdown-styles-${process.pid}.mjs`, cacheDir);
await writeFile(compiled, code, "utf8");
const { MarkdownText } = await import(compiled.href);

const SAMPLE = [
  "你好！欢迎使用 **MLOmics 工作台**",
  "",
  "### 主要功能",
  "",
  "| 功能 | 说明 |",
  "|------|------|",
  "| 浏览研究 | 查看数据集 |",
  "",
  "---",
  "",
  "- 分类任务：`GS-BRCA`，*注意样本量*",
  "",
  "1. 第一步",
  "",
  "> 注意事项",
  "",
  "```python",
  "print('hi')",
  "```",
  "",
  "参考 [文档](https://example.com)。",
].join("\n");

test("every rendered tag has a styling rule under .agent-markdown", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const html = renderToStaticMarkup(createElement(MarkdownText, null, SAMPLE));

  const tags = new Set([...html.matchAll(/<([a-z][a-z0-9]*)[\s>]/g)].map((m) => m[1]));
  // Structural wrappers inherit from their parent rules.
  const structural = new Set(["div", "thead", "tbody", "tr"]);

  const unstyled = [...tags].filter((tag) => {
    if (structural.has(tag)) return false;
    const rule = new RegExp(`\\.agent-markdown[^{]*\\b${tag}\\b`);
    return !rule.test(css);
  });

  assert.deepEqual(unstyled, [], `tags rendered without CSS: ${unstyled.join(", ")}`);
});

test("the table scroll wrapper is styled", () => {
  assert.match(css, /\.agent-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
});

test("the busy status renders an animated spinner", async () => {
  const tsx = await readFile(new URL("../app/agent-center.tsx", import.meta.url), "utf8");

  assert.match(tsx, /\{turn\.status && \(\s*<em>\s*<i aria-hidden="true" \/>/);
  assert.match(css, /\.agent-turn > em > i \{[^}]*animation:\s*agent-spin/);
  assert.match(css, /@keyframes agent-spin\s*\{[^}]*rotate\(360deg\)/);
  assert.match(css, /prefers-reduced-motion[\s\S]{0,200}animation:\s*none/);
  // The avatar circle and the spinner must not collide.
  assert.match(css, /\.agent-turn > span > i/);
});

test("the status follows the tool that is actually running", async () => {
  const tsx = await readFile(new URL("../app/agent-center.tsx", import.meta.url), "utf8");
  assert.match(tsx, /Running \$\{event\.name/);
  assert.match(tsx, /assistant\.status = "Helix is thinking"/);
  // Finishing must clear it, otherwise the spinner never stops.
  assert.match(tsx, /event\.type === "done"[\s\S]{0,80}assistant\.status = ""/);
});

test("stale markdown dependencies are gone", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.equal(deps["react-markdown"], undefined);
  assert.equal(deps["remark-gfm"], undefined);
  assert.doesNotMatch(
    await readFile(new URL("../app/agent-center.tsx", import.meta.url), "utf8"),
    /react-markdown|remark-gfm/,
  );
});
