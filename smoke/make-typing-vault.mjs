// A vault for autocorrect-scenario.js:
// `node smoke/make-typing-vault.mjs <dir>`. Typing.md holds a line for each
// typing step to finish ("Alpha:" …), a code span to type inside, and a
// table for the live-edit cell editor. Generic words only.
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

| Name | Note |
| ---- | ---- |
| one  | text |

Last.
`);
