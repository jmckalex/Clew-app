// A vault for meta-bind-live-scenario.js: `node smoke/make-meta-bind-vault.mjs <dir>`.
// Bind.md holds inline Meta Bind widgets whose insides carry markdown's
// punctuation — `^x`, `_x`, `*x*`, `==x==`, `/x/`, a wikilink, a `#` — in
// lines and in table cells; the engine (src/engine/meta-bind.js#
// metaBindInline) takes each widget whole, so none of it is formatting.
// `xINPUT[…]` is the control: no word boundary, no widget, its `_p` a
// subscript in the engine too; so are a code span and `$…$` holding one,
// which stay code and maths. Widgets.md is a copy of the demo vault's
// Guide/Widgets.md, whose tables put each widget's source beside it.
// Generic words only. The directory must not exist yet.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-meta-bind-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'Bind.md'), `Top line, where the cursor rests.

Alpha INPUT[toggle:^anchor] end.

Beta INPUT[text:my_prop] end.

Gamma VIEW[{rating} * 2] end.

Delta INPUT[text:*word*] end.

Epsilon INPUT[toggle:[[Other]]#done] end.

Zeta INPUT[inlineSelect(option(a_b), option(c)):status] end.

Eta BUTTON[my_button] end.

Theta INPUT[text:x==y==z] end.

Iota VIEW[ /word/ {a}] end.

Kappa xINPUT[text:my_prop] end.

Pi INPUT[toggle] end.

Rho \`INPUT[text:my_prop]\` end.

Sigma $INPUT[x_1]$ end.

| Label | Widget |
|---|---|
| Lambda | INPUT[toggle:^anchor] |
| Mu | INPUT[text:my_prop] |
| Nu | VIEW[{rating} * 2] |
| Xi | INPUT[toggle:[[Other]]#done] |
| Omicron | INPUT[text:*word*] |

Last.
`);
writeFileSync(join(dir, 'Other.md'), 'Another note.\n');
const here = dirname(fileURLToPath(import.meta.url));
copyFileSync(join(here, '..', 'demo-vault', 'Guide', 'Widgets.md'), join(dir, 'Widgets.md'));
console.log(dir);
