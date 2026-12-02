// A vault for meta-bind-spell-scenario.js: `node smoke/make-meta-bind-spell-vault.mjs <dir>`.
// Spell.md: misspelt words inside a Meta Bind widget (a field type, an
// option, a property), the same misspelling in prose, a widget still being
// typed (no closing bracket — no widget yet), and a misspelt prose word.
// Generic words only. The directory must not exist yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-meta-bind-spell-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'Spell.md'), `# Spelling

Alpha: Pick INPUT[inlinSelect(option(recieve), option(othr)):statuss] here.

Beta: I recieve

Gamma: the wrod in prose.

Delta: INPUT[text
`);
console.log(dir);
