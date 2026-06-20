// Syntax highlighting for the view page.
//
// Uses highlight.js's core build with a curated set of common languages so the
// client bundle stays small (the full build registers ~190 languages). A slip
// can carry an optional `lang` hint chosen on the paste page; when it's missing
// or "auto" we let highlight.js guess.

import hljs from "highlight.js/lib/core";
// A light token theme that sits well on the paper-coloured view card. Only the
// token spans (.hljs-keyword, .hljs-string, …) pick up colour; the base block
// keeps the view card's own background via the more specific `pre.code` rule.
import "highlight.js/styles/github.css";

import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import diff from "highlight.js/lib/languages/diff";
import go from "highlight.js/lib/languages/go";
import ini from "highlight.js/lib/languages/ini";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdown from "highlight.js/lib/languages/markdown";
import php from "highlight.js/lib/languages/php";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import shell from "highlight.js/lib/languages/shell";
import sql from "highlight.js/lib/languages/sql";
import swift from "highlight.js/lib/languages/swift";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const REGISTRY: Record<string, unknown> = {
  bash, c, cpp, csharp, css, diff, go, ini, java, javascript, json, kotlin,
  markdown, php, plaintext, python, ruby, rust, shell, sql, swift, typescript,
  xml, yaml,
};
for (const [name, lang] of Object.entries(REGISTRY)) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hljs.registerLanguage(name, lang as any);
}

// Languages offered in the paste-page dropdown (label + highlight.js id).
export const LANGS: { id: string; label: string }[] = [
  { id: "auto", label: "Auto-detect" },
  { id: "plaintext", label: "Plain text" },
  { id: "bash", label: "Shell / Bash" },
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "csharp", label: "C#" },
  { id: "css", label: "CSS" },
  { id: "diff", label: "Diff" },
  { id: "go", label: "Go" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "json", label: "JSON" },
  { id: "kotlin", label: "Kotlin" },
  { id: "markdown", label: "Markdown" },
  { id: "php", label: "PHP" },
  { id: "python", label: "Python" },
  { id: "ruby", label: "Ruby" },
  { id: "rust", label: "Rust" },
  { id: "sql", label: "SQL" },
  { id: "swift", label: "Swift" },
  { id: "typescript", label: "TypeScript" },
  { id: "xml", label: "HTML / XML" },
  { id: "yaml", label: "YAML" },
];

// The set of ids the Worker will accept, kept in sync with LANGS.
export const LANG_IDS = LANGS.map((l) => l.id);

// Highlight `code`. With a known `lang` we honour it; otherwise highlight.js
// guesses. Returns HTML safe to drop into a <code> via dangerouslySetInnerHTML —
// hljs escapes the source text itself.
export function highlight(code: string, lang?: string): string {
  if (lang && lang !== "auto" && hljs.getLanguage(lang)) {
    return hljs.highlight(code, { language: lang }).value;
  }
  return hljs.highlightAuto(code).value;
}
