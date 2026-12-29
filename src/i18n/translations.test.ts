/// <reference types="vite/client" />
// Guards against the gaps behind #244: locales that silently miss keys (or carry English
// copies of them), t() calls pointing at keys en.json doesn't have, and user-visible text
// hard-coded in JSX instead of going through t(). `cockpit-i18n-check` only reports key
// coverage in the README and never fails the build, so none of this was caught before.
import ts from "typescript";
import { describe, it, expect } from "vitest";
import { withBaseTranslations } from "@rxtx4816/cockpit-plugin-base-react/i18n";
import { checkLocales } from "@rxtx4816/cockpit-plugin-base-react/testing/i18n";

type Tree = Record<string, unknown>;

const files = import.meta.glob<Tree>("./locales/*.json", { eager: true, import: "default" });
const own = Object.fromEntries(
  Object.entries(files).map(([path, tree]) => [path.replace(/^.*\/(.+)\.json$/, "$1"), tree]),
);

const sources = import.meta.glob<string>(["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}", "!../test/**"], {
  eager: true,
  query: "?raw",
  import: "default",
});

describe("translations", () => {
  it("finds the locales and the source files", () => {
    expect(Object.keys(own).length).toBeGreaterThan(1);
    expect(Object.keys(sources).length).toBeGreaterThan(0);
  });

  // Every locale is complete, so a missing key or a sentence left in English fails too.
  it("are complete and match en.json", () => {
    expect(checkLocales({ locales: withBaseTranslations(own), sources })).toEqual({ errors: [], warnings: [] });
  });
});

/** JSX attributes whose string value is shown to the user or read out by a screen reader. */
const TEXT_ATTRIBUTES = new Set(["aria-label", "title", "label", "content", "alt", "titleText", "bodyText", "helperText", "description"]);
/** Literal text that is the same in every language: protocol and product names, symbols. */
const LITERAL_OK = new Set(["http", "https", "HTTP", "TLS", "IP", "CEL", "macOS", "Firefox", "×", "—", "+", "→"]);

function hardCodedText(file: string, src: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const report = (node: ts.Node, text: string) => {
    const t = text.replace(/\s+/g, " ").trim();
    if (!/[A-Za-z]{2,}/.test(t) || LITERAL_OK.has(t)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${file}:${line + 1}: ${JSON.stringify(t)}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) report(node, node.text);
    if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText(sf)) && node.initializer) {
      const init = node.initializer;
      if (ts.isStringLiteral(init)) report(init, init.text);
      if (ts.isJsxExpression(init) && init.expression) {
        const e = init.expression;
        if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) report(e, e.text);
        if (ts.isTemplateExpression(e)) report(e, [e.head.text, ...e.templateSpans.map(s => s.literal.text)].join(" "));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe("hard-coded UI text", () => {
  it("JSX text and text attributes go through t()", () => {
    const found = Object.entries(sources)
      .filter(([file]) => file.endsWith(".tsx"))
      .flatMap(([file, src]) => hardCodedText(file, src));
    expect(found).toEqual([]);
  });
});
