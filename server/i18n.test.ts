import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { en, sameInBoth, dynamicKeys } from '../src/i18n/en';

const SRC = path.resolve(import.meta.dirname, '../src');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Every t('...') call whose first argument is a plain string, with the file it sits in. */
function collectKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    const text = fs.readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
        const [first] = node.arguments;
        if (first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) {
          keys.set(first.text, path.relative(SRC, file));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return keys;
}

const slots = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('every text passed to t() has an English entry or is listed as the same in both languages', () => {
  const missing = [...collectKeys()]
    .filter(([key]) => !(key in en) && !sameInBoth.has(key))
    .map(([key, file]) => `${file}: ${key}`);
  assert.deepEqual(missing, []);
});

test('English keeps the same {slots} as the Indonesian text', () => {
  const wrong = Object.entries(en)
    .filter(([key, value]) => slots(key) !== slots(value))
    .map(([key]) => key);
  assert.deepEqual(wrong, []);
});

test('no English entry is left over after its Indonesian text was removed', () => {
  const used = new Set([...collectKeys().keys(), ...dynamicKeys]);
  const stale = Object.keys(en).filter((key) => !used.has(key));
  assert.deepEqual(stale, []);
});

test('every text looked up with t(variable) has an English entry', () => {
  const missing = [...dynamicKeys].filter((key) => !(key in en) && !sameInBoth.has(key));
  assert.deepEqual(missing, []);
});
