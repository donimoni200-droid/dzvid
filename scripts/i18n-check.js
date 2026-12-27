#!/usr/bin/env node
/** i18n parity: same key tree across ar/fr/en + duplicate-key detection. */
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "messages");
const locales = ["ar", "fr", "en"];

function flatKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") keys.push(...flatKeys(v, key));
    else keys.push(key);
  }
  return keys;
}

function findDuplicates(jsonText) {
  const dupes = [];
  // Tokenize in order: quoted strings and braces.
  const tokenRe = /"(?:[^"\\]|\\.)*"|[{}]/g;
  const tokens = [];
  let m;
  while ((m = tokenRe.exec(jsonText)) !== null) tokens.push(m[0]);
  const stack = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === "{") {
      stack.push(new Set());
      continue;
    }
    if (tok === "}") {
      stack.pop();
      continue;
    }
    // A quoted string is a KEY only when the next non-space token is ':'.
    let j = i + 1;
    while (j < tokens.length && /^[\s,]*$/.test(tokens[j])) j++;
    const nextIsColon = false; // ':' is not a captured token; check raw text
    // Simpler: check the character following the string match.
    const isKey = jsonText[tokenRe.lastIndex + (tokens[i].length - tokens[i].length)] !== undefined;
    // Use position-based check instead:
    const pos = jsonText.indexOf(tok, i === 0 ? 0 : lastPos + 1);
    lastPos = pos + tok.length;
    let k = lastPos;
    while (k < jsonText.length && /\s/.test(jsonText[k])) k++;
    if (jsonText[k] === ":") {
      const key = tok.slice(1, -1);
      const top = stack[stack.length - 1];
      if (top) {
        if (top.has(key)) dupes.push(key);
        else top.add(key);
      }
    }
  }
  return dupes;
}
let lastPos = -1;

let failed = false;
const trees = {};
for (const locale of locales) {
  const file = path.join(dir, `${locale}.json`);
  try {
    trees[locale] = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`✗ ${locale}.json INVALID JSON: ${e.message}`);
    process.exit(1);
  }
  lastPos = -1;
  const dupes = findDuplicates(fs.readFileSync(file, "utf8"));
  if (dupes.length) {
    failed = true;
    console.error(`✗ ${locale}.json duplicate keys: ${[...new Set(dupes)].join(", ")}`);
  }
}

const base = [...new Set(flatKeys(trees[locales[0]]))].sort();
console.log(`${locales[0]}: ${base.length} keys`);
for (const locale of locales.slice(1)) {
  const keys = [...new Set(flatKeys(trees[locale]))].sort();
  const missing = base.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !base.includes(k));
  console.log(`${locale}: ${keys.length} keys`);
  if (missing.length) { failed = true; console.error(`  missing: ${missing.slice(0,50).join(", ")}`); }
  if (extra.length) { failed = true; console.error(`  extra: ${extra.slice(0,50).join(", ")}`); }
}

if (failed) { console.error("✗ i18n parity FAILED"); process.exit(1); }
console.log("✓ all locales share the same key tree, no duplicate keys");
