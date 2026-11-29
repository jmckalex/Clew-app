// A vault for autocorrect-scenario.js and recenter-scenario.js:
// `node smoke/make-typing-vault.mjs <dir>`. Typing.md holds a line for each
// typing step to finish ("Alpha:" …), a code span to type inside, and a
// table for the live-edit cell editor; Long.md is 200 numbered lines, for
// Ctrl-L. Generic words only.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-typing-vault.mjs <dir>'); process.exit(1); }
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'Typing.md'), `# Typing

Alpha:

Beta:

Gamma:

Delta: \`code recieve\`

Epsilon:

Zeta:

Eta:

Theta:

Iota:

| Name | Note |
| ---- | ---- |
| one  | text |

Last.
`);
const lines = Array.from({ length: 200 }, (_, i) => `Line ${i + 1} of a long note.`);
writeFileSync(join(dir, 'Long.md'), `# Long\n\n${lines.join('\n\n')}\n`);
