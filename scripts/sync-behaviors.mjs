#!/usr/bin/env node
/**
 * Copy the coding router, the coding agent, its spec and the worked examples from the Almadar
 * monorepo's behaviors package into lolo/, the one place they are authored. Run it from a monorepo
 * checkout (apps/almadar-orb-coder); the copies are what this repo ships, so never edit them here.
 *
 * Usage: node scripts/sync-behaviors.mjs [--behaviors <path to packages/almadar-behaviors/behaviors/lolo>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { values } = parseArgs({
  options: { behaviors: { type: 'string', default: path.join(root, '../../packages/almadar-behaviors/behaviors/lolo') } },
});
const from = path.resolve(values.behaviors);
if (!fs.existsSync(from)) {
  console.error(`sync-behaviors: ${from} does not exist; pass --behaviors <packages/almadar-behaviors/behaviors/lolo>`);
  process.exit(2);
}

// Each copy takes a coder- name: inside the monorepo the behaviors package is also installed, and a behavior
// name may be declared by one package only.
const names = [
  ['studio-coding-agent', 'coder-coding-agent', 'studio/atoms/studio-coding-agent.lolo', 'studio/atoms'],
  ['studio-coding-router', 'coder-coding-router', 'studio/atoms/studio-coding-router.lolo', 'studio/atoms'],
  ['coding-agent', 'coder-coding-agent-spec', 'spec/studio/coding-agent.lolo', 'studio/atoms'],
];
const examples = path.join(from, 'websites/atoms/orb-docs-examples');
for (const name of fs.readdirSync(examples).filter((n) => n.startsWith('std-orb-docex-') && n.endsWith('.lolo')).sort()) {
  const bare = name.slice(0, -'.lolo'.length);
  names.push([bare, bare.replace(/^std-orb-docex-/, 'coder-docex-'), path.join('websites/atoms/orb-docs-examples', name), 'examples/atoms']);
}
names.push(['studio-agent-evals', 'coder-agent-evals', 'studio/atoms/studio-agent-evals.lolo', 'studio/atoms']);
for (const name of fs.readdirSync(path.join(from, 'studio/evals')).filter((n) => n.endsWith('.lolo')).sort()) {
  const bare = name.slice(0, -'.lolo'.length);
  names.push([bare, `coder-${bare}`, path.join('studio/evals', name), 'evals']);
}
const rewrites = [
  ['"almadar-behaviors/coding-agent"', '"coder/coder-coding-agent-spec"'],
  ['"almadar-behaviors/studio-coding-agent"', '"coder/coder-coding-agent"'],
  ['"almadar-behaviors/studio-coding-router"', '"coder/coder-coding-router"'],
  ['"almadar-behaviors/studio-agent-evals"', '"coder/coder-agent-evals"'],
  ['"almadar-behaviors/std-orb-docex-', '"coder/coder-docex-'],
  ['"almadar-behaviors/websites"', '"coder/examples"'],
  ...names.map(([was, now]) => [`app ${was} [`, `app ${now} [`]),
];
const copies = names.map(([, now, source, dir]) => [source, path.join(dir, `${now}.lolo`)]);
for (const [, now, source, dir] of names) {
  const locales = path.join(from, path.dirname(source), 'locales');
  if (!fs.existsSync(locales)) continue;
  for (const lang of fs.readdirSync(locales).sort()) {
    const catalog = path.join(locales, lang, `${path.basename(source, '.lolo')}.json`);
    if (!fs.existsSync(catalog)) continue;
    const out = path.join(root, 'lolo', dir, 'locales', lang, `${now}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(catalog, out);
    console.log(`${path.relative(from, catalog)} -> ${path.relative(root, out)}`);
  }
}
const cases = path.join(from, 'studio/evals/cases');
fs.mkdirSync(path.join(root, 'lolo/evals/cases'), { recursive: true });
for (const name of fs.readdirSync(cases).sort()) {
  fs.copyFileSync(path.join(cases, name), path.join(root, 'lolo/evals/cases', name));
  console.log(`studio/evals/cases/${name} -> lolo/evals/cases/${name}`);
}

for (const [source, target] of copies) {
  let text = fs.readFileSync(path.join(from, source), 'utf8');
  for (const [a, b] of rewrites) text = text.split(a).join(b);
  const out = path.join(root, 'lolo', target);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`${source} -> lolo/${target}`);
}
