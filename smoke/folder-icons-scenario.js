// A folder's icon in the file explorer is the one Material Icon Theme gives
// its NAME, as jmacs draws it (the owner's "Folder icons by name",
// 2026-12-01): src, docs, test, images, … each their own, open and closed,
// and each icon's `_light` variant on a light page where the theme has one.
// Over the vault `node smoke/make-folder-icons-vault.mjs <dir>` makes; run
// with CLEW_SMOKE_LOG=1, a profile of its own (CLEW_USER_DATA) and
// CLEW_SMOKE_VAULT=<dir>. Every folder starts closed; the scenario reads each
// folder row's icon closed, opens them all and reads them again, in the dark
// theme and then the light one (a theme switch repaints the icons):
//   `smoke-folder-icons: <theme> <closed|open> {"<folder>":"<svg>",…}`
//   `smoke-folder-icons: loaded-ok=<bool>` — every icon drawn is an image
//   that loaded (an icon the build did not copy shows nothing).
// Plain, which the theme does not name, is the plain folder throughout.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { settingsStore, workspaceStore } = window.__clew;
const log = (s) => console.log('smoke-folder-icons: ' + s);
const explorer = document.querySelector('clew-file-explorer');
const FOLDERS = ['Attachments', 'META-INF', 'Plain', 'docs', 'images', 'jinja', 'src', 'test'];
const rowOf = (path) => explorer.querySelector(`.tree-item.is-folder[data-path="${CSS.escape(path)}"]`);
const iconOf = (path) => rowOf(path)?.querySelector('img.tree-icon');
const icons = () => Object.fromEntries(FOLDERS.map((f) => [f, iconOf(f)?.src.split('/').pop() ?? 'no-row']));
const notLoaded = new Set();
const check = () => { for (const f of FOLDERS) { const img = iconOf(f); if (!img || !img.complete || !img.naturalWidth) notLoaded.add(f); } };
const until = async (test, ms = 5000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (test()) return true; return false; };

try {
	workspaceStore.setSidebar('left', { open: true });
	await until(() => FOLDERS.every((f) => rowOf(f)));
	const theme = settingsStore.get('theme');
	settingsStore.set('theme', 'dark');
	await sleep(400);
	log(`dark closed ${JSON.stringify(icons())}`);
	check();
	settingsStore.set('theme', 'light');
	await sleep(400);
	log(`light closed ${JSON.stringify(icons())}`);
	check();
	for (const f of FOLDERS) {
		if (!workspaceStore.expandedFolders.includes(f)) rowOf(f)?.click();
		await sleep(150);
	}
	await until(() => FOLDERS.every((f) => workspaceStore.expandedFolders.includes(f)));
	await sleep(400);
	log(`light open ${JSON.stringify(icons())}`);
	check();
	settingsStore.set('theme', 'dark');
	await sleep(400);
	log(`dark open ${JSON.stringify(icons())}`);
	check();
	log(`loaded-ok=${notLoaded.size === 0}${notLoaded.size ? ' ' + JSON.stringify([...notLoaded]) : ''}`);
	if (theme) settingsStore.set('theme', theme);
	await sleep(300);
} catch (err) { log('ERROR ' + err.stack); }
