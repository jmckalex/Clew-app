// Ctrl-L on a Mac (`editor:recenter`, commands/builtin.js; the owner's ask
// 2026-11-29): the cursor's line to the middle of the pane, where
// CodeMirror's own Ctrl-L selected the line. Over Long.md (`node smoke/
// make-typing-vault.mjs <dir>`), with a REAL Ctrl-L: the cursor is put on a
// line scrolled to the pane's bottom edge, and the line's distance from the
// pane's middle is logged before and after, with the selection.
//   source mode: `smoke-rc: source before=<≈ half the pane>px after=<|n| ≤ a
//   line>px selection=empty head-kept=true`; live edit the same.
// Before (dev.27's packaged app, measured): `source before=361px
// after=387px selection=3774-3799 head-kept=false` — the line selected, the
// cursor at the next line's start, nothing scrolled; live edit the same.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, editorPool, settingsStore } = window.__clew;
const log = (s) => console.log('smoke-rc: ' + s);
const until = async (test, ms = 8000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });
settingsStore.set('linkPreview', 'off');
const tab = workspaceStore.openNote('Long.md', { newTab: true, defaultMode: 'source' });
workspaceStore.setTabMode(tab.id, 'source');
await until(() => editorPool.get(tab.id)?.view);
await sleep(800);
const view = () => editorPool.get(tab.id).view;
/** The cursor's line's middle from the pane's middle, in px (+ below). */
const fromMiddle = () => {
	const v = view();
	const c = v.coordsAtPos(v.state.selection.main.head);
	const pane = v.scrollDOM.getBoundingClientRect();
	return Math.round((c.top + c.bottom) / 2 - (pane.top + pane.height / 2));
};
const selection = () => {
	const { from, to } = view().state.selection.main;
	return from === to ? 'empty' : `${from}-${to}`;
};
/** The cursor on `text`'s line, that line scrolled to the pane's bottom. */
const place = async (text) => {
	const v = view();
	const at = v.state.doc.toString().indexOf(text) + 4;
	v.scrollDOM.scrollTop = 0;
	await sleep(200);
	v.dispatch({ selection: { anchor: at }, scrollIntoView: true });
	v.focus();
	await sleep(500);
	return at;
};

const mark = (id) => document.body.append(Object.assign(document.createElement('i'), { id: `smoke-rc-${id}`, hidden: true }));
const go = (n) => ({ until: { selector: `#smoke-rc-${n}`, ms: 20000 } });
window.__clewSmokeInput = [
	go(1), { combo: { key: 'l', modifiers: 2 } }, { wait: 800 },
	go(2), { combo: { key: 'l', modifiers: 2 } }, { wait: 800 },
	go('end'), { wait: 300 },
];

(async () => { try {
	for (const [n, mode, text] of [[1, 'source', 'Line 150 of'], [2, 'live', 'Line 60 of']]) {
		if (mode === 'live') {
			workspaceStore.setTabMode(tab.id, 'live');
			await until(() => document.querySelector('.cm-editor.cm-live'));
			await sleep(800);
		}
		const head = await place(text);
		const before = fromMiddle();
		mark(n);
		await sleep(1600);
		log(`${mode} before=${before}px after=${fromMiddle()}px selection=${selection()} head-kept=${view().state.selection.main.head === head}`
			+ ` line=${Math.round(view().defaultLineHeight)}px`);
	}
	mark('end');
} catch (err) { log('ERROR ' + err.stack); } })();
