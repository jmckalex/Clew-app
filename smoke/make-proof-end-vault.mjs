// A vault for proof-end-scenario.js: `node smoke/make-proof-end-vault.mjs <dir>`.
// Proofs.md holds proofs that end in each way a proof can end — ordinary
// text (the control: its ∎ must not move), a list, a list whose last item
// wraps (the ∎ on its last line, never on its words), a numbered list, display
// maths, a code block, a numbered equation (whose number holds the right
// edge) — each followed by a paragraph, so a ∎ that falls out
// of its proof shows on that paragraph's line. The engine ends a proof with
// `<span class="qed">∎</span>` (vendor/jmarkdown/src/post-processor.js):
// inside its last paragraph when it ends in one, otherwise after its last
// block. Generic words only. The directory must not exist yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: make-proof-end-vault.mjs <dir>'); process.exit(1); }
if (existsSync(dir)) { console.error(`${dir} exists already`); process.exit(1); }
mkdirSync(dir, { recursive: true });
const fence = '```';
writeFileSync(join(dir, 'Proofs.md'), `# Proofs

@begin(proof)
Text case. The proof ends in an ordinary paragraph, which runs on for a while so that it wraps onto a second line.
@end(proof)

After the text case.

@begin(proof)
List case. The proof ends in a list:

- the first point
- the second point
@end(proof)

After the list case.

@begin(proof)
Long case. The proof ends in a list whose last item wraps:

- a short point
- a point that runs on and on across the whole width of the column, so that it wraps and its last line ends where the mark goes
@end(proof)

After the long case.

@begin(proof)
Numbered case. The proof ends in a numbered list:

1. the first step
2. the second step
@end(proof)

After the numbered case.

@begin(proof)
Display case. The proof ends in display maths:

$$
x^2 + y^2 = z^2
$$
@end(proof)

After the display case.

@begin(proof)
Code case. The proof ends in a code block:

${fence}
let total = 1;
${fence}
@end(proof)

After the code case.

@begin(proof)
Equation case. The proof ends in a numbered equation:

@begin(equation)
a + b = c
@end(equation)
@end(proof)

After the equation case.
`);
console.log(dir);
