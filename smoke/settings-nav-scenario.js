// Settings as a sidebar of pages (components/views/clew-settings-view.js,
// settings-search.js, settings-page.js; the owner's ask 2026-11-29, after
// mock-ups), with REAL clicks and keys on a fresh profile. Any vault. Each
// step logs `smoke-sn: <step> …` — the page shown, the sidebar's selection,
// counts and dimming, the rows a search shows:
//   1. opened         → `active=general shown=["general"] title="General"`
//   2. "Editor" clicked → `active=editor shown=["editor"] groups=["Text","Spelling","Links","Maths and diagrams","Toolbar"]`
//   3. "spell" typed in the search box → `searching=true shown=["editor"]
//      counts=["editor:2"] dim=11 rows=["Check spelling","Correct spelling
//      automatically"] crumbs=["Editor › Spelling"] selected=none
//      highlights=9`
//   4. " auto" typed after it → `rows=["Correct spelling automatically"]
//      counts=["editor:1"]` (every word must match)
//   5. Esc → `active=editor searching=false`
//   6. "center" → the Hotkeys page's commands whose names hold it, no
//      settings row: `shown=["hotkeys"] counts=["hotkeys:3"] hotkeys=["Center
//      the cursor’s line in the pane","Format: center (>> text <<)","Table:
//      align column center"] rows=[]`
//   7. "zzqx" → `shown=[] dim=12 none=No setting matches. Try fewer or
//      shorter words.`
//   8. "Reading" clicked while searching → `active=reading searching=false`
//   9. "auto-fill" typed → `rows=["Auto-fill while typing"]`; its box
//      clicked there → `autoFill=true` (a search's rows are the settings)
//  10. the tab closed and Settings opened again → `active=reading` (remembered)
//  11. openSettings('trusted-vaults') while open → `active=trusted-vaults`
// Before (dev.27's packaged app, measured): one long page — `1 active=none
// shown=[] title=null`, no search box (3: `searching=false rows=[]`), and
// `9 autoFill=false`.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { workspaceStore, settingsStore, actions } = window.__clew;
const log = (s) => console.log('smoke-sn: ' + s);
const until = async (test, ms = 8000) => {
	for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true;
	return false;
};
workspaceStore.setSidebar('left', { open: false });
workspaceStore.setSidebar('right', { open: false });
settingsStore.set('autoFill', false);
actions.openSettings();
await until(() => document.querySelector('.settings-view .settings-nav-item'));
await sleep(800);

const seen = (el) => Boolean(el?.getClientRects().length);
const q = (sel) => [...document.querySelectorAll(sel)];
const state = () => {
	const view = document.querySelector('.settings-view');
	const shown = q('.settings-page').filter(seen);
	return {
		active: q('.settings-nav-item.is-active').map((i) => i.dataset.page)[0] ?? 'none',
		selected: q('.settings-nav-item.is-active').filter((i) => getComputedStyle(i).fontWeight === '500').map((i) => i.dataset.page)[0] ?? 'none',
		searching: view?.classList.contains('is-searching') ?? false,
		shown: shown.map((p) => p.dataset.page),
		title: shown.length === 1 ? shown[0].querySelector('.settings-page-title')?.textContent : null,
		groups: shown.length === 1 ? [...shown[0].querySelectorAll('.settings-section > h2')].filter(seen).map((h) => h.textContent) : [],
		counts: q('.settings-nav-item').filter((i) => i.querySelector('.settings-nav-count').textContent).map((i) => `${i.dataset.page}:${i.querySelector('.settings-nav-count').textContent}`),
		dim: q('.settings-nav-item.is-dim').length,
		rows: q('.settings-page .settings-row').filter(seen).map((r) => r.querySelector('label')?.textContent),
		crumbs: q('.settings-crumb').filter(seen).map((c) => c.textContent),
		hotkeys: q('.hotkey-row').filter(seen).map((r) => r.querySelector('.hotkey-name')?.textContent),
		none: seen(document.querySelector('.settings-no-results')) ? document.querySelector('.settings-no-results').textContent : '',
		highlights: globalThis.CSS?.highlights?.get('clew-settings-match')?.size ?? 0,
	};
};
const say = (step, keys) => { const s = state(); log(`${step} ${keys.map((k) => `${k}=${typeof s[k] === 'string' || typeof s[k] === 'number' || typeof s[k] === 'boolean' ? s[k] : JSON.stringify(s[k])}`).join(' ')}`); };

const mark = (id) => document.body.append(Object.assign(document.createElement('i'), { id: `smoke-sn-${id}`, hidden: true }));
const go = (n) => ({ until: { selector: `#smoke-sn-${n}`, ms: 20000 } });
const nav = (page) => ({ click: { selector: `.settings-nav-item[data-page="${page}"]` } });
const search = { click: { selector: '.settings-search input' } };
const selectAll = { combo: { key: 'a', modifiers: 4 } };
window.__clewSmokeInput = [
	go(2), nav('editor'), { wait: 500 },
	go(3), search, { wait: 200 }, { text: 'spell' }, { wait: 500 },
	go(4), { text: ' auto' }, { wait: 500 },
	go(5), { combo: { key: 'Escape', modifiers: 0 } }, { wait: 500 },
	go(6), search, selectAll, { text: 'center' }, { wait: 500 },
	go(7), search, selectAll, { text: 'zzqx' }, { wait: 500 },
	go(8), nav('reading'), { wait: 500 },
	go(9), search, selectAll, { text: 'auto-fill' }, { wait: 500 },
	{ click: { selector: '.settings-view.is-searching .settings-row:not(.search-miss) input[type=checkbox]' } }, { wait: 500 },
	go('end'), { wait: 300 },
];

(async () => { try {
	say(1, ['active', 'shown', 'title']);
	mark(2);
	await sleep(1500);
	say(2, ['active', 'shown', 'title', 'groups']);
	mark(3);
	await sleep(2000);
	say(3, ['searching', 'shown', 'counts', 'dim', 'rows', 'crumbs', 'selected', 'highlights']);
	mark(4);
	await sleep(1500);
	say(4, ['rows', 'counts']);
	mark(5);
	await sleep(1200);
	say(5, ['active', 'searching', 'shown']);
	mark(6);
	await sleep(1800);
	say(6, ['shown', 'counts', 'hotkeys', 'rows']);
	mark(7);
	await sleep(1800);
	say(7, ['shown', 'dim', 'none']);
	mark(8);
	await sleep(1200);
	say(8, ['active', 'searching', 'shown', 'title']);
	mark(9);
	await sleep(2400);
	say(9, ['rows']);
	log(`9 autoFill=${settingsStore.get('autoFill')}`);
	// 10. Close the tab, open Settings again: the page last shown.
	const tab = workspaceStore.activeTab();
	workspaceStore.closeTab(tab.id);
	await sleep(500);
	actions.openSettings();
	await until(() => document.querySelector('.settings-view .settings-nav-item.is-active'));
	await sleep(500);
	say(10, ['active', 'shown']);
	// 11. A page asked for while Settings is open.
	actions.openSettings('trusted-vaults');
	await sleep(500);
	say(11, ['active', 'shown', 'title']);
	mark('end');
} catch (err) { log('ERROR ' + err.stack); } })();
