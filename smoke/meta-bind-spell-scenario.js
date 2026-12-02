// A Meta Bind widget is not prose to the spell checker or autocorrect
// (editor/spell-ranges.js#NO_SPELL_NODES holds `MetaBind`, 2026-12-02): its
// field type, options and property are names. Over Spell.md
// (`node smoke/make-meta-bind-spell-vault.mjs <dir>`), source mode, spell
// checking and autocorrect on, macOS's checker. Logs:
//   `smoke-mbspell: underline <word>=checked|skipped …` — whether the drawn
//   text of each word sits under `spellcheck="false"` (skipped) or is left to
//   the checker (checked): the widget's inlinSelect, recieve, othr, statuss
//   and the prose's wrod;
//   `smoke-mbspell: typed <step> <line>` — a REAL space typed: `widget` after
//   the option "recieve" inside the widget, `prose` after "recieve" on Beta
//   (the control: corrected), `open` after "recieve" typed into Delta's
//   widget, which has no closing bracket yet and so is no widget.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, editorPool, settingsStore } = window.__clew;
const log = (s) => console.log('smoke-mbspell: ' + s);
const until = async (test, ms = 8000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });
settingsStore.set('spellcheck', true);
settingsStore.set('autocorrect', true);
settingsStore.set('linkPreview', 'off');
const tab = workspaceStore.openNote('Spell.md', { newTab: true, defaultMode: 'source' });
workspaceStore.setTabMode(tab.id, 'source');
await until(() => editorPool.get(tab.id)?.view);
await sleep(1000);
const view = () => editorPool.get(tab.id).view;
const text = () => view().state.doc.toString();
const line = (start) => text().split('\n').find((l) => l.startsWith(start));

/** Whether the drawn text at the word's first letter (after `after`) is left to the checker. */
const checked = (word, after) => {
	const at = text().indexOf(word, text().indexOf(after)) + 1;
	const { node } = view().domAtPos(at);
	const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
	return el.closest('[spellcheck]')?.getAttribute('spellcheck') !== 'false';
};
const words = [['inlinSelect', 'Alpha'], ['recieve', 'Alpha'], ['othr', 'Alpha'], ['statuss', 'Alpha'], ['wrod', 'Gamma']];
log(`underline ${words.map(([w, a]) => `${w}=${checked(w, a) ? 'checked' : 'skipped'}`).join(' ')}`);

/** The screen point just after `word` (after `after`): a click there puts the cursor there. */
const after = (word, start) => {
	const at = text().indexOf(word, text().indexOf(start)) + word.length;
	const c = view().coordsAtPos(at);
	return { x: Math.round(c.left), y: Math.round((c.top + c.bottom) / 2) };
};
const endOf = (start) => {
	const c = view().coordsAtPos(view().state.doc.lineAt(text().indexOf(start)).to);
	return { x: Math.round(c.left + 40), y: Math.round((c.top + c.bottom) / 2) };
};
const spots = { widget: after('recieve', 'Alpha'), prose: endOf('Beta'), open: endOf('Delta') };
view().focus();
const mark = (id) => document.body.append(Object.assign(document.createElement('i'), { id: `smoke-mbs-${id}`, hidden: true }));
const go = (id) => ({ until: { selector: `#smoke-mbs-${id}`, ms: 20000 } });
window.__clewSmokeInput = [
	go('widget'), { click: spots.widget }, { wait: 300 }, { text: ' ' }, { wait: 800 },
	go('prose'), { click: spots.prose }, { wait: 300 }, { combo: { key: 'End', modifiers: 0 } }, { text: ' ' }, { wait: 800 },
	go('open'), { click: spots.open }, { wait: 300 }, { combo: { key: 'End', modifiers: 0 } }, { text: ' recieve ' }, { wait: 800 },
	go('end'), { wait: 300 },
];
(async () => { try {
	mark('widget');
	await sleep(1800);
	log(`typed widget ${JSON.stringify(line('Alpha:'))}`);
	mark('prose');
	await sleep(1800);
	log(`typed prose ${JSON.stringify(line('Beta:'))}`);
	mark('open');
	await sleep(2200);
	log(`typed open ${JSON.stringify(line('Delta:'))}`);
	mark('end');
	await sleep(400);
	log('done');
} catch (err) { log('ERROR ' + err.stack); } })();
