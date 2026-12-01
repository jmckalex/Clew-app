// An inline Meta Bind widget is its source in source mode and live edit, as
// the engine takes it whole (src/engine/meta-bind.js#metaBindInline): no
// superscript, subscript, emphasis, highlight, italic, wikilink or tag is
// drawn inside `INPUT[…]`, `VIEW[…]` or `BUTTON[…]` (Clew-docs' finding in
// Guide/Widgets.md, 2026-12-01: `INPUT[toggle:^motto]` drew as
// "INPUT[toggle:ᵐotto]" in a live-edit table cell). Over the vault
// `node smoke/make-meta-bind-vault.mjs <dir>` makes. Logs, for each line of
// Bind.md (Alpha…Sigma) in each mode and each cell of its table in live edit:
//   `smoke-mb: <mode> <label> same=<the drawn text is the source> fmt=[…]`
// fmt being the classes and tags on the widget's own text — `[]` for a widget
// (the controls: Kappa's `xINPUT[…]` is no widget, its `_p` a subscript; Rho's
// code span stays code, Sigma's `$…$` maths). Then every widget row of
// Widgets.md's tables in live edit (the source in its first column, the
// widget written beside it):
//   `smoke-mb: guide rows=N as-source=N` and a `guide-diff` line per row that
//   is not.
// Before (today's code, measured): see smoke/README.md's row.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, editorPool } = window.__clew;
const log = (s) => console.log('smoke-mb: ' + s);
const until = async (test, ms = 10000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });

const LABELS = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Pi', 'Rho', 'Sigma'];
const CELLS = ['Lambda', 'Mu', 'Nu', 'Xi', 'Omicron'];
const WIDGET = /(?:INPUT|VIEW|BUTTON)\[/;

/** The classes and (non-span) tags between a text node and `root`. */
const marksOf = (node, root) => {
	const out = [];
	for (let el = node.parentElement; el && el !== root; el = el.parentElement) {
		const tag = el.tagName.toLowerCase();
		if (tag !== 'span') out.push(tag);
		for (const c of el.classList) out.push(c);
	}
	return out;
};

/** The marks on the text of `root` in [from, to) of its textContent. */
const marksIn = (root, from, to) => {
	const seen = new Set();
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	let at = 0;
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		const end = at + n.data.length;
		if (end > from && at < to) for (const m of marksOf(n, root)) seen.add(m);
		at = end;
	}
	return [...seen].sort();
};

/** One drawn line or cell against its source text. */
const measure = (el, source, tail) => {
	const shown = el.textContent;
	const start = shown.search(WIDGET);
	const end = tail ? shown.lastIndexOf(tail) : shown.length;
	const fmt = start === -1 ? ['no-widget-text'] : marksIn(el, start, end === -1 ? shown.length : end);
	const same = shown === source;
	return `same=${same} fmt=[${fmt.join(',')}]${same ? '' : ` shown=${JSON.stringify(shown)}`}`;
};

const lineEl = (label) => [...document.querySelectorAll('.cm-editor .cm-content > .cm-line, .cm-editor .cm-content .cm-line')]
	.find((l) => l.textContent.startsWith(label + ' '));

try {
	const tab = workspaceStore.openNote('Bind.md', { newTab: true, defaultMode: 'source' });
	workspaceStore.setTabMode(tab.id, 'source');
	await until(() => lineEl('Alpha'));
	await sleep(1200);
	const view = () => editorPool.get(tab.id).view;
	view().dispatch({ selection: { anchor: 0 } });
	const doc = view().state.doc.toString().split('\n');
	const sourceOf = (label) => doc.find((l) => l.startsWith(label + ' '));
	for (const label of LABELS) {
		const el = lineEl(label);
		log(`source ${label} ${el ? measure(el, sourceOf(label), ' end.') : 'no-line'}`);
	}

	workspaceStore.setTabMode(tab.id, 'live');
	await until(() => document.querySelector('.cm-editor.cm-live .le-table'));
	await sleep(1500);
	view().dispatch({ selection: { anchor: 0 } });
	await sleep(400);
	for (const label of LABELS) {
		const el = lineEl(label);
		log(`live ${label} ${el ? measure(el, sourceOf(label), ' end.') : 'no-line'}`);
	}
	const cellSource = (label) => doc.find((l) => l.startsWith(`| ${label} |`)).split('|')[2].trim();
	for (const label of CELLS) {
		const row = [...document.querySelectorAll('.cm-editor.cm-live .le-table tr')]
			.find((tr) => tr.cells[0]?.textContent.trim() === label);
		log(`live-cell ${label} ${row ? measure(row.cells[1], cellSource(label), null) : 'no-row'}`);
	}

	// Widgets.md: every table row whose first column is a widget's source in
	// code, the widget itself in the second.
	const guide = workspaceStore.openNote('Widgets.md', { newTab: true, defaultMode: 'live' });
	workspaceStore.setTabMode(guide.id, 'live');
	await until(() => document.querySelector('.cm-editor.cm-live .le-table'));
	await sleep(1500);
	const gview = editorPool.get(guide.id).view;
	gview.dispatch({ selection: { anchor: 0 } });
	const rows = new Map();
	const collect = () => {
		for (const tr of gview.dom.querySelectorAll('.le-table tr')) {
			const code = tr.cells[0]?.querySelector('code')?.textContent;
			if (!code || !/^(?:INPUT|VIEW|BUTTON)\[/.test(code) || !tr.cells[1]) continue;
			const cell = tr.cells[1];
			const shown = cell.textContent.trim();
			const fmt = marksIn(cell, 0, cell.textContent.length);
			const key = `${code}\u0000${shown}\u0000${fmt.join(',')}`;
			rows.set(key, { code, shown, fmt });
		}
	};
	const scroller = gview.scrollDOM;
	for (let y = 0; ; y += Math.max(200, scroller.clientHeight - 100)) {
		scroller.scrollTop = y;
		await sleep(350);
		collect();
		if (y > scroller.scrollHeight) break;
	}
	const all = [...rows.values()];
	const bad = all.filter((r) => r.code !== r.shown || r.fmt.length);
	log(`guide rows=${all.length} as-source=${all.length - bad.length}`);
	for (const r of bad) log(`guide-diff code=${JSON.stringify(r.code)} shown=${JSON.stringify(r.shown)} fmt=[${r.fmt.join(',')}]`);
	log('done');
} catch (err) { log('ERROR ' + err.stack); }
