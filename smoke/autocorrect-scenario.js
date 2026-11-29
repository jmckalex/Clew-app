// Autocorrect while typing (renderer/editor/autocorrect.js; the owner's ask
// 2026-11-29), with REAL clicks and keys over Typing.md (`node smoke/
// make-typing-vault.mjs <dir>`). The checker is the platform's, through the
// preload's `window.clew.spelling` (macOS's here). Each step clicks the end
// of its own line, types, and the page logs the line as `smoke-ac: <step>
// <line>`:
//   source mode, `autocorrect` on:
//   1. " I recieve it"               → "Alpha: I receive it"
//   2. " wrod "                       → "Beta: word ", then ⌘Z → "Beta: wrod "
//   3. " hte ", Backspace, then "hte " → "Gamma: hte hte " (put back, and
//      left alone after)
//   4. " x" typed in a code span after "recieve" → "Delta: `code recieve x`"
//   5. " Ask Recieve jmarkdown. Recieve " → "Epsilon: Ask Recieve jmarkdown.
//      Receive " (a capital only at a sentence's start; "jmarkdown" kept,
//      macOS's first guess dropping its first letter)
//   6. the setting off, " recieve " → "Zeta: recieve "; spell checking off
//      and the setting on, "occured " → "Zeta: recieve occured "
//   live edit, both on:
//   7. a table cell, End, " definately " → the row holds "text definitely"
//   8. " becuase" and Enter at the end of Alpha → "… it because", a new line
//   9. Settings: `settings row=true checked=true hint=true`.
//   and, in source mode between 6 and 7 (Clew-boss's catch, 2026-11-29: a
//   `.` finished the word before a URL or a path could be seen; a correction
//   now waits for the space or Enter, looking back past the punctuation):
//  10. " see https://exmaple.com/recieve/page now " and " src/renderer/editro.js
//      and docs/recieve.md " → both as typed; " I recieve. An exmaple, (recieve)
//      and /recieve/ " → "Iota: I receive. An example, (receive) and /receive/ "
//  11. " recieve ", ← → (the cursor moved away and back), Backspace →
//      "Iota: … and /receive/ receive" (the space deleted: the put-back is
//      for straight after)
// Before (dev.27's packaged app, measured): every line as typed. Steps 10–11
// before the fix (8b3cd84's autocorrect, measured): "Eta: see
// https://example.com/recieve/page now ", "Theta: src/renderer/editor.js and
// docs/receive.md ", and 11's Backspace put "recieve " back.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, editorPool, settingsStore } = window.__clew;
const log = (s) => console.log('smoke-ac: ' + s);
const until = async (test, ms = 8000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });
settingsStore.set('spellcheck', true);
settingsStore.set('autocorrect', true);
settingsStore.set('linkPreview', 'off');
const tab = workspaceStore.openNote('Typing.md', { newTab: true, defaultMode: 'source' });
workspaceStore.setTabMode(tab.id, 'source');
await until(() => editorPool.get(tab.id)?.view);
await sleep(800);
const view = () => editorPool.get(tab.id).view;
const lines = () => view().state.doc.toString().split('\n');
const line = (start) => lines().find((l) => l.startsWith(start));
/** Past the end of the line starting `start`, on screen: a click there puts
 *  the cursor at its end. */
