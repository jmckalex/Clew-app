// A vault for joined-quote-scenario.js: `node smoke/make-joined-quote-vault.mjs <dir>`.
// Joined.md has a plain paragraph, then a quote inside a paragraph and a
// callout inside one — no blank line between the last `>` line and the text
// after it, which the engine's `Joined quotes` sets as the paragraph going on.
// Generic words only. The directory must not exist yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-joined-quote-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'Joined.md'), `A plain paragraph of prose, set apart by blank lines.

Before a quote, the sentence says:
> a quoted line,
> and another quoted line.
After the quote, the paragraph goes on.

> [!note] A callout
> its body text
After the callout, the paragraph goes on.

Last.
`);
console.log(dir);