const endOf = (start) => {
	const at = view().state.doc.toString().indexOf(start);
	const c = view().coordsAtPos(view().state.doc.lineAt(at).to);
	return { x: Math.round(c.left + 40), y: Math.round((c.top + c.bottom) / 2) };
};
const codeAt = (() => {
	const at = view().state.doc.toString().indexOf('recieve`') + 'recieve'.length;
	const c = view().coordsAtPos(at);
	return { x: Math.round(c.left), y: Math.round((c.top + c.bottom) / 2) };
})();
const src = Object.fromEntries(['Alpha', 'Beta', 'Gamma', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota'].map((k) => [k, endOf(`${k}:`)]));
// Live edit's places, measured before any typing moves them.
workspaceStore.setTabMode(tab.id, 'live');
await until(() => document.querySelector('.cm-editor.cm-live .le-table-wrap [data-le-cell]'));
await sleep(800);
const td = [...document.querySelectorAll('.le-table-wrap [data-le-cell]')].find((el) => el.textContent.trim() === 'text');
const cell = (() => { const r = td.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })();
workspaceStore.setTabMode(tab.id, 'source');
await sleep(800);
view().focus();

const mark = (id) => document.body.append(Object.assign(document.createElement('i'), { id: `smoke-ac-${id}`, hidden: true }));
const go = (n) => ({ until: { selector: `#smoke-ac-${n}`, ms: 20000 } });
// (End after the click: a line an earlier step typed on is longer than when
// its end was measured.)
const typeAt = (spot, text) => [{ click: spot }, { wait: 300 }, { combo: { key: 'End', modifiers: 0 } }, { text }, { wait: 700 }];
window.__clewSmokeInput = [
	go(1), ...typeAt(src.Alpha, ' I recieve it'),
	go(2), ...typeAt(src.Beta, ' wrod '),
	go('2z'), { combo: { key: 'z', modifiers: 4 } }, { wait: 600 },
	go(3), ...typeAt(src.Gamma, ' hte '), { combo: { key: 'Backspace', modifiers: 0 } }, { wait: 400 }, { text: 'hte ' }, { wait: 700 },
	go(4), { click: codeAt }, { wait: 300 }, { text: ' x' }, { wait: 700 },
	go(5), ...typeAt(src.Epsilon, ' Ask Recieve jmarkdown. Recieve '),
	go(6), ...typeAt(src.Zeta, ' recieve '),
	go('6b'), ...typeAt(src.Zeta, 'occured '),
	go(10), ...typeAt(src.Eta, ' see https://exmaple.com/recieve/page now '),
	...typeAt(src.Theta, ' src/renderer/editro.js and docs/recieve.md '),
	...typeAt(src.Iota, ' I recieve. An exmaple, (recieve) and /recieve/ '),
	go(11), ...typeAt(src.Iota, 'recieve '), { combo: { key: 'ArrowLeft', modifiers: 0 } }, { wait: 200 },
	{ combo: { key: 'ArrowRight', modifiers: 0 } }, { wait: 200 }, { combo: { key: 'Backspace', modifiers: 0 } }, { wait: 600 },
	go(7), { click: cell }, { wait: 1000 }, { combo: { key: 'End', modifiers: 0 } }, { text: ' definately ' }, { wait: 800 },
	go(8), { combo: { key: 'Escape', modifiers: 0 } }, { wait: 500 },
	// Alpha's line: the third (the heading, a blank line, Alpha).
	go('8b'), { click: { selector: '.cm-editor.cm-live .cm-line:nth-child(3)' } }, { wait: 300 }, { combo: { key: 'End', modifiers: 0 } },
	{ text: ' becuase' }, { combo: { key: 'Enter', modifiers: 0 } }, { wait: 700 },
	go('end'), { wait: 500 },
];

(async () => { try {
	mark(1);
	await sleep(2600);
	log(`1 ${JSON.stringify(line('Alpha:'))}`);
	mark(2);
	await sleep(2200);
	log(`2 typed ${JSON.stringify(line('Beta:'))}`);
	mark('2z');
	await sleep(1000);
	log(`2 undone ${JSON.stringify(line('Beta:'))}`);
	mark(3);
	await sleep(3600);
	log(`3 ${JSON.stringify(line('Gamma:'))}`);
	mark(4);
	await sleep(1600);
	log(`4 ${JSON.stringify(line('Delta:'))}`);
	mark(5);
	await sleep(4000);
	log(`5 ${JSON.stringify(line('Epsilon:'))}`);
	settingsStore.set('autocorrect', false);
	mark(6);
	await sleep(2200);
	log(`6 off ${JSON.stringify(line('Zeta:'))}`);
	settingsStore.set('autocorrect', true);
	settingsStore.set('spellcheck', false);
	mark('6b');
	await sleep(2200);
	log(`6 spellcheck-off ${JSON.stringify(line('Zeta:'))}`);
	settingsStore.set('spellcheck', true);
	mark(10);
	await sleep(13000);
	log(`10 ${JSON.stringify(line('Eta:'))}`);
	log(`10 ${JSON.stringify(line('Theta:'))}`);
	log(`10 ${JSON.stringify(line('Iota:'))}`);
	mark(11);
	await sleep(2600);
	log(`11 ${JSON.stringify(line('Iota:'))}`);
	workspaceStore.setTabMode(tab.id, 'live');
	await until(() => document.querySelector('.cm-editor.cm-live .le-table-wrap [data-le-cell]'));
	await sleep(800);
	mark(7);
	await until(() => document.querySelector('.le-cell-editor .cm-content'), 5000);
	await sleep(2200);
	log(`7 cell ${JSON.stringify(line('| one'))}`);
	mark(8);
	await sleep(1200);
	mark('8b');
	await sleep(2200);
	const at = lines().findIndex((l) => l.startsWith('Alpha:'));
	log(`8 ${JSON.stringify(lines()[at])} next=${JSON.stringify(lines()[at + 1])}`);
	window.__clew.actions.openSettings('editor');
	await until(() => document.querySelector('.settings-view .settings-row'));
	const row = [...document.querySelectorAll('.settings-view .settings-row')].find((r) => r.querySelector('label')?.textContent === 'Correct spelling automatically');
	const hint = row?.nextElementSibling?.classList.contains('settings-hint') && row.nextElementSibling.textContent.startsWith('As a word is finished');
	log(`9 settings row=${Boolean(row)} checked=${row?.querySelector('input[type=checkbox]')?.checked} hint=${Boolean(hint)}`);
	mark('end');
} catch (err) { log('ERROR ' + err.stack); } })();
