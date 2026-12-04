# CLAUDE.md

Guidance for Claude Code working in the **Clew** repository.

## Project at a glance

Clew is an open-source Obsidian-style note app: Electron shell, plain-JS web
components, CodeMirror 6 editor, and the **jmarkdown** engine for
rendering. GPL-3.0-or-later.

**Engine vendoring:** the golden master lives at
`~/Sites/jmckalex/software/jmarkdown` (branch `main`) and is the
ONLY place the engine is edited. `vendor/jmarkdown/` is a committed dumb
mirror (src + package.json + lockfile), overwritten wholesale by
`npm run sync-engine` (scripts/vendor-jmarkdown.js) — `npm run dev` and
packaging re-sync automatically when the master exists; other machines
build from the committed mirror. NEVER edit vendor/ by hand; engine
changes go upstream to the master, then re-sync.

**The engine runs on ITS OWN lockfile everywhere** (`scripts/engine-deps.js`,
2026-11-27): its production dependencies are installed into
`vendor/jmarkdown/node_modules` (generated, gitignored by `node_modules/`,
never edited) from `vendor/jmarkdown/package-lock.json` by ONE command —
`npm ci --omit=dev --ignore-scripts --no-audit --no-fund
--legacy-peer-deps`, its `npm install` fallback shouted as lockfile drift —
which `npm run sync-engine` (after the mirror, which parks and restores
node_modules; skipped while a stamp says package.json and the lockfile are
unchanged and the last install was `npm ci`'s — a fallback's never counts,
so the drift banner repeats until the lockfile is fixed), CI (`npm run engine-deps` after the root `npm ci`) and packaging
(build-engine, a fresh install with no stamp; the staging copy leaves the dev
node_modules out) all run, so dev, CI and the app resolve the same versions.
Until then dev and CI resolved the engine's imports through Clew's ROOT
lockfile — marked 15.0.12 where the app shipped 16.2.1, and 13 other
dependencies at other versions. Measured (Clew-boss's catch): over the demo
and study vaults' 156 HTML and LaTeX exports, marked's major version alone
made a difference — 16 more `data-source-line` paragraph stamps in 8 notes'
HTML in what shipped than in what was tested; no text and no LaTeX differed.
Clew's own bundles take nothing from it (byte-identical either way).
`tests/engine-deps.test.js` fails, by name, a checkout that has not run it.
`npm ls` still flags the engine's marked extensions whose peer ranges stop
below marked 16 (marked-emoji, -extended-tables, -gfm-heading-id,
-highlight, -more-lists): that is the engine's lockfile as it ships, accepted
by `--legacy-peer-deps` — the jmarkdown master's to update. Clew-iOS copies
only `vendor/jmarkdown/src` and `package.json` and bundles from its own
node_modules.

**Session state, recent work, and open items live in `HANDOVER.md`** —
read it first. The full design plan (architecture rationale, milestones,
engine embedding facts, risks) lives at
`~/.claude/plans/groovy-forging-shell.md`. `demo-vault/` is both the
documentation (a Welcome hub + `Guide/` notes) and the test corpus — every
guide note exercises the features it documents. `study-vault/` is a second
demo vault staged as an academic term: the worked example of the writable
database (queries/kanban/tasks) — keep it working.

**The website and the manual are NOT in this repo.** They live in the
sibling `../Clew-docs` (its own git repo, deployed to a DigitalOcean
droplet by its Makefile) because they document Clew rather than this
particular implementation — `../Clew-iOS` has equal claim on them. Two
consequences: `scripts/make-icon.js` writes the site's icon files across
that boundary, guarded by `existsSync` so a lone Clew-app clone still
builds; and **a feature change here is not finished until the manual
there matches it** — nothing in this repo's `git status` will remind you
any more. The manual documents split behaviour, citations, panels, the
note API, plugins, and every settings key.

- **House style:** plain JavaScript ES modules + web components. No
  frameworks, no TypeScript. Tabs for indentation. Small hand-rolled
  utilities over dependencies.
- **Build:** esbuild via `scripts/build.js` — five bundles (main ESM,
  preload CJS, renderer, preview-client, preview api) plus verbatim copies
  of `styles/`, `index.html`, and `src/engine/`. `npm run dev` = engine
  sync + esbuild watch + Electron; renderer rebuilds hot-reload the window,
  main/preload rebuilds respawn Electron.
- **Packaging:** `npm run package` (mac dir) / `npm run package:dmg` /
  `npm run package:win` (NSIS x64) / `npm run package:linux` (AppImage +
  deb x64) — scripts/package.js → electron-builder, config in package.json
  `build`; win/linux cross-build from macOS but are untested at runtime.
  Key facts: the asar carries ONLY dist/ + package.json (everything is
  esbuild-bundled); the engine worker is a plain-node fork that cannot read
  asar, so the vendored engine + its staged production node_modules
  (build-engine/, installed with --legacy-peer-deps), the engine assets,
  and the preview assets (mathjax etc.) ship unpacked under Resources/ via
  extraResources — except the engine's node_modules, which electron-builder
  refuses to copy and scripts/after-pack.cjs copies instead. The demo vault
  ships the same way (Resources/demo-vault, `.clew/` stripped to
  vault-settings + plugins); `main.js#openDemoVault` copies it to
  `~/Documents/Clew Demo Vault` on first use (bundle is read-only payload)
  and the welcome screen / Help menu route through it. Every later opening
  brings that copy up to date (`main/demo-sync.js`) and says so in the
  window (`EV_NOTICE`, added and updated): it ADDS the bundled files the
  copy was never given and UPDATES a file the user never changed — its
  content still the sha256 `.clew/demo-files.json` records as given, or
  any version Clew ever SHIPPED (`src/main/demo-history.json`, every
  committed version of every demo file, written by `npm run
  gen-demo-history` and checked by `scripts/package.js`, which refuses a
  stale one) — which is how a copy made before the record existed is told
  from an edited one. A changed file is never touched, a deleted demo note
  stays deleted, nothing goes into `.clew/`. A copy with NO record is dated
  by its untouched files — the history says when each version first shipped
  (its commit's position), and a demo file shipped by then and missing now
  was deleted by the user, not added (`demo-sync.js#shippedSince`; until
  2026-10-05 it came back, Clew-docs' dev.6 copy). Until 2026-10-04 an old copy
  never saw a new or improved demo note (the owner's dev.6: no App Gallery,
  then the old ticker). `CLEW_SMOKE_DEMO_TARGET` (scenarios only) gives a
  dev build that path (`smoke/demo-sync-scenario.js`). Dev-vs-packaged
  locations are decided ONCE in `src/main/paths.js`; new main-process file
  dependencies must go through it. `CLEW_USER_DATA` (honored at the top of
  paths.js, the only import-time userData reader) points the app at an
  alternate userData dir — how a fresh install is simulated. Icon: scripts/make-icon.js renders
  build-resources/icon.svg → icns (committed). `--sign` uses the Developer
  ID identity; `--notarize` implies it and REQUIRES `--dmg` (the ticket
  staples to the image, and the .app inside is stapled first, so a dragged
  copy launches offline). A signed build is not proved by `codesign
  --verify` — boot the PACKAGED binary under CLEW_SMOKE and check a
  ```latex figure typesets (`smoke/boot-test.sh`, which refuses a busy
  machine rather than run on one; it also exports a TikZ + MetaPost note from
  a restricted vault with no TeX, the export worker's wasm), because the
  hardened runtime is what breaks the forked worker or the wasm
  (entitlements.mac.plist says which entitlement carries which).
- **Tests:** `npm test` (`node --test --test-timeout=60000` — a test that
  hangs fails within a minute, by name, instead of stalling the run; files
  in `tests/`; a test's temp files go under ONE `mkdtemp` root of its own,
  removed in an `after` hook, and no fixture links outside that root —
  app-calls' once linked the whole system temp folder, 429 times over;
  a test waits for what the code waits on — its frames run by the test
  (pdf-size's own requestAnimationFrame), a promise, a bounded poll —
  never a fixed sleep: pdf-size's 5ms "frame" lost to a slow runner's
  late measure on GitHub, 2026-11-12):
  workspace tree,
  note-metadata extractor, BibTeX parser, the ported jmarkdown-scan suite,
  canvas model, diary, frontmatter, plugins discovery, query/leaflet/exif
  parsers, Excalidraw round-trip, markdown tables, callouts, block
  references, Dataview/Bases/dataviewjs, office-tab layout rules, the
  embed graph and the embed keyword syntax, the shell sessions, the watch order, the
  dialect scanner's constructs and grammar (environments paired by NAME as the engine pairs them — nested like well-formed parentheses, `@end(b)` never closing `@begin(a)`, what pairs with nothing text — held to the real engine's HTML, and live edit's numbers with them: an opener that pairs with nothing counting for nothing, its label none, in numbering and the index; which lines are fenced code — any indentation, a longer fence holding a shorter, an unclosed one to the end, a backtick run with a backtick after it no fence, a closer nothing but its run — one rule for the scanner, numbering and the index; spaces around an environment's name nothing, as in the engine; an `@begin(…)` holding no name drawn as written, no environment and no directive, its unnamed `@end(…)` closing nothing around it), live edit's model (a wikilink's `|external` hidden as reading view drops it, a table's `\|` the table's; nothing inside a link, maths, a citation or a {{var}} formatted; `@begin(clew-only)` Clew only; an environment's concealed closer a pad, the clew-only head said once; a list item ending at an environment's `@end`), ⌥⌘E's environment with its name typed once (where it goes — a blank line taken, a line with text never split, a selection by whole lines indented a step —, the name copied into the closer as typed, the element form's bare closer, Enter, Tab and Esc ending it and theirs again after, an edit elsewhere ending it, undo), an environment's two names edited as one in live edit (an edit of either copied into the other in the same transaction, a name emptied and typed anew still linked, nested pairs their own, sigils as written, one undo, never another's change, a bracket ending it, ⌥⌘E's field left its own whichever filter runs first), environment frames (a rule per level, outermost first; a foot turned over at each level's opener, a foot at its closer, none at an unclosed one's end; a block inside one boxed with its rules; a body drawn without the indentation the engine strips — its non-blank lines' common prefix, a nested body its own, tabs as written, none for an unclosed one —, in both states, a list's columns less it, never two hidden ranges overlapping), `@begin(clew-only)` (a box in the preview's engine; nothing in a site export, an HTML export or LaTeX; the inline and `+` forms; print hides the box), "Export notes as PDF" (which notes, each PDF's name from the notes' common folder — subfolders kept, a shared name numbered, Keep Both's —, one note at a time, a failure the note's alone, a stop), reveal rule,
  inline renderer and toolbar state/layout (a touch-first host's own items; a list's indentation column, the font's space, and every list rule counting in it; an indentation holding a tab a box of its own; a numbered item's lines hanging by its number, and which lines carry it), format toggling, the `//` menu, link hover previews (what Open opens where), spell checking (what is not prose, through the real scanner and parser — a Meta Bind widget's words among it; the right-click menu; the dictionaries off the Mac), searching Settings (a query's words, every one to match, where they stand, a section's rows and hints as units), the Spelling and autocorrect hints by the host (iPadOS's checker and the keyboard's corrector on a touch-first host, the Mac's and the others' word for word), the pages by the host (what a host lacks — Office documents, Shell, the update check, the CJK fonts — no page, group or words, the desktop's word for word; the office rows built for their page alone), autocorrect (which word a space or Enter finished, past its punctuation; a near miss with its first letter, a capital only where a sentence starts, never in code, a Meta Bind widget, still-open constructs, URLs, paths, file names or domains typed a key at a time; its own undo step; the setting heard at once where the keyboard corrects, nothing sent where Clew does), what `{{name}}` stands for in live edit (the header as the engine reads it, held to the engine), book-style paragraphs in live edit (indented where reading view indents, held to the engine's HTML), a quote ending at its first line without `>` in the editor's markdown tree (each line's quotes held to the engine's HTML; the text after it never coloured as the quote), a Meta Bind widget taken whole in the editor's markdown tree and the dialect scanner (the widgets the real engine takes, nothing inside one formatted, code and maths keeping theirs), a proof's ∎ in reading view (where the real engine puts each mark, and which of them preview.css places — never a paragraph's —, a code block's in its padding, a numbered equation's on a line of its own, room kept for it, and the rule's numbers — the bottom right, a code block's padding, the room's amount), the preview pane's targets, cross-reference numbering and completion, citations, PDF annotation notes, headerless tables (with parity against the engine's tokenizer), the caller token, the message guard, tabbing (parser, layout, LaTeX), PDF frame rewriting, the vault-trust store and its enablements, the preview CSP, the vault code summary, PDF quote-and-cite (text, escaping, placement, printed pages), what a site export publishes, build-warning grouping, the write guard and the conflict text helpers, the page navigator's band, figure errors, the PDF save guard, deep links and the clew command, the shareable callout resolver, the device word, where notices sit, pinned apps, the demo vault's updates (untouched files by hash and by shipped history, a record-less copy dated by its files), the ticker's live rules, origin-bound network grants, books (the master reader, chapter titles, words and status, the index's chapter lists and their renames, a build's warnings placed, a book's numbers, a book's citation header), an app's secrets (the store, the methods), the system font index (family names, the cache), an export's figures outside the vault (the engine's marker, which folder may go, the prune, a Mermaid diagram left out said for the iPad and for a desktop) and what draws them (the setting per trust, the TeX tools' refusing stand-ins), a chapter proof (its files' names, whether a full run can number it), what the Insert commands write (the `@` forms, never a colon directive), converting a vault's colon directives (a note's plan, what a choice writes, a note changed under the dry run, the backups, byte-exact undo), a PDF embed's size (the link's sizes, the one-page sum, the viewer held at it), live edit's block field (a table drawn, its references numbered as its note or book numbers them, a note holding one keeping all its live edit, a construct that cannot be drawn costing only itself — in the block field and the inline layer), the settings file (a dev.11 pin read as the default, a choice kept through saves and relaunches), what a figure's named font family is given (whole families, none past the cap or unknown, one rule for the preview and an export), embeds in reading view (an image within a line drawn in place, a block alone on its line, the rest links), the index cache's save (the same bytes in slices, written off main's thread, a newer index superseding), what a PDF via LaTeX runs (latexmk's and biber's configuration the user's own — a `latexmkrc` or `biber.conf` planted in the build folder, or written there by the document's TeX, run against the real tools and never read; a `biber` or `pdflatex` planted there never found, the tools' PATH holding absolute folders only), a restricted vault's PDF via LaTeX refused by name (a note's, a book's, a proof's words), live edit's title-page lines (which directives, which forms) a quote inside a list item (its item's marker, its indentation), and Enter, ⌘Enter and ⌘L in a list item (a line in the item at its content column, the next item after the whole of it, numbers and boxes, where CodeMirror's rule still applies; ⌘L making any line a task as Obsidian does, every line of a selection — and pressed through the note editor's real key stack, lang-markdown's keymap after them, every other Enter and Backspace as before), Clew's LaTeX export style (what it adds to the user's config, where the header and the user's keys win — the header's Lang, its pdflatex, its paperless class options, a book master's over its chapters' — babel's names the engine's, only commands an old TeX has, and through the real worker and LuaLaTeX: EB Garamond over the user's face), the title-page directives as LaTeX's own title (a body block compiled in the style, its authors set alike, its title the PDF's; a header with no date printing none; a header's `LaTeX maketitle: false`; no style; a book's master and chapter), what an export reads as reading view does (a first line `word: …` the note's text in HTML, LaTeX and a book's chapter, a fenced header still the header; the vault's bibliography resolving in HTML, a header's false winning, a note's own file only where its header asks, LaTeX natbib's; the vault's style over the user's config and under the note's header, a custom .csl by its file — the one object reading view's config and an export are given), the export pipeline's host-neutral modules (no Electron, fs or process; node:path alone; importable with no process), a host without an engine refused in words, a failure's words, whether a build gets the style and each platform's emoji face, an export's build configuration over a stand-in configManager (the fenced header, HTML's Biblify less the file, LaTeX's title, the style decided once and by the engine's own instance only), an embed's path from the output (realpath for LaTeX, a book's from its chapter) and a note's processFile options, a host's built-in TeX (the pinned mp-tikz-wasm's bundles — a styled note's maths in Garamond-Math, Latin Modern Math under a header's own preamble, dated now), Obsidian's `%%` comments (a block and within a line, hidden through the preview's engine and in HTML and LaTeX exports, never inside code or maths, an unclosed one text, a note with a header's own `%` first), the files TeX could not find in a PDF via LaTeX (read from a log broken at 79 bytes — a letter cut by pdfTeX, kept whole by LuaTeX — or from mp-tikz-wasm's diagnostics, through the real latexmk and the pinned build, named in the export's summary), Garamond-Math only for a document with maths (what counts, erring towards yes; through the worker, LuaLaTeX and the built-in TeX), a failed PDF via LaTeX's first error with its help (the first paragraph, the error's own, no terminal instruction in either, a package's `(name)` lines joined, the first error's diagnostics or none, a LaTeX3 error's after its blank line, a message or help line TeX broke at 79 bytes read whole — a letter pdfTeX cut, from the bytes — and never a line that only filled the width, the empty line a line its engine ended at its width left dropped once (a help after a long source line's context, a message or help line of 79 bytes; pdfTeX, LuaTeX's 80 for a context, XeTeX's characters), the help the log's and a host's diagnostics only where the log has no first error; the real latexmk and mp-tikz-wasm's log and diagnostics, the iPad's words beside the Mac's), the owner's switch (the engine's Sublime ⌘-click script, off by a hunk in the master's working tree that `sync-engine` copies as it finds it: none in a note's HTML export or the preview's render, through the real workers), the file explorer's folders (every one closed until opened, an old closed-folder list dropped), the engine's dependencies (every one resolving inside its own node_modules at its lockfile's version; dev, CI and packaging installing them by one helper), the file explorer's icons (a name's — the whole name, then the longest extension, Clew's own kinds among them, every key lowercase as the lookup asks —, a folder's by its name, open and closed, its light variant, every icon the table gives vendored and nothing else, the explorer asking by the folder's own name, every kind Clew opens an icon of its own) — 1568 tests. DOM/UI work is
  verified with the smoke harness. GitHub runs `npm test` on every push to
  main and every pull request (`.github/workflows/test.yml`, the owner's yes
  2026-10-23): ubuntu-latest, Node 24 (Electron 43's), the pinned
  mp-tikz-wasm staged from its release (`MPTIKZ_SRC=/nonexistent`, checked by
  sha256), actions pinned to commit SHAs, no secrets. What needs TeX Live,
  macOS's own fonts or the jmarkdown master skips there by name (22 skips
  with TeX hidden, measured: run 44076532348, 2026-11-17). A new test that needs a tool or an asset skips
  by name where it is missing, as these do, or the run goes red.
- **Smoke harness:** `CLEW_SMOKE=/path/out.png CLEW_SMOKE_SCRIPT=scenario.js
  [CLEW_SMOKE_FRAME_SCRIPT=frame.js [CLEW_SMOKE_FRAME_MATCH=substr]]
  [CLEW_SMOKE_VAULT=/path/vault] electron .` — SMOKE_VAULT opens exactly that vault, never touching the
  user's restored vault set (always pass it). Boots the app — WAITING for
  the first window and its page (`smoke-boot: window after … ms, page
  loaded after … ms`; at least the old 3 s, at most 120 s with an error
  naming the step), because a fixed 3 s failed on a loaded machine — runs the
  scenario in the renderer (dev hook `window.__clew` exposes the stores,
  registry, ipc), optionally drives the preview iframe's document via
  webFrameMain (with FRAME_MATCH: EVERY clew-preview frame whose URL
  contains the substring, in turn — live edit's `__clew_block__` frames —
  the script seeing `SMOKE_FRAME`, the URL's last segment, to tag its
  lines), screenshots, and exits HARD (`app.exit` after flushing
  editors — the office close guards would otherwise hang the harness on
  their own success). Runs are INVISIBLE (2026-09-29): no window shown, no
  focus taken, no Dock icon; CDP focus emulation tells the page it has
  focus, and the harness's keys never reach the native menu (every ⌘ chord
  used to open "About Electron"). More knobs, all documented in main.js:
  `CLEW_SMOKE_VISIBLE=1` (show the window, to watch a run),
  `CLEW_SMOKE_NO_TEX=1` (a machine with no TeX: `toolchainPath()` and
  export.js's `findTex` leave out every folder holding a TeX program),
  `CLEW_SMOKE_LOG=1` (every console line), `CLEW_SMOKE_ALLOW_STALE=1` (run
  on a `dist/` built from other sources — by default the harness REFUSES,
  naming the changed files: `src/main/build-stamp.js`, `dist/
  build-stamp.json`, `scripts/stale-check.mjs`, which the sweeps and
  boot-test.sh call first), `CLEW_SMOKE_SCRIPT_RELOADED=/p.js` (the
  scenario's second half, run in the page a reload brought — a trust change
  reloads the window; logs `smoke-reloaded: <n>`), `CLEW_SMOKE_TRUST_PROMPT=1`
  / `CLEW_SMOKE_TRUST_NOTICE=1` (draw the modal trust prompt / the one-time
  notice, which smoke runs otherwise skip), `CLEW_SMOKE_NET_LOG=1` (every
  http(s)/ws(s) request that leaves the machine, as `smoke-net: <method>
  <url>` — how a run proves Clew made none), `CLEW_SMOKE_WEBRTC_POLICY=<p>`
  (the window's WebRTC IP handling, to measure what an app frame's ICE can
  do), `CLEW_SMOKE_METRICS=/p.json`
  (app.getAppMetrics), `CLEW_SMOKE_CONFIRM=save|discard|cancel` (answers
  the office Save/Discard/Cancel dialog without UI),
  `CLEW_SMOKE_EXPORT_DIR=<abs>` / `CLEW_SMOKE_REPLACE=replace|keep|cancel`
  (answer "Export notes as PDF"'s folder dialog and its "already exist"
  question), the right-click menu of an editable place never drawn but said
  — `smoke-context-menu: misspelled=<word> items=…`, the item named in the
  page's `window.__clewSmokeMenuChoice` carried out, Learn Spelling only
  `smoke-spell-learn: <word>` (Electron would write it into the OS's own
  dictionary) — and `CLEW_SMOKE_SPELL_LANGUAGES=1` (the Windows/Linux
  spelling-languages row shown on a Mac; main/spellcheck.js), a trash under the
  harness moves the file into the run's userData (`smoke-trash/`) and logs
  `smoke-trash: <rel>` instead of filling the user's own Trash,
  `CLEW_SMOKE_CLOSE_WINDOW=1` (drives a real window close; logs
  `smoke-windows: N`), `CLEW_SMOKE_CLIPBOARD=1` (+`__clewSmokeClipboard`
  preload), `CLEW_SMOKE_MENU=1` (the application menu as the OS holds it,
  one `smoke-menu:` line per item with its accelerator and enablement,
  a checked item ending ` ✓` —
  a native menu is an OS-level window that capturePage cannot see, so
  this is the only assertion a menu change can carry;
  `CLEW_SMOKE_MENU_CLICK='Window > Alpha'` then clicks that real item and
  dumps its menu again as `smoke-menu-after:`, and with
  `CLEW_SMOKE_CLOSE_WINDOW` the Window menu is dumped once more after the
  close as `smoke-menu-closed:`), and REAL input:
  a scenario queues `window.__clewSmokeInput =
  [{click:{x,y}} | {tripleClick:{x,y}} | {move:{x,y}} | {text:'abc'} |
  {combo:{key,modifiers,text?}} | {wait:ms} | {frameClick:{match,selector}}
  | {drag:{from, to, steps?}} | {until:{selector, ms?}}
  | {click:{selector}} | {move:{selector}}]` (the last two resolve an
  app-page element when their turn comes — a popover's button, a pill after
  a re-layout; resolved points are never written back into the queued
  event, which a scenario may queue more than once)
  (the queue is read ONCE, after the scenario returns, so a flow of many
  steps is queued whole: `until` waits — ≤`ms`, 15 s by default — for an
  app-page element, a sheet's next state, where a fixed wait would guess; a
  click's `button: 'right'` is a right-click, the explorer's menus; its
  `hold` keeps the button down that many ms, as a hand does — sent back to
  back, a click can finish before a focus change its press set off lands,
  which hid the link preview's lost clicks until 2026-11-28)
  (`drag` presses at `from`, moves with the button held and releases at
  `to` — each end `{x,y}` or `{selector, dx?, dy?}`, found when its turn
  comes: the Book panel's grip;
  `move` is a bare pointer move — hover; `modifiers` on it makes a
  ⌘-hover; a combo's `text` makes the key TYPE, as a real one does — a real
  Enter carries `"\r"`, which is what puts a newline in a textarea, and the
  default, text-less key inserts nothing; a combo's `code` names the
  physical key when `key` does not imply it — a Mac's ⌥Q is key "œ" on
  code "KeyQ"; `frameClick` clicks the centre of an element INSIDE a preview
  frame whose URL contains `match` — cross-origin, so the scenario cannot
  measure it — resolved at dispatch time, open shadow roots searched too:
  the PDF viewer draws its UI in one; when no page-level preview frame
  matches, a frame at ANY depth — an app's `clew-frame://` inside a note's
  frame — placed by adding each ancestor iframe's box), dispatched over CDP
  `Input.dispatch*` — `webContents.sendInputEvent` NEVER reaches OOPIFs
  (i.e. every preview iframe), and combos need real modifier keydowns
  around the letter. Each key carries a REAL `keyCode`, because xterm —
  like anything reading the legacy field rather than `key` — sees nothing
  otherwise: named keys from a table (Enter 13, arrows, …) and punctuation
  from its US-layout key, NOT its charCode (`-` is 189; 45 is Insert, which
  is what the terminal read it as, silently dropping every hyphen typed —
  measured 2026-09-25). Anything unlisted gets 0, so a library falls
  through to `key`. Use it for every UI change. Reusable scenarios and
  the big-vault generator live in `smoke/` (its README has the recipes
  and the 5k-note baseline numbers) — extend that folder instead of
  rewriting scenarios in session scratchpads. Every runner there
  (`smoke/sweep-lib.sh`, 2026-10-05) gives each run a fresh
  `CLEW_USER_DATA` in a temporary root and FAILS, by name, a run whose log
  has no `smoke-boot:` line: with Clew.app open, a run on the dev profile
  (`clew`, the packaged app's `Clew` on a case-insensitive disk) loses the
  single-instance lock and exits 0 having run nothing — live-sweep.sh
  passed that way. A scenario run by hand needs `CLEW_USER_DATA` too.

## Architecture (three processes + render workers)

**Multi-window: one window = one vault = one `VaultSession`**
(`src/main/session.js`): each session owns its own VaultManager, Indexer,
RenderService, KvStore, and SearchService and sends events only to its
window. IPC handlers resolve the sender's session (`sessionFor`); never
reintroduce vault singletons. Opening a vault (`main.js#openVaultAnywhere`)
focuses the window that already has it, fills a vaultless window, else
creates a new one — the same vault is never open twice. `settings.
openVaults` restores every window at launch. The one macOS menu tracks the
FOCUSED window (per-session state in menu.js; rebuilt on
browser-window-focus) — or, with none focused, the one focused LAST
(`session.lastFocusedAt`), not the newest. The **Window menu lists every
open window** by vault name plus its active tab (`menu.js#windowItems`; the
owner's ask 2026-10-01), the focused one checked, choosing one bringing it
forward (`main.js#focusWindow`). It is the same list on every platform and
deliberately NOT role `windowMenu`: every native window title is "Clew" (the
title bar is drawn by the page), so macOS's automatic list said nothing.

- `src/main/` — `main.js` (windows + vault orchestration, guards, smoke
  hook — captures every window), `session.js` (per-window services),
  `vault.js` (vault manager, chokidar watcher, file ops, attachment saving,
  `.clew/` state) — **the watcher lives inside a descriptor BUDGET**
  (`fs-utils.js#watchFilter`, `WATCH_BUDGET`, process-wide because every
  window has a watcher and the ceiling is per process): it holds one open
  descriptor per watched FILE, and past ~10,240 held descriptors libuv
  cannot fork at all, which kills the render worker with `spawn EBADF`
  (measured 2026-09-25 on the owner's ph341 vault: five folders symlinking
  one 309 MB reveal.js tree, 100,169 descriptors, reading mode dead).
  chokidar has no cycle guard, so the duplicate symlinked dirs the vault
  walk already skips (`shouldRecurse`) are handed to the filter as well;
  past the budget it stops and says so — `console.warn` plus
  `EV_WATCH_CAPPED` → a notice in the window (and `vaults.info.watchCap`,
  for the window that reloads after the scan settled). **WHAT the budget
  buys is decided before chokidar walks** (`watchOrder`/`watchPlan`, owner's
  policy 2026-09-25), because the budget alone was not enough: chokidar
  takes what it meets, so ph226-426 watched SIX of its 81 notes and spent
  the rest inside a font icon set. Three tiers — notes (`.md`/`.jmd`), then
  the documents Clew EDITS (canvas/base/bib/pdf/office/excalidraw, via
  `shared/file-types.js`, which moved out of `renderer/lib/` so main and the
  renderer share one idea of what a file is), then everything else
  breadth-first. Images are deliberately NOT a tier: 20,000 icon `.svg`s are
  20,000 images, and depth already tells a vault's own attachments
  (`Attachments/x.png`) from a vendored library (`x/libs/…/svgs/…`). The
  plan claims each file WITH its ancestor dirs (chokidar cannot descend into
  an ignored dir), and `watchFilter` honours it during the scan only —
  after `ready` the budget alone applies, or a file created in the session
  would be in no plan and never watched. The budget bounds the INITIAL
  SCAN only: after chokidar's `ready` the gate reopens to `WATCH_CEILING`,
  because a spent budget otherwise makes the watcher blind to every NEW
  file for the life of the session — which is how a capped vault stopped
  showing notes the user had just created (2026-09-25). And Clew's own file
  operations never wait for the watcher at all: createNote/createFolder/
  rename/trash call `vaults.refreshTree()`, which is both immediate and
  immune to a spent budget — and so does EVERY Clew write of a new file
  (2026-09-30, the owner's PDF exported into ph341 and invisible for 6+
  minutes): `writeNote` when the file is new, `saveAttachment`, the
  kv-store's first clewdata.json, and `vaults.refreshIfInside(abs)` (a file or
  a folder — the vault's root counts: until 2026-11-26 a batch of PDFs into
  the root that replaced one never showed it, `smoke/print-batch-root-
  scenario.js`) after a
  note export, a site export or a canvas PNG lands wherever the user chose.
  A new writer of vault files does the same. **Across windows**
  (2026-09-30, measured by `smoke/watch-repro.mjs`): a window's SCAN takes
  only its share of what is left (`fs-utils.js#scanShare`: all but 2,000,
  never more than half past that — 6,000 for the first window of a process,
  then 1,000, 500, …), because first-come took everything and a second
  window's vault went unwatched; and after `ready` a path the scan KNEW
  (`knownPaths`: its files and their folders) is refused free, because
  chokidar re-asks about every entry of a folder on each event — buying the
  old ones emitted ~1,000 spurious `add`s and spent the ceiling's headroom,
  after which no window saw a new file. Only genuinely new paths spend it.
  `CLEW_WATCH_BUDGET=<n>`
  (scenarios only) forces both numbers low, i.e. a blind watcher
  (`smoke/export-refresh-scenario.js`). The rules are applied to the
  vault-RELATIVE path: testing the absolute one ignored every file in a
  vault that merely lived under a dot-directory, `indexer.js` (the metadata cache: extractor over every
  note, link resolution, incremental patches, `embeddersOf()` — who
  transcludes a path, transitively; its `.clew/cache.json`, saved 2s after
  the last change, is built in slices and written off main's thread —
  `saveCache`, `indexCacheJson`, `writeFileAtomicAsync`, a newer change
  superseding a save under way; until 2026-10-15 one synchronous stringify
  and fsync of 5.4MB on 5,000 notes, a 16–31ms stall of main here and a
  150–175ms frame on the iPad, `smoke/index-save-scenario.js`),
  `render-service.js` (one-shot
  warm jmarkdown workers — see below — plus `toolchainPath()`, which extends
  PATH with TeX/homebrew dirs), `protocol.js` (`clew-preview://`),
  `search.js`, `export.js` (HTML/LaTeX/PDF via the engine, plus the
  reading-view PDF), `print-pdf.js` (that PDF: the note's own
  clew-preview:// document printed from a hidden window — no TeX, and
  what the screen shows; polls MathJax/fonts/mermaid before printing),
  `print-batch.js` + `export.js#exportNotesPrint` ("Export notes as PDF
  (reading view)", the owner's ask 2026-11-24 — marked essays, a PDF each:
  `renderer/export-notes.js`'s sheet ticks the notes, a folder's explorer
  menu all of its own, File → Export or the explorer's background the whole
  vault's with none ticked and a filter; main asks for ONE folder, names each
  PDF by the note's path from the notes' common folder (subfolders kept,
  a name two notes would share numbered), asks once about PDFs already there
  — Replace, the old ones to the Trash only once each new one is made, Keep
  Both, Cancel — and prints one note at a time with that same printer, a
  failure the note's alone, Stop ending it after the note being printed;
  unsaved edits are saved first; `smoke/print-batch-scenario.js`,
  `print-batch-stop-scenario.js`),
  `rename-links.js`
  (vault-wide wikilink rewriting), `settings.js` (app-global), `ipc.js`
  (every handler; channel names in `src/shared/channels.js`).
- `src/preload/preload.cjs` — the entire bridge: `window.clew.{invoke,on}`,
  restricted to `clew:*` channels.
- `src/shared/` — `channels.js`, `note-metadata.js` (regex-level extraction;
  NEVER the engine), `bib.js` (BibTeX fields for citation completion),
  `frontmatter.js` (properties parse/serialize — a deliberate YAML subset;
  blocks it can't fully parse are flagged `clean: false` and MUST be
  treated read-only; a value holding a newline or tab is written
  double-quoted with `\n`/`\t` escapes, decoded on read — here and in the
  engine's `query-fences.js#clean` — because written bare its second line
  made the block unclean and every later edit of the note was refused, which
  is what a Meta Bind textArea did until 2026-09-30).
- `src/engine/` — assets the render worker loads: `wikilinks.js` (Obsidian
  links/embeds incl. media + image sizes — an embed ALONE on its line is a
  block (`wikiembed`, whose start() is only ever a line's start: an index
  mid-line cut the paragraph there, and of `![[a.png]] ![[b.png]]` the first
  was "!" and a link, until 2026-10-15), an IMAGE within a line is drawn in
  place (`wikiembedImage`, as an export and live edit draw it), anything else
  within a line is a link; render-service.js's config names each extension it
  loads; SITE_EXPORT branch emits real hrefs; the `|external` alias emits `data-open-external` — the OS default
  app instead of a Clew tab, guarded in `main/open-file.js#planOpen`,
  which is electron-free so its refusals are unit-tested (the file
  explorer's "Open in Default App" takes the same route,
  `actions.openFileExternally`; `SHELL_OPEN_PATH` awaits `shell.openPath`
  and returns the OS's own failure — "no app for the type" — as a notice,
  and under CLEW_SMOKE logs `smoke-open-path: <abs>` instead of launching); `file://` links
  route to the same guard, executables refused BY NAME; note embeds carry
  two independent mode keywords on the alias tail — `|collapsed`/`|open`
  for the fold, `|quiet`/`|bare` for how much frame is drawn — parsed and
  written by `embed-state.js`, which the RENDERER imports too so the
  reader and the writer of the syntax cannot drift, the same arrangement
  as block-refs.js/block-ids.js), `obsidian-fences.js` (```mermaid + ```leaflet maps incl. photo
  maps w/ HEIC conversion), `query-fences.js` (```query/```tasks/```kanban
  + the `vault` global for script blocks), `block-refs.js`
  (`^block-id` markers), `exif-gps.js`, `clew-template.html` (local
  assets, no CDN), `preview.css`. These may import each other but never
  src/shared (dist/engine is a verbatim copy).
- **Block references** (`[[Note#^id]]`, `![[Note#^id]]`): the marker rule
  claims the WHITESPACE before the caret, because `^` is TeX superscript
  in this dialect (`x^2`) and both rules would otherwise be offered the
  same offset. Tables are the one block that swallows a marker line
  anyway — `start()` clips paragraphs only — so `tableBeforeAnchor` takes
  the rows first and re-lexes them, which works because marked UNSHIFTS
  extension tokenizers and a host's load after the engine's. Ids are
  indexed by `shared/note-metadata.js` (the line to scroll to is the top
  of the block, not the marker) and written by the "Copy Link to Block"
  command (`renderer/editor/block-ids.js`), which imports its idea of a
  legal id from block-refs.js so writer and reader cannot drift.
- **Obsidian's `%%` comments are hidden** (`src/engine/obsidian-comments.js`,
  the owner's C1, 2026-10-22): `%%…%%` within a line, and a block from a
  line's `%%` to the next `%%`, leave nothing in reading view, a note or book
  export (HTML, LaTeX, PDF via LaTeX), the reading-view PDF or a site export;
  live edit is source and shows them. Two marked rules, LOADED by the
  preview's generated config (render-service `Extensions`, which the site
  export shares) and REGISTERED by every export (`export-config.js#
  EXPORT_EXTENSIONS`, which export-worker.mjs hands the engine's
  registerExtensions after importing it — an export runs the user's config
  cascade, which names none of Clew's rules; Clew-iOS registers the same
  list). The closer is never looked for inside code or maths (fences, code
  spans, `$…$`, `$$…$$`, `\(…\)`, `\[…\]`, `\begin{x}…\end{x}`, escapes); the
  block rule's `start()` is only where the rule then takes the block (a
  declined start would cut the paragraph before it in two); text after a
  block's closer on a LATER line is prose, as Obsidian's help says. An
  UNCLOSED `%%` is text — Obsidian hides the rest of the note (its help);
  Clew does not (Clew-boss, 2026-10-22). In a note WITH a header, jmarkdown's
  own `%` comment (installed per document, so tried first) takes the rest of
  the line at an inline `%%`: `a %%b%% c` loses ` c`, as it always has; a
  block is hidden whole either way. Until then a note without front matter
  printed them — the demo's Project Board and Round Trip.excalidraw in every
  export. `tests/obsidian-comments.test.js`,
  `smoke/obsidian-comments-scenario.js`.
- **`@begin(clew-only)` … `@end(clew-only)` is for Clew's own views only**
  (`src/engine/clew-only.js`, the owner's ask 2026-11-24, named by them the
  same day: an essay's marking controls — a "marked" button, a grade — kept
  out of the PDF that goes back to its writer, and out of any page outside
  Clew, where they would do nothing). A Clew environment, as `@reveal` and
  `@app` are, so `@clew-only[…]` (inline) and `@clew-only+[…]` (block) come
  with it. Its body is markdown, drawn in reading view and live edit (headed
  "Clew only · left out of PDFs and exports", its rule dashed on its own
  level — the owner's report 2026-11-26, and the per-level rules below,
  `smoke/live-clew-only-scenario.js`) inside a `.clew-only` box that preview.css hides from
  PRINT — so the reading-view PDF (a note's, a book's, a batch's) leaves it out
  with no gap. Everything that LEAVES Clew leaves it out: a site export (the
  preview's configuration; the handler reads CLEW_SITE_EXPORT) and every note
  or book export — HTML, LaTeX, PDF via LaTeX — which registers
  `clewOnlyExport`, nothing in any format (`export-config.js#
  EXPORT_ENVIRONMENTS`, handed to the engine's `registerBlockEnvironment` by
  export-worker.mjs — Clew-iOS registers the same). The preview's generated
  config loads the file by its DEFAULT export (render-service `Environments`,
  an entry with no `from`): a `from` entry registers each name as an export
  name, and a hyphenated name cannot be one. Not the engine's `print`/`web`:
  those choose an output FORMAT, and the reading-view PDF is HTML, so
  `@begin(web)` prints there. Before it, such a block was the generic
  container — printed in every PDF, its `<button>` as text in LaTeX
  (measured). It was `@begin(noprint)` for a day, keeping HTML exports
  (50c2e2e); no build carried that name. `tests/clew-only.test.js`,
  `smoke/print-batch-scenario.js` (the PDFs, by pdftotext).
- **Figures without a TeX install** (`src/engine/figures.js`): TikZ,
  MetaPost, LaTeX and plain TeX typeset IN the preview by the owner's
  mp-tikz-wasm (staged by `scripts/stage-mptikz.js` from the pin in
  `shared/mptikz-manifest.json`; `paths.js#mptikzAssets`). Six syntaxes —
  ```tikz / ```metapost (Obsidian's TikZJax shape), ```latex / ```tex
  (Clew's), `:::TiKZ`, `@begin(TiKZ)` / `@begin(metapost)` — emit
  `<tikz-diagram>` / `<metapost-diagram>` holding the source as TEXT
  (`mathjax_ignore`, or MathJax eats it); `preview-client/figures.js`
  loads the library's `auto.js` and owns the morph guard;
  `main/figure-bake.js` typesets for site export. The fences and the
  directive are marked extensions loaded after the engine's own, the
  environments are `Environments` config entries in 'custom' mode, so a
  LaTeX export (user's own config) never sees this file. A ```latex
  snippet is wrapped in `standalone` + `varwidth` and runs on LuaLaTeX; a
  complete document (`\documentclass`) is typeset as written, one SVG per
  page; ```tex runs on plain LuaTeX (needs 0.2.1 or later as PUBLISHED —
  before 0.2.1's LuaTeX rule fix every DVI rule trapped the wasm module under both
  LuaTeX formats). Every block takes
  `show=figure|code|both` (bare `code`/`both` too): code is marked's OWN
  `code` token (returned outright, or attached as a child token), so it
  goes through the same highlight.js pass as any fence; the one addition
  is a MetaPost grammar, registered on the ENGINE's highlight.js by
  resolving from the worker script (`process.argv[1]`), with the word
  lists in `engine/metapost-words.js` — which the editor's
  `renderer/editor/langs/metapost-mode.js` imports too, so the preview
  and the source pane cannot drift (`langs/tex-mode.js` is the TeX
  side; `langs/fence-languages.js` is lang-markdown's `codeLanguages`
  hook; theme.js maps the lezer tags onto the overlay's jmd-* classes).
  **`font=note`** typesets a figure in the note's own face: the wrapper
  emits fontspec (luaotfload's `\font` for plain TeX) naming files with
  `Path=./`, forces a Lua engine and `fonts=woff2` (real `<text>` in an
  embedded subset), and marks the element `data-opentype` — also set on any
  complete document loading fontspec/unicode-math itself. That mark is
  what `preview-client/figures.js#ensureLoader` keys on: it asks auto.js
  for `+opentype` ONLY when a marked figure is on the page AND the staged
  build's `bundles/index.json` lists the bundle (a findable luaotfload
  costs every LuaTeX run ~180 ms; asking for a bundle that is not there
  fails the whole engine — 0.2.1 had none, so a build staged from it
  refuses marked figures BY NAME; 0.3.0 and later have it). The list is read once by auto.js, so a marked
  figure arriving later reloads the preview once. The faces come from
  `main/note-fonts.js`: extracted at app start from the machine's own font
  folder (`Avenir Next.ttc` is a COLLECTION, and a collection is garbled
  under woff2 — dvisvgm keys faces by path, not index — so the four faces
  are split into one file each; Segoe UI on Windows, static Cantarell on
  Linux; nothing is ever shipped) into `<userData>/note-fonts/`, served at
  `__clew_assets__/notefonts/`, handed to the engine by `mpTikzWasm.
  addFiles` BEFORE the loader is injected, and named to the render worker
  through `CLEW_NOTE_FONTS`. A site export bakes such figures as OUTLINES
  (`figure-bake.js`), never embedding Apple's or Microsoft's face in a
  published page. The manifest pins mp-tikz-wasm 0.5.1 (published 2026-11-05,
  with its Ghostscript archive, whose module is 0.4.0's — 0.5.0's engines,
  formats and bundles, its JavaScript saying a failed document's errors
  whole, and `result.texLogBytes`; 0.5.0, 2026-10-21, brought the opt-in
  `latex-doc` bundle, BibTeX and makeindex as wasm, `latex()`'s `date`;
  figures render as under 0.4.0; 0.3.0, 2026-09-28, was the first release
  carrying the `opentype` bundle), so the
  feature is live on every machine that stages from the pin, not only where
  the master is built — and staging prefers the master wherever it exists,
  so a build meant to carry the PIN sets `MPTIKZ_SRC=/nonexistent`.
  **PostScript** (mp-tikz-wasm 0.4.0, built 2026-10-09, pinned as published 2026-10-10): PSTricks, EPS images,
  graphicx's `\rotatebox`/`\scalebox` and raw `\special{ps:}` render through
  Ghostscript — the `ghostscript` bundle (dvips headers, PSTricks; in the main
  archive) plus an AGPL module, `ghostscript/gs.mjs` + `gs.wasm` (12.5 MB), in
  an archive of its own (`manifest.ghostscript`, staged into the same tree).
  `figures.js#stagedBuild` asks for `+ghostscript` whenever the build lists the
  bundle AND its 774-byte `ghostscript/SOURCE.md` answers; the library fetches
  gs.wasm only for a figure whose DVI carries such PostScript (measured: a note
  without any never loads it). Leave the module out of a build (Clew-iOS's
  App Store question) and nothing asks for it. THIRD-PARTY-NOTICES offers
  its source as the release's own `-source.tar.gz` (the pin's
  `ghostscript.source`, named by gen-notices.js, never staged). `figure-bake.js` does the same
  for site export; `asset-stamp.js` stamps gs.wasm (its URL has no version,
  unlike a bundle file's `?v=<sha>`, which protocol.js never looks at —
  `url.pathname` only). `smoke/postscript-scenario.js`. **A family a figure
  NAMES** (`\setmainfont{Optima}`, `\newfontfamily…`, `\fontspec{…}` — read
  by `engine/figure-fonts.js`, in the source or the preamble a TeX fragment
  fills) is handed over from THIS machine: `main/system-fonts.js` indexes the
  font folders by family (the table directories and `name` tables only;
  ~0.2 s once, kept in `<userData>/system-fonts.json` against the folders'
  mtimes), protocol.js serves `__clew_assets__/systemfonts/` only the files
  the index maps a family to, whole collections included (0.4.0's
  scan-local finds every style), and the preview client hands them to
  `addFiles` before its loader goes in — a figure naming a NEW family
  reloads the preview once, as a late OpenType figure does; figure-bake
  does the same for site export (outlines, never an embedded face). A
  family past 64 MB is not handed over. First parse ≈ +80 ms a family on a
  warm engine (measured). A preamble that loads fontspec marks its figure
  OpenType too (`wantsOpenType` over the preamble — a fragment's lands
  there). The
  mptikz root is served IMMUTABLE for a year (protocol.js) and its URLs
  carry no version, so a restaged or upgraded build would be served
  stale: `main/asset-stamp.js` stamps the engines + bundle indexes + app
  version and main.js clears the default session's HTTP cache on a
  change, before any window — measured 2026-09-17, a profile kept a
  day-old luaotfload.sty.
  **`clew-fragments='math macros, colours'`** on any TeX block inserts
  NAMED preamble text, so a note's figures share one copy of the macros:
  `src/engine/tex-fragments.js` owns the names (matching ignores case and
  spacing) and the rule that a VAULT fragment shadows a GLOBAL one — the
  plugins arrangement, global in `clew-settings.json`, per-vault in
  `vault-settings.json`, both handed to the worker as CLEW_TEX_FRAGMENTS
  and resolved THERE so main never keeps a second copy of the rule. The
  renderer imports the same module for the settings rows' shadow hints
  (the metapost-words.js arrangement). `figures.js#applyTexFragments`
  places the text exactly where `font=note` places its block — after a
  complete document's own `\documentclass`, into the `preamble` attribute
  for a snippet or a tikz body, at the top of a plain-TeX source — but
  LAST, after the font block and Clew's own packages, because a fragment
  is the author's code and TeX's rule is that the last definition wins
  (a `preamble=` on the fence itself still beats it). A name nothing
  defines, or the attribute on a ```metapost block, is refused BY NAME in
  place of the figure. Editing a fragment reconfigures (a global edit
  reconfigures EVERY session); renaming one typesets nothing — identity is
  the TEXT, not the name — but leaves every figure still asking for the old
  name showing its refusal.
- **Tabbing** (the ENGINE's since jmarkdown 4ab3d6a — `#jmarkdown/tabbing.js`, the backport of Clew's own; owner's ask 2026-09-30): all of
  LaTeX's `tabbing` — ```` ```tabbing ```` fence or `@begin(tabbing)`, one
  source line a row, `|=` `|>` `|<` `|+` `|-` `|'` `` |` `` `|[` `|]` and a
  `|kill` ruler row, LaTeX's own commands accepted alongside (`\a=` etc. for
  the accents they displace). The layout is latex.ltx's (`\@settab`,
  `\@rtab`, `\@tablab`, …) as a PURE function, `layoutTabbing`, which
  `preview-client/tabbing.js` runs over measured widths (a stop depends on
  the rendered width before it; a ResizeObserver re-lays on fonts, maths,
  resize; morph keeps a block whose source key is unchanged). Pieces are
  `white-space: pre` — a trailing space is part of a width, as in TeX.
  Backported as a MOVE (jmarkdown 4ab3d6a, 2026-10-03): the engine
  registers ```tabbing and @begin(tabbing) itself (after callouts), so a
  LaTeX export has it too; Clew registers nothing and keeps no copy —
  `preview-client/tabbing.js` imports `layoutTabbing` from
  `#jmarkdown/tabbing.js`. The engine's own page script (tabbing-page.js) is
  placed only by a template with a `{{#Tabbing_script}}` section, which
  Clew's has not. The engine's LaTeX differs from Clew's old copy in two
  places only: `\a'{e}` (pdfLaTeX cannot typeset the combining form) and a
  closing blank line.
- **`@reveal[…]`** (`src/engine/reveal-embed.js`, owner's ask 2026-09-25):
  a presentation as a live iframe. Registered as a named ENVIRONMENT in the
  config, which is why one entry serves `@reveal[…]`, `@reveal+[…]` and
  `@begin(reveal)` (begin-end-core.js). Two target kinds: an http(s) URL —
  the only thing that works for a deck a server GENERATES (the owner's are
  index.php behind a local Apache; a .php served from the vault would be its
  source) — and a vault path to an HTML file or a folder holding index.html,
  which goes through wikilinks.js#sitePath so it carries the session id and
  survives a site export. Anything else is refused BY NAME. Deliberately
  unsandboxed, for the reason the preview is. **The engine's attribute
  grammar severs unquoted units** — `height=300px` arrives as `{height: 300,
  px: 'px'}`, `aspect=16/9` THROWS and the engine then loses every attribute
  (measured) — so `attrsOf` glues orphaned units back and a bare number means
  px; anything with a slash must be quoted, which the manual says.
- **Callouts are the ENGINE's** (jmarkdown a7de8c6, 2026-10-02): `> [!type]`
  in reading view, site export, the reading-view PDF AND single-note
  HTML/LaTeX exports (a tcolorbox with the same icon) is jmarkdown's
  `callouts.js`; Clew's own extension and `shared/custom-callouts.js` are
  retired. The TABLE is the engine's import-free `callout-table.js`
  (built-ins incl. its `suggestion`, aliases, icons, `applyCustomCallouts`,
  `untitledCalloutTitle`), which the renderer and main import as
  `#jmarkdown/callout-table.js` — never `#jmarkdown/callouts.js`, which
  loads the engine's config manager (fs, a cwd config read) and must stay
  out of Clew's processes. `engine/admonitions.js` imports the same table
  beside the worker script (`process.argv[1]`), so it shares the engine's
  instance — but only when a callout-table.js IS there (a packaged
  engine-assets/ has no package.json for `#jmarkdown`); otherwise the
  package import, because in a WebKit worker a file: URL beside nothing
  never settles (Clew-iOS, f098976). An UNKNOWN `[!type]` is drawn as a note (pencil, note's colour)
  headed by its name; an untitled callout is headed by its type AS WRITTEN
  (`[!CAUTION]` → Caution — `untitledCalloutTitle`, imported, never
  mirrored); live edit's model follows both (`resolveType(raw) ??
  raw.toLowerCase()`, the head widget's `written`). preview.css,
  live-edit.css and canvas.css use the engine's base (`--callout` note's
  #5b8def) and `.callout[data-callout]` scoping, as jmarkdown.css does — the
  engine inlines jmarkdown.css into every document BEFORE preview.css, so
  Clew's equal-specificity rules (the per-theme clamp) win.
- **Custom callout types** (owner's ask 2026-10-01; Settings → Callouts):
  `callouts` lists in `clew-settings.json` (global, this Mac) and
  `vault-settings.json` (travels with the vault), `{ name, title?, icon?,
  color?, aliases? }`, merged built-in < global < vault FIELD BY FIELD.
  The engine's `callout-definitions.js` owns the rules (name grammar,
  colours by grammar only — hex, rgb(), hsl(), CSS names — icons by name, a
  bad entry SKIPPED with its reason, never half-applied); `main/callout-
  types.js` resolves with the Font Awesome table (`dist/main/fa-icons.json`,
  written by scripts/build.js, 1.85 MB, read only once a definition exists —
  never on a render path). It is SHAREABLE — no Node built-in, no
  `process`, the table handed in by its caller (Clew-iOS runs it in a
  page); the desktop's disk side, `iconTable` and `watchVaultCallouts`, is
  `main/callout-files.js`. It hands the render worker, the export worker
  and the site-export worker `CLEW_CALLOUTS` (finished entries: label,
  colour, icon PATH) and the renderer `CALLOUTS_RESOLVED`; both feed the
  engine table's `applyCustomCallouts`, whose `CALLOUT_TYPES` is a LIVE
  binding (read it when used). A user's own `Callouts` config key wins in a
  note export, by the engine's rule. The colour rides on the element as
  `--clew-callout-color` (never Obsidian's `--callout-color`, an `r, g, b`
  triple in vault snippets), and preview.css / live-edit.css clamp its OKLCH
  lightness per theme — keep those two rules identical. A hand edit of the
  vault file applies live (`watchVaultCallouts`, a watch on `.clew/`).
  Editing either list reconfigures and sends `EV_CALLOUTS_CHANGED`; live
  edit rebuilds its model (`liveRebuild`, the model's cache key carries
  `calloutGeneration()`).
- **Apps in notes** (`docs/dev/frame-bridge.md` §7–§9 with R1–R3; phase 3,
  2026-10-02): `@app[Apps/Timer]` (also `@app+[…]{height=…}`,
  `@begin(app)`) embeds a vault FOLDER holding `clew-app.json` (`id`,
  `name`, `version`, `entry`, `capabilities`, optional `network` origins).
  The engine only marks the place (`engine/app-embed.js` → a
  `<clew-app-embed data-app>` custom element, so a morph keeps it);
  `main/app-embeds-rewrite.js` resolves it AS THE DOCUMENT IS SERVED
  (protocol.js, notes, blocks and canvas cards) through
  `main/app-registry.js#resolveFor` — the refusals by name live in
  `main/app-frames.js#resolveApp` (not a folder, no manifest, bad manifest,
  climbs out, a URL — "remote apps are not supported yet" — and TWO folders
  with one id, both refused). An app runs on `clew-frame://<key>`, key =
  hash(device vault identity, manifest id) — R3: a moved folder is the same
  app; `protocol.js#installFrameProtocol` serves only registered keys, only
  the app's folder (realpath clamp), with the app CSP (`appCsp`: everything
  `'self'` — choice A — unless `network` is granted, inline script and eval
  allowed), no referrer, no DNS prefetch, `frame-ancestors` the preview and
  app origins, the bridge client (`preview-client/clew-bridge.js` →
  `/__clew_bridge__.js`) injected first; in a restricted vault an app not
  yet allowed to run is not served at all. main.js pins an app frame's
  navigation to its own origin (`smoke-app-nav-refused:`). The preview side
  (`preview-client/app-embed.js`) announces the embed to window.top and
  builds the sandboxed frame (`allow-scripts allow-same-origin allow-forms`,
  `referrerpolicy=no-referrer`) only when the host says `app-run`. The HOST
  is the app page (`renderer/app-host.js`): it draws the prompt (modal, never
  in a frame; in a restricted vault before the frame exists — R1, choice
  B), accepts a hello only from a frame whose parent announced that key,
  answers with a MessageChannel port, limits each port (1 MB, 32 in flight,
  50/s burst 200), answers `context` and `open` (`links.open`), and relays
  the rest to main (`APP_CALL`); a grant change closes the app's ports and
  reloads its frames. MAIN decides every call (`main/app-calls.js`): each
  method names its capability, checked at call time against
  `<userData>/app-grants.json` (`main/app-grants.js`, keyed by vault
  identity + id; grantState: restricted apps wait for a run approval, and
  one holding `network` is pinned to its approved code — choice C; a
  `network` grant is bound to its ORIGINS, `networkOrigins`, 2026-10-04: the
  app CSP is the granted hosts the CURRENT manifest still names, never the
  manifest alone; a manifest naming a new host asks for that host only and
  reaches nothing new meanwhile, a dropped host is gone at once — the
  registry re-reads a changed manifest and main reloads the app's frames
  when their HOSTS no longer match (or a new host, or a run approval, must be
  asked), `EV_APP_GRANTS_CHANGED`; a manifest that only asks for MORE is
  asked at once WITHOUT a reload (`EV_APP_ASK`) and the answer reaches the
  running frames as `grant-changed` (§9b — until 2026-10-07 that reloaded
  too, and no app ever got a grant live); a grant from before
  origins were recorded is asked once more; `smoke/app-origins-scenario.js`); paths
  are text types only, never hidden or `.clew/`, and in a RESTRICTED vault
  every read AND every index answer (list, search, index, backlinks) is
  clamped to the vault root by realpath — the index follows symlinks;
  `app.kv` is `apps/<id>/…` in clewdata.json, `app.files` the app's own
  `data/` (25 MB a file, 250 MB an app, no notes, no dot names). **The
  write side** (phase 4): main AUTHORIZES `notes.write`/`notes.append`/
  `properties.set` (note.write: the embedding note; notes.write: any),
  `editor.insert` and `find.show`, answering `{ perform, path }`, and the
  HOST performs them through the editor pool (§10) — a transaction on the
  editor the user is EDITING the note in (`editor/note-edit.js#editorFor`: a tab in
  source/live mode, the active one first; a reading-mode tab's pooled entry
  does not count), else a headless pool entry (`headless-write:<n>`, skipped by
  `reap`) that saves at once and closes — so undo, the dirty dot, auto-save,
  the conflict banner (`conflict` to the app) and history treat an app's
  edit as the user's own. `notes.create` is main's, `wx` — never
  overwrites. `find`: an app opens Clew's search on its note, and Clew's
  search query in that note is forwarded to it (`editorPool` 'find-query').
  `clipboard`: main's clipboard (an in-memory one under CLEW_SMOKE unless
  CLEW_SMOKE_CLIPBOARD). Writes are rate-limited 5/s per port. App frames are
  HOISTED out of the morph (`preview-client/app-embed.js`, the office
  live-embed arrangement): an app's own insert above it re-created the
  `<clew-app-embed>` and restarted the app until it was. Settings →
  This vault → Apps (a subsection of its own) lists them with their live
  embeds and Revoke. Live edit draws an `@app` alone on its line and the
  `@begin(app)` form as block frames, like `@reveal` (`live/model.js`,
  `rich-fences.js#RICH_ENVIRONMENTS`; until 2026-10-04 a chip, and the app
  never ran there); an inline `@app[…]` in a sentence stays a chip.
  **`pin=top|bottom`** (the owner's ask 2026-10-04) holds an app at that edge
  of its pane while its place is out of view there — CSS sticky's rule, in
  `shared/app-pin.js`, done by STYLE alone so the frame never moves or
  reloads: reading view makes the hoisted holder `fixed`
  (`preview-client/app-embed.js`; never inside a live-edit block document,
  `data-clew-block`), live edit sets the block frame's `top` from the
  height map even when CodeMirror has not drawn its block, keeps it from
  eviction, and gives `EditorView.scrollMargins` its band so the caret is
  scrolled clear (`live/frame-layer.js`). `smoke/app-pin-scenario.js`. Both modal prompts — this one and the vault-trust
  prompt — FOCUS THE QUESTION, never Allow/Trust: a prompt can appear while
  you type (an app's frame renders a moment after its line) and a focused
  Allow took the next Space as the answer (measured 2026-10-04). The demo
  vault's six sample apps (`Features/App Gallery.md`, `Apps/*`) are the
  worked examples, `smoke/app-gallery-scenario.js` their proof. The Stock
  Ticker's /Live stocks/ (Finnhub, 2026-10-04) is the example of a SECRET an
  app keeps — through **`app.secrets`** (2026-10-07, the owner's "stored
  securely on the iPad", frame-bridge.md §9c): `clew.secrets.get/set/delete`,
  small strings on THIS DEVICE only, never `app.kv` (clewdata.json travels
  with the vault). Desktop: `main/app-secrets.js` (electron-free, cipher
  handed in) under Electron safeStorage in `<userData>/app-secrets.json`,
  Linux `basic_text` refused; Clew-iOS: the Keychain. The HOST scopes the
  store (vault identity × app id) from the port; Revoke and Forget-vault
  clear it; no grant → `denied`, never a value; a value is never logged.
  `callApp` is ASYNC for it — every host awaits. Without the grant the
  Ticker's key lasts the session only (until 1.2.0 it was the frame's
  localStorage, which an iPad dropped at every launch). Finnhub's preflight
  allows no request headers, so the key goes as the `token` query parameter
  (measured); `smoke/ticker-live-scenario.js` runs it against
  `smoke/finnhub-stub.mjs` (`kept-as-secret=1`), `smoke/app-secrets-
  scenario.js` the rules, `smoke/app-sweep.sh` every app scenario. **Events** (§8, 2026-10-03): `note-changed` when the
  embedding note changes on disk (to ports that may read it), and
  `grant-changed` when an answer ADDS capabilities — delivered live, no
  reload; anything removed (and Revoke) closes the ports and reloads. While
  an app with a write grant holds a live port the status bar says "✎ …
  can edit notes" (`app-host.js#livePortsChanged`; dead frames swept every
  2 s). The demo vault's
  `Apps/Flashcards` + `Guide/Apps in Notes.md` are the documentation and the
  fixture; `smoke/app-bridge-scenario.js` the proof. Under CLEW_SMOKE the
  grant store writes nothing. WebRTC (choice D) is measured, not set:
  `CLEW_SMOKE_WEBRTC_POLICY`.
- **Books** (`docs/dev/book-mode.md`; phase 1 under way 2026-10-04 on the
  owner's go): a book is a MASTER note whose front matter says `book: true`
  and lists `chapters:` as wikilinks (the KEY is required, empty or not:
  `book: true` alone may be a reading note's, and is no master — no tab, no
  item, no warning); every chapter stays an ordinary note.
  `shared/book.js` (pure, tested) reads a master (`readMaster`: title,
  numbering, the chapter links AS WRITTEN, `later` — parts and front/back
  matter, named and not built — and `problems` by name), a chapter's title
  (first `#` heading, else its front-matter `title`, else the file name),
  its words (the status bar's word rule over the BODY with front matter,
  code, maths and comments masked — the status bar still counts the whole
  text) and its `status:` (draft/revised/done). The indexer adds `book:
  {title, chapters: [{target, resolved}]}` to a MASTER's entry only — every
  other entry is unchanged (CACHE_VERSION 5) — resolved with the links, and
  `rename-links.js` rewrites a master's chapter links like any other (front
  matter is not in `links`). Renderer: `renderer/books.js` — the book a
  chapter shows (`workspaceStore.recentBook`, the master opened or built
  last, per vault in workspace.json, absent until used), the status bar's
  "Ch. 2 of Book · also in …" (a click switches, or opens the panel), and
  `book:next-chapter` / `book:previous-chapter` / `book:show-panel` (no
  default keys) — and the Book panel (`components/panels/clew-book.js`), a
  right-sidebar tab that exists only in a vault with a master: rows dragged
  by their grip or moved with Alt+↑/↓, × to remove, "Add …" for the active
  note, a status chip on Clew's own menu (a native `<select>` popup is out
  of the harness's reach), totals, a chapter that is no note in the danger
  colour. Every change is an EDIT of a note through `editor/note-edit.js`
  (moved out of app-host.js: the editor the note is open in takes it, else
  a `headless-write:` pool entry saves at once), rebuilt from the links as
  written (aliases kept) and refused when the master's front matter is
  unclean, its list holds entries the reader could not take, or the list
  changed under the panel. **Building** (`main/export-book.js`, 2026-10-04,
  engine piece 1 = jmarkdown 0372f23): the master and its chapters are ONE
  document made by the ENGINE — processFile's `chapters`, each chapter
  handed relative to the master — never assembled here; LaTeX or PDF via
  LaTeX into `build/` beside the master, named by it, LaTeX's intermediates
  there too (and the engine's figures, copied into `build/<master>-figures/`,
  which the .tex and the pages share — export.js#figureCache), and HTML as PAGES (D4; `htmlLayout: 'split'`, jmarkdown
  2ac7048): asked for `build/<master>.html`, the engine writes
  `build/<master>/` — index.html, a page per chapter, references.html. Clew
  OWNS that folder: the previous one goes to the Trash before each build
  (`vaults.trash`, never a delete; a scenario's to its own `smoke-trash/`),
  so no removed chapter's page lingers. In a TRUSTED vault Clew opens the
  index in the browser (SHELL_OPEN_PATH, main clamps it;
  `smoke-open-path:`); in a RESTRICTED one it shows the pages in Finder
  instead (FS_REVEAL; `smoke-reveal:` under the harness — vault.js#reveal
  never opens Finder in a scenario), and the notice says why: a book build
  refuses the engine-run code a single note's export refuses (the same
  `restrictedExport` folder), but the notes' own `<script>`s pass through to
  the HTML (jmarkdown note-code.js: "the host's business"), and a browser
  runs them outside Clew's CSP (`smoke/book-trust-scenario.js`). A fallback
  to one page is the engine's, with a warning. A chapter that is no note stops it by name. It
  reuses export.js's worker, working folder (the vault's trust), vault
  bibliography, callouts and `compilePdf` (exported for it; the note path
  is unchanged), with every bibliography's folder on BIBINPUTS. The engine
  names a chapter's warnings `<chapter>:<line>: …`; `shared/book.js#
  placeWarnings` maps them to vault paths, `renderer/books.js#bookBuilds`
  keeps each book's last build, and the panel's ⚠ lists them — each opens
  its chapter at its line (`openNoteAtLine`). File → Export → Book as …
  (`needs: 'book'`, `bookActive` pushed by menu-bridge only when it flips),
  `export:book-{pdf,latex,html}`, the panel's Build row; a build makes its
  book the recent one. Numbering (engine piece 2, jmarkdown 8b5a1db: per
  chapter — Theorem 2.1, (2.1), theorems too — or continuous) is ALWAYS
  passed as processFile's `numbering`, never left to the master's header:
  the engine's header key is case-sensitive (`Numbering:`; a lowercase
  `numbering: continuous` built per chapter — measured), Clew reads it in
  any case and with the engine's values (`chapter`, `by chapter` too), and
  a user's own config may set it. The engine half of phase 1 is complete
  (vendored at jmarkdown dc36e9b, which holds 5a69dcd — `<style>` prints
  nothing in LaTeX — the Obsidian links of 3d9e65d, 283cd30's
  `resolveEmbed(name, { file })` with a book's LaTeX paths rebased onto its
  .tex, ff87858's cached diagrams included relative to the .tex, and
  dc36e9b's .tex-relative paths counted between REAL folders):
  chapter keys equal
  to the book's are silent, footnotes per chapter (`ch<N>-` ids), a
  chapter's Bibliography joining the book's, one preamble, math macros,
  `Lang`, scoped `<style>`, located post-pass warnings, and the master's
  `@bibliography` / `@index` rendered AFTER the last chapter however the
  chapters are given (D11; references.html among the pages). The demo
  master ends with `@bibliography`. Demo:
  `Books/Signals/` + `Guide/Books.md`; proof: `smoke/book-panel-scenario.js`,
  `smoke/book-export-scenario.js`.
- **Books, phase 2 — numbers while writing** (book-mode.md §3, D9; owner's
  go 2026-10-09): a chapter (or the master) shows the BOOK's numbers —
  "Figure 2.3", or continuous — in every chip, equation tag, heading prefix,
  env head, completion (a label in another chapter names it), jump (opens
  that chapter at its line) and hover (previews from that chapter's text).
  `editor/live/book-numbering.js` runs numbering.js's pass — resumable since
  phase 2: the master's header settings, per-chapter counters reset at each
  numbered `#`, an inserted title for a chapter with none — over the master's
  text then every chapter, as the engine assembles them; incremental (a
  piece recounted only when its text or start state moved). `renderer/
  book-map.js` feeds it texts (an open editor's, else the file's, re-read on
  an index mtime change) and rebuilds the live editors (`liveRebuild`, which
  the block field and the inline layer now both honour) when another piece
  changes what a chapter starts from; installed into `editor/live/
  numbering-source.js#numberingFor`, which every consumer asks — a note in
  no book gets `numberDocument`, exactly (crossref-scenario identical before
  and after). `smoke/book-numbers-scenario.js`. **The gate is
  `smoke/book-parity-scenario.js`**: the master of Books/Parity refers to
  every label in its book, and each number Clew shows (`numberingFor` +
  `refDisplay`, as a chip draws it) must equal what the engine PRINTS in the
  built book — per chapter and continuous, `mismatches=[]` both. Change a
  numbering rule only with that run green. It caught `:::figure`/`:::theorem`
  … numbered by Clew and not by the engine (the generic container
  directive — only `@begin(…)` numbers). Since phase 3 (jmarkdown b5c7732) the
  gate also asks the build for the ENGINE's book map (`bookMap: true`, Clew's
  own shape) and holds Clew's label table against it: number, type and file
  must be equal; line and kind differences are notes (each side's own
  bookkeeping — the README row lists them). Nothing the writer sees reads
  the engine's map — a chapter's reading view is NOT numbered from it
  (Clew-boss, 2026-10-10: numbers stale between builds are worse than the
  honest "numbered alone" line). **Reading view still renders a
  chapter ALONE** (its own numbers, `??` for another chapter's label), so a
  quiet line above a chapter's frame says "Chapter 2 of *Book* · numbers as
  in the book: Build" (`books.js#bookReadingBanner`, an HTML build): app
  chrome drawn by clew-preview-view.js as a SIBLING before the frame (never
  in the note's document, never moving the frame), redrawn only when its
  text would change (index, D10's book switch). The master's says "Master
  of *Book*" (its references to chapters print ??). A note in no book gets
  no element. `smoke/book-banner-scenario.js`. **A chapter's
  citation pills read as the BOOK prints them** (§4): the engine builds a
  book as one document with ONE bibliography — the vault's, the master's,
  then each chapter's own files in book order — and the master's citation
  settings (a chapter's own style is warned and not applied), so a numeric
  style numbers by first citation in the book. `cite-text.js` renders the
  chapter's citations between the book's others (`book-map.js#
  citeContext`: from the index, each key once — the render body's 100 KB
  holds it) and sends the pieces as the render body's optional `book`
  (`caller-token.js#readRenderBody`, frame-bridge.md §1), which the block
  route renders under `citation-header.js#bookCitationHeader`. A changed
  context (another chapter saved, the master's settings) re-asks
  (index-changed) — keyed on each piece's header AS SAVED (`book-map.js#
  diskHeaders`, re-read when the index says the file changed), because main
  renders from disk: keyed on an editor's unsaved text, the re-ask raced the
  auto-save and kept the old style (Clew-iOS, 2026-10-10). A note in no book sends exactly what it did.
  `smoke/book-cites-scenario.js`.
- **Books, phase 3 — the whole-book print PDF** (2026-10-09, Clew-boss's
  go; parts/matter and the site section wait for the owner's Q1/Q2): the
  reading view's PDF of a BOOK, no TeX. `render-service.js#renderBook`
  builds the master with its chapters (`chapters`, `numbering` — as
  export-book.js passes them) as ONE document under the PREVIEW
  configuration, kept apart from the master's own render; protocol.js
  serves it at the master's URL with `?book=1` (where the engine's
  master-relative paths resolve); `print-pdf.js` prints it with `book: true`,
  which adds — by `insertCSS`, past a restricted vault's CSP — a page break
  before each `section.jmd-chapter`, a further numbered `#` in one, the
  references and the index. Output `build/<master> (reading view).pdf`,
  apart from the LaTeX `<master>.pdf`. File → Export → Book as PDF (reading
  view), `export:book-print`, the panel's "Print PDF". A note's print is
  unchanged (same pages, text and pixels as before).
  `smoke/book-print-scenario.js`.
- **Books, phase 3 — proof this chapter** (2026-10-10, Clew-boss's go; jmarkdown
  cf5ed60): a book's PDF is built in LaTeX's INCLUDE layout — `build/<master>.tex`
  `\include`s a `<master>-ch-N.tex` per chapter, names as the engine makes them
  (`main/book-proof.js#chapterIncludeName`, held to the vendored book-latex.js
  by a test) — whose text is the single layout's (measured: `pdftotext` 0 diff
  lines, the demo book and a 563-page one), and a run that COMPILED leaves
  `build/.<master>-full-run.json` (the chapters it typeset, when; removed
  while a run is under way). A PROOF (`exportBook` format `proof` with the
  chapter's vault path; `export:book-proof`, File → Export → Proof This
  Chapter, the Book panel's Proof row while a chapter of that book is the
  active note) typesets the one chapter with `\includeonly`, LaTeX taking every
  other chapter's numbers and pages from that run's .aux files — copied, with
  the .bbl, into a temporary folder of the proof's own, so the full run's
  build/ is never touched — into `build/<master> (proof, <chapter>).pdf`.
  Refused BY NAME, never numbered wrong: no full run yet, the chapters changed
  since it (order or list), its .aux files gone, a note that is no chapter of
  the book. The book's LaTeX EXPORT stays one .tex (Clew-boss's decision
  2026-10-10: the include layout is the PDF and the proof's internal build). 40 chapters: full PDF
  22 s, a chapter's proof 3.8 s. `smoke/book-proof-scenario.js`.
- **Obsidian's own query formats** — for opening other people's vaults,
  alongside (not replacing) Clew's `query`/`tasks`/`kanban` fences:
  `vault-model.js` (the vault as pages: `file.*`, the link graph,
  attachments as rows, cached per build), `dv-expr.js` (lexer + Pratt
  parser + evaluator — NOT eval; a method call desugars to a function
  call so ONE parser serves Dataview's `contains(a,b)` and Bases'
  `a.contains(b)`), `dv-functions.js`, `dataview.js` (```dataview DQL),
  `dataview-js.js` (```dataviewjs behind the per-vault `dataviewJs`
  flag, passed to the worker as CLEW_DATAVIEW_JS), `bases.js` (`.base`
  YAML + views; the `![[X.base#View]]` embed is dispatched from
  wikilinks.js, which is why vault-model.js must never import it).
  **What is unsupported is refused BY NAME** rather than partly run.
  `global.current_file` (set by the engine, like `global.isLatex`) is
  what makes `this` free.
- `src/preview-client/client.js` — injected into every rendered note:
  morphdom patching (guards: scripts, canvas-embed scenes, initialized
  leaflet divs, custom elements — kept, attrs synced), postMessage bridge,
  checkbox enabling, mermaid theming, the app's chords forwarded (its
  `chordOf` mirrors the registry's — Option recovery included, or no ⌥
  chord leaves a preview). Chrome a plugin or vault script adds
  to the document is discarded by every morph unless it carries
  **`data-clew-keep`** — the opt-out that lets a banner, an overlay or a
  PDF viewer survive a re-render instead of restarting. The reading view
  rebuilds a frame that LOADED but never said `ready` (once per element and
  note; `clew-preview-view.js#watchReady`) — WebKit drops postMessage both
  ways for a custom-scheme iframe moved in the DOM — and the client says
  `ready` again on a later `pageshow`; a new frame is never `ready` until it
  says so. A bare **Esc**
  nothing in the document used goes UP to the host as `{type: 'escape'}`
  (an engaged canvas card leaves on it); code inside a preview that
  consumes Esc must say so with `preventDefault` — text fields, an open
  `<dialog>` and the PDF viewer are exempt by rule.
  Siblings: `canvas-embed.js` (live read-only canvas scenes w/ pan/zoom),
  `leaflet-maps.js` (maps; asset base parameterized for site export),
  `pdf-core.js`/`pdf-embed.js`/`pdf-page.js` (the PDF viewer, below),
  `query-interact.js` (editable
  cells + kanban drag → field-edit messages; payload key is fieldSource —
  'source' would collide with the postMessage envelope), `api.js`,
  `site-client.js` (static-site runtime bundle).
- **Vault databases:** ```query/```tasks/```kanban scan the vault in the
  worker at render time; notes holding them re-render on ANY file change
  (render-service tracks hasQueries). The same `#restale` path serves
  EMBEDS: a transclusion puts the target's content in the embedder's
  HTML, so a changed note restales everything that embeds it —
  transitively, via the indexer's embeddersOf. Writes flow field-edit →
  `actions.editNoteField` (frontmatter via shared/frontmatter — respects
  the clean flag). Both preview-view and canvas-view route
  field-edit/task-toggle. **Fields are frontmatter only**: Dataview's
  inline `Key:: value` is NOT read, because `Term:: definition` is the
  dialect's description list and the engine claims such a line as a term
  (a bracketed `[key:: value]` mid-sentence ate the sentence) — owner's
  decision 2026-09-17, description lists win. Do not reintroduce inline
  fields.
- **What a vault asks Clew to leave alone** (`src/main/vault-excludes.js`,
  owner's decision 2026-09-25 — "we can't anticipate all the use-cases"):
  two lists in `vault-settings.json`, vault-relative globs (`*/libs`,
  `**/node_modules`, `Archive/2019`; `*` inside a segment, `**` across any
  number INCLUDING none). `unindexed` stays LISTED and openable but is not
  indexed and not watched; `hidden` is not there at all — no tree, no
  index, no watch, no site export, no rename rewrite. Hidden implies
  unindexed, so a walk that only cares about that asks one question.
  `unindexed` is only reasonable because the explorer is windowed: 20,000
  files can be listed for nothing. EVERY vault walk consults this — tree
  and watcher (vault.js), indexer, rename-links, the `.bib` scan in ipc.js,
  export-site — and the built-ins (`.clew`, `.git`, `.obsidian`,
  `node_modules`, `.trash`, dotfiles) live here too, where they used to be
  copied into three files that could drift. Changing either list reloads
  the vault in place (`vaults.reloadExcludes()` + a fresh index).
- **`clew://` links and the `clew` command** (`docs/dev/deep-links.md`,
  2026-10-03): `clew://open?vault=…&note=…[&line=N][#heading]` and
  `clew://new?…&daily=1|&note=…`; `clew open|new|export`. Parsed by the pure
  `main/deep-links.js`, done by `main/deep-link-host.js` (`open-url`, the
  command line, `second-instance`, and a 0600 socket in the profile folder
  for the command, `src/cli/clew.mjs` → `dist/cli` → `Resources/cli`). A link
  OPENS and NAVIGATES only — `new` creates an empty note and says so; other
  actions are refused by name; an unknown vault is asked about first; trust
  never changes. One process per profile: `requestSingleInstanceLock()` in
  main.js (keyed by userData, so smoke runs never collide). The window takes
  what to show (`pendingLinks`, DEEP_LINK_TAKE) at the end of `showVault`,
  into a tab of its own. Help → Install the clew Command writes a shim that
  runs Clew's binary as Node (`ELECTRON_RUN_AS_NODE`) — never with sudo.
  Dev on macOS is NOT registered for `clew://` (it would register bare
  Electron): give the link on the command line.
- **The update check** (`docs/dev/auto-update.md` v1, 2026-10-03): notify
  only. `main/updater.js` fetches `https://clew-app.com/downloads/
  latest.json` 30 s after launch and daily (packaged builds only, setting
  `updateCheck`), `main/update-check.js` decides (pure: semver, the feed's
  URLs kept to its own origin, this machine's file), `renderer/
  update-notice.js` says so; Help → Check for Updates…; `skippedUpdate`.
  NEVER from a dev build or under CLEW_SMOKE except against a LOOPBACK
  `CLEW_UPDATE_FEED` (`smoke/update-check-scenario.js`). The feed is written
  at release by `scripts/write-latest-json.mjs`; its schema is §3. Under
  CLEW_SMOKE, `SHELL_OPEN_EXTERNAL` logs `smoke-open-external:` instead of
  opening a browser.
- **Plugins** (`src/main/plugins.js`, `src/renderer/plugins.js`):
  engine/preview/app surfaces, discovered in TWO roots — the vault's
  `.clew/plugins/<id>/` and the GLOBAL `<userData>/plugins/<id>/`
  (`paths.globalPlugins`, installed by the user, never by a vault). A
  vault plugin SHADOWS a global one of the same id. Installing is
  global; **enabling stays per-vault** (`vault-settings.json` plugins
  array) — the trust boundary does not move. Every plugin carries
  `scope` + `dir` (its own folder), and surfaces resolve against `dir`,
  never against the vault root. plugins.js must stay importable WITHOUT
  electron (its unit tests run under plain node), so the global dir is
  passed in by callers rather than read from paths.js. App surfaces load
  via the `__clew_plugin_app__` protocol namespace (CSP has no
  unsafe-eval); a global plugin's preview surface and its siblings are
  served from `__clew_plugin_file__/<sid>/<id>/<path>`, gated on being
  enabled and clamped inside the plugin folder. A surface loads a
  sibling with `new URL('x.js', document.currentScript.src)` (a bare
  relative fetch resolves against the NOTE's URL, in both scopes).
  Everything registered unwinds on vault change. Vault scripts:
  `.clew/scripts/*.js` inject into every preview, no manifest.
- **Site export** (`src/main/export-site.js`, File → Export → Vault as
  Website): one-shot workers with CLEW_SITE_EXPORT=1, marker-URL
  relativization per page depth, assets/ copy, queries baked static.
  **What goes out is `main/site-files.js#siteFiles`** (electron-free,
  tested): what the explorer shows, minus Clew's machinery (`.clew/`, the
  built-in ignores, dotfiles) and minus PRIVATE STATE — `clewdata.json` at
  the root (the Note API's shared state, every app's `app.kv`) and the
  `data/` of every folder holding `clew-app.json` (`app.files`); an app's
  code still goes out with its folder (Clew-docs' finding 2026-10-03: the
  site carried both, `smoke/site-privacy-scenario.js`). A website has no
  bridge, so an `@app` becomes `staticAppEmbeds`' sentence ("Apps/X — an
  app that runs inside Clew, not on a website"), the box shrunk to it by
  preview.css. Grants, trust and the web-PDF cache live in userData, out of
  any walk's reach.
- `src/renderer/` — `state/` (Emitter stores: vault/workspace/settings/ui/
  bookmarks; the workspace state also carries `expandedFolders`, the file
  explorer's OPEN folders — per vault, absence meaning closed, so a vault
  opens on its top level (the owner's ask, 2026-11-17; until then it was
  `collapsedFolders`, absence meaning open, and that list is dropped on
  load — it says nothing about a folder opened on purpose); a folder a
  path is revealed in — a closed folder's "New note" — is opened
  (`#revealRow`); the explorer
  itself is WINDOWED, `lib/tree-window.js` + `clew-file-explorer.js`: the
  tree is drawn FLAT, depth being padding rather than nesting, so a uniform
  row height gives an index for any scroll position and only the rows on
  screen exist — 45 elements instead of 20,503 in the vault that earned it.
  A live inline rename holds the repaint (`#renaming`), and anything that
  names a row not currently drawn goes through `#revealRow`. A row carries
  its depth as `--tree-depth`: panels.css indents a level 16px, with a
  chevron's slot on EVERY row (a file's empty) so a folder's contents stand a
  level in from its name — until 2026-11-12 a file in a folder started 2px
  right of the folder's name, which hid where a folder ended (the owner's
  report) — and draws a 1px guide under each ancestor's chevron, which
  consecutive rows join into one line down a folder's contents. Before each
  name an ICON (the owner's ask, the same day): Material Icon Theme's (MIT),
  the set the owner's jmacs uses — `lib/file-icons.js` (pure: the whole
  name, then the longest extension, then the plain file; a `_light` variant
  on a light page, repainted on a theme change), its table
  `lib/file-icons-data.js` (its keys lowercased, as the lookup lowercases
  a name: the theme's own mixed-case ones — `CLAUDE.md`, `CNAME`,
  `Caddyfile` — never matched in cd39a81, Clew-boss's catch) and the SVGs
  `vendor/material-icons/`, both
  written by `scripts/vendor-file-icons.js` from jmacs's copy, each SVG
  byte for byte the theme's 5.35.0 (checked against npm's tarball,
  2026-12-02) — files' icons, the generic folder pair, and a FOLDER's icon
  by its name as jmacs draws it (the owner's "Folder icons by name",
  2026-12-01: `src`, `test`, `images`, `docs`, `Attachments`, … — the
  table's `folderNames`, its whole name lowercased; open is the icon's name
  and `-open`, a rule the script refuses a theme that breaks; until then the
  plain folder for every one); Clew's kinds
  the theme lacks (`.jmd`, `.canvas`, `.base`, `.excalidraw.md`, an `.ogg`
  that Clew plays as audio) are entries the script adds — and copied by
  build.js to `dist/renderer/file-icons/` (Clew-iOS's sync copies the folder
  whole). An icon that fails to load leaves
  its slot empty, never a broken image (a host that has not copied them).
  `smoke/explorer-icons-scenario.js`, `smoke/folder-icons-scenario.js`),
  `workspace/tree.js` (pure layout model: n-ary splits,
  kind-aware tabs — 'note' | 'file' | 'canvas' | 'graph' | 'settings' |
  'empty' — and per-tab history), `editor/` (`pool.js` owns every
  EditorView; `jmd/` is the dialect overlay ported from jmacs; `complete/`
  has wikilink/tag/citation sources; `attachments.js` paste/drop),
  `commands/` (`registry.js` chord dispatch + `builtin.js` every command),
  `canvas/` (`canvas-model.js` pure doc+geometry, `rough.js` seeded sketchy
  paths, `node-content.js`, `canvas-menu.js`), `preview/scroll-sync.js`,
  `components/` (light-DOM web components), `styles/` (all colors are custom
  properties in `styles/themes/{dark,light}.css` on `body[data-theme]`).

### Canvas (.canvas tabs)

- Format is JSON Canvas 1.0 (Obsidian-compatible: `nodes` + `edges` at top
  level); Clew's ink strokes and shapes live under a top-level `clew` key
  other apps ignore. Never move Clew data into spec fields or invent node
  types — Obsidian must keep opening these files.
- `clew-canvas-view.js` renders by targeted sync, reconciling node elements
  by id so iframes/webviews never reload on unrelated changes. Content is
  inert (pointer-events: none) until a node is "engaged" (double-click);
  all affordances (handles, anchors, marquee) are drawn into an overlay SVG
  and hit-tested in world space — never DOM event targets. Connection
  anchor dots sit OUTSIDE the border (`anchorHandlePoint`) because the
  midpoint resize handles own the border itself.
- Note embeds are live previews: same clew-preview:// iframes, same
  postMessage protocol as reading mode (subscribe/EV_RENDER_DONE/morph).
- Web nodes use `<webview>` (webviewTag is on for this): guests get popups
  denied and navigation pinned to http(s) in main.js — keep it that way.
- Canvas file IO reuses NOTE_READ/NOTE_WRITE (they are extension-agnostic);
  renames propagate into canvas `file` refs via rename-links.js.

### Office documents (ZetaOffice — LibreOffice-in-wasm)

- Six formats (`.docx/.xlsx/.pptx/.odt/.ods/.odp`) EDIT in tabs and
  embeds: allotropia's LOWA build + zetajs, in clew-preview iframes
  (`preview-client/zeta-page.{html,js}` host ↔ `zeta-thread.js` in the
  LOWA worker). Needs the SAB switch in main.js (rationale there).
  Saving is EXPLICIT — LibreOffice's own toolbar Save (⌘S/Ctrl+S do NOT
  reach the wasm accelerators; synthetic input proved ctrlKey arrives
  and is ignored) → office-save bridge (pdf-save.js) → `OFFICE_WRITE` →
  `vault.writeOffice` (existing office file in-vault only). The system
  clipboard is NOT bridged in this LOWA build, either direction.
- **The engine is downloaded, never shipped** (`main/zeta-assets.js`):
  SHA256 pins in `shared/zeta-manifest.json` — the CDN has no versioned
  URLs, so a hash mismatch REFUSES, not "probably works". The two big
  files stay brotli on disk (~52 MB); `protocol.handle` does NOT decode
  a Content-Encoding header (measured), so protocol.js decompresses
  `<name>.br` twins through a zlib stream. Dev serves the repo's
  gitignored `zeta-assets/` (its PROVENANCE.md is the pin);
  `CLEW_ZETA_DIR` overrides the dir AND marks it writable — the repo
  copy never is. Settings → Office documents = download/remove; the
  first-open tab panel offers the same.
- **The office dock** (`renderer/office-dock.js`) owns the window's ONE
  office iframe in a fixed OVERLAY tracked to the office tab's host
  rect: reparenting an iframe reloads it, and the tab body is
  replaceChildren'd on every switch — an in-body frame would discard a
  booted LibreOffice per glance at a note. Office tabs never navigate
  and are never navigated over (tree.js#openPath, like canvas tabs);
  splits MOVE them; cross-pane opens reuse the tab. One instance per
  APP via the main-process slot (`main/office-slot.js`), released
  implicitly on webContents death/reload; blocked tabs re-render on
  slot broadcasts and wake themselves. Dirty state drives the tab dot,
  a close guard (workspace-store `registerCloseGuard`) and a main-side
  window-close handshake (`EV_CLOSE_REQUESTED`/`WINDOW_CLOSE_RESOLVED`,
  with `'pending'` stopping the fail-open timer) — native
  Save/Discard/Cancel on every close path. External changes reuse
  editorPool's model with the echo window stamped at the save REQUEST:
  chokidar outruns the save-result round-trip, and stamping at the
  result reboots LibreOffice out from under its own save.
- **Embeds** (owner's decision 2026-09-01): `![[x.docx]]` renders a
  static thumbnail; `![[x.docx|live]]` a full editor that BYPASSES the
  one-instance slot (the alias is the consent; ~1.2 GB first instance,
  ~0.5 GB each thereafter in the shared preview process — measured).
  Thumbnails: an offscreen BrowserWindow boots the chromeless page
  (`&thumb=1`; the thread hides LayoutManager chrome, sidebar, ruler)
  and one capturePage lands in `.clew/cache/office-thumbs/<rel>.png` —
  mtime-cached, strictly serialized, MIRRORED path so read-only
  surfaces (canvas embed scenes) construct URLs without asking
  (`main/office-thumbs.js`; preview hydration over a window.top bridge).
  Live embeds are HOISTED out of morphed flow into an absolutely
  positioned `data-clew-keep` holder on the preview body
  (`preview-client/office-embed.js`): any DOM move reloads an iframe,
  and a parser-created iframe detached before first-load-commit never
  renavigates — the holder's iframe is built FRESH with src set after
  insertion, and client.js strips src from incoming live iframes at
  morph so re-renders never boot throwaways. Canvas nodes pick
  thumbnail/live via `nodeStyles[id].office` (the node menu's Office
  row; stored under the clew key). A live embed DIES WITH ITS VIEW (tab
  switch, mode toggle) — guarded on close only; the manual says so.
- **Icons**: the bundle ships ONLY Colibre, at LibreOffice's default
  size, and that is what Clew shows (owner's decision 2026-09-17: the
  Sifr theme spliced into soffice.data and the 16px toolbar icons —
  commits fc4b522 and 3bc44bf — were reverted). Facts that survive, for
  whoever revisits it: the wasm build has no runtime theme switch
  (SymbolStyle is read once at startup; commits before load and after
  ui_ready are both no-ops; overwriting the packed zip in the Emscripten
  FS mid-boot dies with a wasm exception — all measured), so a theme
  can only be served spliced into the bytes; icon SIZE is consulted per
  toolbar build, so a plain config commit pre-load works — but the keys
  are UNO shorts and need `zetajs.Any(zetajs.type.short, …)`.
- **No engine / instance busy**: the file view offers the download and
  the desktop-LibreOffice rung (`main/office-convert.js`): headless
  PDF conversion into `.clew/cache/office-pdf/` (private
  UserInstallation so a running desktop LO can't wedge it) shown in the
  EmbedPDF viewer, plus Open in LibreOffice / default app.
- **Main-process teardown gotchas earned here** (they generalize):
  `webContents.send` into a window mid-teardown THROWS, and a throw
  inside a `'destroyed'` hook wedges main behind an error dialog —
  guard every broadcast (office-slot.js#broadcast is the exemplar). And
  `win.close()` from inside that window's own `ipcMain.handle` callback
  deadlocks Electron — defer with setImmediate (main.js close flow).

### The shell panel

- `⌃\`` (View → Shell Panel) opens a terminal under the workspace:
  `renderer/components/workspace/clew-shell-panel.js` (xterm.js + the fit
  addon) over `main/shell-core.js`. One shell per WINDOW, keyed by session
  id, started at the vault root, kept alive while the panel is hidden —
  closing the panel is not closing the shell, because the reason to have
  one is a build that runs while you go back to writing — and reaped by
  `session.js#dispose`. Owner's decisions 2026-09-25: one per window at
  the vault root, and NO restrictions on what it runs; it is their shell.
- **A pty with no native addon**, the mechanism lifted from the owner's
  jmacs/Godot editor (`apps/desktop/src/shell.js`) at their request:
  the child is `python3 -c <script>`, and the script calls stdlib
  `pty.fork()`, execs `$SHELL -i` in the slave and proxies a select loop.
  On macOS that shell is a LOGIN shell (argv[0] `-zsh`, as Terminal and
  iTerm start theirs): an app opened from the Dock inherits launchd's bare
  PATH, and path_helper and `brew shellenv` run only in a login shell — the
  owner's `ls` → `gls: command not found`, 2026-09-29.
  node-pty would be a compiled module rebuilt for every Electron version
  on every platform Clew ships to; this is stdlib everywhere but Windows,
  which falls back to plain pipes (commands run, no prompt, no colour, and
  the panel says so). Two load-bearing details, both learned upstream and
  both silent when they regress: the script resets SIGTERM to `SIG_DFL`
  BEFORE the fork (a child spawned by Electron can inherit an ignored
  disposition across exec, which makes `kill()` a no-op and leaks the pty),
  and resizing rides a SIDECHANNEL on fd 3 — lines of `<cols>:<rows>` →
  `TIOCSWINSZ` → SIGWINCH — never down the pty, where it would be typed
  input.
- The grid must be MONOSPACE (`--clew-mono-font`, not `--clew-editor-font`,
  which is Avenir Next): xterm sizes one cell from the font and puts every
  character in its own cell, so a proportional face leaves a gap around
  each letter — the owner's report the day it was built. xterm's own
  stylesheet is copied out of node_modules by scripts/build.js to
  `dist/renderer/vendor/xterm.css` and `<link>`ed from index.html; CSS
  here is never compiled. The family list is `lib/shell-font.js#
  gridFontFamily`: the `shellFont` setting first (blank by default), then
  the mono token, then Nerd/Powerline faces for prompt symbols (U+E0A0 &
  the private-use area no system font has — per-glyph fallback, so the
  cell is still measured from the monospace face), then `monospace`.
- **Widths are Unicode 11** (`@xterm/addon-unicode11`, which needs
  `allowProposedApi: true` for `term.unicode.activeVersion`): zsh counts an
  emoji like ⌚ as two columns and xterm's default Unicode 6 tables as one,
  so a right prompt holding one put zsh's cursor a column ahead of the
  grid's and the typed text landed on the space after `$` — "$echo", the
  owner's report 2026-09-30 (`smoke/shell-prompt-scenario.js`).
- The panel's open state and height live in the WORKSPACE (per vault, in
  `.clew/workspace.json`), so a scenario over a reused fixture must set a
  known state before driving the chord — the second run otherwise opens
  with the panel already showing and the chord closes it.

### Live edit (`src/renderer/editor/live/`, `editor/toolbar/`)

Obsidian's Live Preview: markup concealed and the result drawn in place
except where the selection touches a construct. The durable design is
`docs/dev/live-edit.md`; the rules that bite:

- **One EditorView.** A tab's `view.mode` is `source | live | reading`,
  `view.editMode` the editing mode ⌘E returns to. Live is `liveEdit(config)`
  swapped into the pooled state's `liveCompartment` by
  `editorPool.setMode` — no second editor, no second state; the tab group
  treats source and live as ONE view (no remount). The markdown grammar
  sits in `markdownCompartment` (`jmd/markdown-config.js#noteMarkdown`,
  also what the grammar tests parse with), reconfigured on a
  `normalSyntax` flip via `state/vault-settings-store.js`.
- **One model.** `live/model.js#liveModel(state, config)` merges the lezer
  tree (incl. `jmd/subsup-parser.js` — `_x`/`^x`/`^id` as the engine reads
  them) with the scanner's `constructs` (`jmd/scan-cache.js`, one memoised
  scan shared with the overlay and folding) into records carrying their
  delimiters (`hidden`) and REVEAL EXTENTS; `live/reveal.js` is then a pure
  range test. `reveal-field.js` holds model + revealed set, replaced only
  when either changes — providers compare by identity.
- **Two providers, by CodeMirror's rule.** Anything that changes vertical
  structure (block widgets, replacements across lines) comes from the
  StateField `block-field.js`; inline marks/widgets and LINE decorations
  from the ViewPlugin `inline-layer.js` over visibleRanges, which must
  never replace across a line break. **A construct either provider cannot
  draw stays SOURCE** (`live/guarded.js`: what it pushed is taken back, one
  `console.warn` per kind and message) — a throw that escapes the block
  field's `build()` is its create failing, and the whole note then loses
  live edit while its tab still says live (from 8619a67 to 2026-10-15 every
  note holding a table did); one out of the inline layer's crashes the
  plugin, and every mark, chip and line class goes (`smoke/live-whole-note-
  scenario.js`: a wikilink made to throw, `le=4 intense=0 callout=0`
  unguarded). Both ask for the note's numbering lazily, by the constructs
  that show a number. Line
  classes (heading size, list indent, callout tint) apply in BOTH states —
  entering a line never
  changes its height (CodeMirror's `cm-widgetBuffer` images lifted a
  heading 1px until live-edit.css tamed them). A list item's text past its
  first line — a hard break, a lazy line, a second paragraph — is a line of
  its own (`model.js#listText` → `le-li-cont`, 2026-10-05): the item's hang,
  prose colour, its indentation concealed in both states. Until then it was
  drawn in source mode's list colour, at the margin. A quote in an item is
  placed the same way. An item's FIRST line is indented by its whitespace,
  DRAWN; these lines by CSS counting the same columns (`--le-indent`, the
  marker's column) — so a column is `--le-col`, a space in the note's own
  font, measured by `live/columns.js` on a hidden run of spaces in the
  scroller (as an em; again when a ResizeObserver hears its width change —
  CodeMirror's geometryChanged missed a new face that rewrapped no line) —
  never a fixed em: 0.3em was Avenir Next's 0.25em by a fifth, and a quote in
  a nested item stood 2px right of its text (Clew-iOS, 2026-10-20). A
  TAB-indented item's indentation is a box of its own (`le-indent-tabs`,
  inline-block, `columns.js#tabbedIndent`, both states): CSS counts a tab's
  stops from its box's edge, and a line's is moved by the hang, so `\t* item`
  stood 6px in, not four columns (Obsidian indents lists with tabs by
  default). The tab stays a character — a click lands on its nearer side,
  ←/→ cross it — which a widget in its place did not do (every click on one
  landed after it; measured). Spaces alone are drawn as before.
  `smoke/live-list-tabs-scenario.js`. A NUMBERED item's lines hang by its
  number's box (`--le-mark`, `columns.js#numberWidth`: its digits, `.` or
  `)` and spaces, each measured on the same probe as `--le-d0`…`--le-d9`,
  `--le-dot`, `--le-paren`, never under a bullet's 1.4em), carried to its
  quotes and later lines (`model.js#numberMarkOf`): a fixed 1.4em held only
  while the number fitted it — Menlo's `1. ` is 1.8em, and a quote in the
  item stood 6px left of its text, item 10's in Avenir Next 5px (Clew-iOS,
  2026-10-20). The item's own line does not move. The probe's runs are
  BLOCKS (`width: max-content`): a ResizeObserver hears no inline box.
- **A block's source is reached through its "Edit source" icon**
  (live-edit.md §7.7, the owner's design 2026-10-03): one `</>` over every
  rendered block's upper-right corner (outside it for PDF, note embeds,
  Excalidraw, apps, HTML — `frames.js#revealIconOutside`), shown on hover;
  a click on the graphic is the graphic's, and the placeholder ignores every
  event (the thin bar that revealed on a click is gone). Hover crosses a
  process boundary: the block's frame posts `pointer` (client.js), the page
  hides on its own pointer moves — the page sees nothing over an OOPIF.
- **Tier C frames are hoisted.** Engine-only blocks render through
  `POST/GET __clew_block__` (protocol.js; a FULL engine document through
  `wrapPreviewDocument`, the same injection notes get) into iframes that
  live in ONE layer inside the scroller (`frame-layer.js`), positioned over
  placeholders the block field reserves — never inside widgets (CodeMirror
  recycles widget DOM; a moved iframe reloads). Created for drawn
  placeholders only, capped at `liveFrameCap`, pinned kinds kept within
  three screens (height-map distance); sizes come back as `size` messages
  (the client in `data-clew-block` mode reports the BODY's height —
  documentElement.scrollHeight never shrinks below the frame). The frame
  element's `color-scheme` must match its document's or Chromium paints an
  opaque slab. Messages go through `live/frame-host.js`, the switch
  clew-preview-view shares. A fragment's note travels in a `<key>.source`
  sidecar read by `engine/vault-model.js#currentFilePath` (no engine
  change); every fragment key carries the render-service configuration
  generation, and the layer re-renders all frames on the vault/app settings
  that reconfigure the engine. A block renders under its NOTE's citation
  keys (`Bibliography`, `Resolve citations`, … — `shared/citation-keys.js`,
  carried by `main/citation-header.js`, the bibliography path made
  absolute): a `\cite` in an embed stayed raw in live edit until
  2026-09-29. The layer ignores the note's own saves except when those keys
  change, which re-renders every frame — or its FRONT MATTER changes, which
  re-renders the blocks that read the vault (`fragment-deps.js`'s dependent
  ones): a dataviewjs `dv.current()`, a query's `this`, read this note's
  fields from disk (the demo dashboard's chart, 2026-10-10).
- **The toolbar** is `toolbar-spec.js` (items are COMMAND ids),
  `toolbar-state.js` / `toolbar-layout.js` (pure, tested), the
  `<clew-editor-toolbar>` element, `popover.js`/`popovers.js` (Insert and
  Block reuse `shared/format-spec.js`), and `<clew-selection-bubble>`.
  `editor/toggle-wrap.js` unwraps from a bare cursor inside a construct.
  Plugin API 2: `clew.toolbar.addButton`. A touch-first HOST — `lib/host.js`,
  `window.clew.host.touchFirst`, which Clew-iOS's shim sets and the desktop
  preload never does — gets the Lists group's Next list item button
  (⌘Enter's `editor:new-list-item`, the owner's ask 2026-10-20: the iPad's
  on-screen keyboard has no ⌘); an item's `when` reads `s.touchFirst`, so
  shared code offers a touch affordance with no build-time patch. Too narrow for one row, the bar
  WRAPS onto two (`layoutRows`, natural order); `…` only past two rows. The row count comes from the always-there
  groups — a context group (the table tools) never changes the bar's
  height — and a row change moves the editor's scroll by the same delta
  (`toolbar-resize`), so text never jumps; heights are `--toolbar-row`
  (a port sets that, never a fixed height). **The mode switch is in each
  pane's TAB STRIP** (`clew-tab-bar.js`, owner's choice 2026-10-01 — a row
  for three buttons was not worth it): pinned left of "+", acting on that
  pane's active tab, hidden in place for a tab with no modes; there is no
  bar above a note but the formatting toolbar where `editorToolbar` shows
  it, and its coming or going moves the scroll by its height (except at the
  very top). `.editor-host .cm-editor` needs `min-height: 0` — without it
  the editor stayed the host's height under the bar and a scroll into view
  scrolled the host, bar and all.
- **Callouts are one box drawn across lines** (2026-10-01, the owner's
  report): each line of a callout is a `.cm-line` with `le-callout`; the
  live model marks every quote line `calloutFirst`/`calloutLast` (on the
  line's own record, so a line in view knows without its head in view), and
  live-edit.css gives the first the top padding and corners, the last the
  bottom, a bare `>` the paragraph gap, a list its 2.5em indent from the
  callout's text — all after preview.css's `.callout` (12px 16px, radius 5,
  the chevron at the right), measured equal by `callout-geometry-scenario.js`.
  Line classes, so revealing the source never moves a line. A list inside
  any quote counts its indent from the end of the `>`s. The box ends at the
  callout's last line carrying its `>`s, as the engine's callout tokenizer
  ends it: a line without one is a paragraph after the box, not lezer's lazy
  continuation (until 2026-11-28 live edit drew it inside the box).
- **An environment's frame is a rule per LEVEL** (`live/env-rules.js`, the
  owner's ask 2026-11-26): every line inside `@begin`/`:::` environments
  draws one `--clew-accent` rule for each, outermost first, 22px apart, as
  background layers in ONE inline style per line (CodeMirror joins line
  styles; a line has one border, and a nested frame used to share its
  outer's), a level's opener starting its rule with a ┌ and its closer
  ending it in a └ foot (the ┌ the owner's ask the same day), its concealed
  `@end` a 6px pad. A block widget inside is wrapped (`widgets/framed-
  block.js`, which hands every call to the inner widget) — so a block's DOM
  may sit one box deeper than `.cm-content`'s child; find it by class, never
  as a direct child. A list item ends at an environment's edge
  (`model.js#frameEdges`): lezer, knowing none, read `@end(x)` and what
  followed as the item's lazy text. A BODY is drawn without the indentation
  the engine strips from it (`env-rules.js#bodyIndents`, mirroring
  begin-end-core.js#dedent — the common leading whitespace of its non-blank
  lines; in a nested body its own, which is what both dedents strip; the
  owner's ask 2026-11-26, ⌥⌘E's indented body standing a step right of its
  head): hidden by the inline layer in both states, last, and never where a
  construct hid or replaced the line's start itself (a list's later line, a
  quote in an item, a concealed head or foot) or inside a drawn block; a
  list's `--le-indent` counts from after it. `smoke/live-env-dedent-
  scenario.js`. Spaces and tabs around an environment's name inside its
  parentheses are nothing, as in the engine (begin-end-core.js trims them):
  `@begin( theorem )` is `@begin(theorem)` — frame, head, number (the
  owner's ask 2026-11-27; until then the scanner's opener rule,
  `jmd/jmarkdown-scan.js`, took no spaces and drew such an opener as text).
  `smoke/live-env-spaces-scenario.js`.
  `@begin`/`@end` PAIR as the engine pairs them (`jmarkdown-scan.js#
  closerOf`, begin-end-core.js's tokenizer; the owner's rule 2026-11-27: "the
  nesting of begin/end statements should correspond to a sequence of
  well-formed nested parentheses"): an opener's closer is the first
  `@end(name)` of its OWN name alone on its line, each same-name opener on
  the way needing its own, inside the environment around it — so `@end(b)`
  never closes `@begin(a)`, and an opener or closer that pairs with nothing
  is drawn as written, as reading view prints it. Until then any `@end`
  closed whatever was open, and an opener nothing closed was framed to the
  end of the note. A TeX or diagram body (`align`, `TiKZ`, …) closes at its
  own name too (it closed at the first `@end(…)` of any). A line inside
  fenced code is code, not an opener or a closer — the scanner masks code
  first, and the engine passes over it the same way since jmarkdown fd9df17
  (the owner's ask, 2026-11-27: until then an `@end(name)` shown in a code
  block closed its environment there and broke the fence).
  The rule is ONE module, `shared/env-pairing.js` (the line pattern,
  `closerOf`, and `pairer` for a reader walking the lines), which the
  scanner, live edit's numbering (`live/numbering.js`) and the note index's
  labels (`shared/note-metadata.js`) all use (the owner's yes, 2026-11-27):
  an opener that pairs with nothing is neither counted nor labelled — the
  engine prints it as text — where until then a stray `@begin(theorem)` put
  every later number one higher in live edit than in reading view, and
  completion offered its label (CACHE_VERSION 6, so cached indexes rebuild).
  Which lines are fenced CODE is one rule too, `shared/code-fences.js`
  (`fencedLines`, `maskFences`; CommonMark's rule as marked reads it, at
  any indentation: three or more tildes, or three or more backticks with no
  backtick after them on the line, open; a line holding the opener's exact
  run, then any further backticks or tildes, then spaces only (a CRLF's \r
  allowed) closes — marked's `\1[~`]* *`; an unclosed fence runs to the
  end — so a paragraph starting with an inline code span of four backticks
  opens nothing, the demo's `Features/Queries.md`, and "```js" in a fence
  closes nothing. The scanner's `maskMarkdownCode` uses it, and the engine's
  @begin/@end pairing reads fences the same way since jmarkdown 85eefad):
  numbering's mask and the index's
  `maskSource`/fenced lines used it from 2026-11-27 (Clew-boss's catch), where
  until then they knew only a column-0 fence of exactly three characters, so
  theorem syntax shown in an indented or a ```` fence was counted. Through
  `maskSource` it is also what search's unlinked mentions and a book
  chapter's title and words treat as code (CACHE_VERSION 7).
  `tests/env-pairing.test.js` (the real engine: environments and their
  numbers), `smoke/live-env-nesting-scenario.js`.
- **Tables are edited in place** (live edit §5.5a): the active cell is note
  state (`live/active-cell.js`, pinned concealed by the reveal rule), and a
  nested cell editor (`live/table-cell-editor.js`) mounted in its `<td>`
  forwards every keystroke to the note — one document, one undo history; the
  widget's `updateDOM` never touches that cell, and leaving reflows once. The
  note editor's theme rules reach nested editors (descendant selectors) —
  override them for anything mounted inside it.
- **The `//` menu** (`editor/complete/slash-spec.js` pure +
  `slash-commands.js`, a completion source in the note AND cell editors,
  so source mode too): Obsidian's slash commands, triggered by `//` at a
  line start or after whitespace because `/` is the dialect's italic
  (`//` never is — the engine's italic needs a non-slash between). It
  offers the Format menu (`shared/format-spec.js`) and nothing else, so
  menu, palette and this cannot drift; accepting deletes what was typed
  and runs the command. `CELL_SAFE_COMMANDS` lives in format-spec.js.
- **Link hover previews** (live edit §5.11; source, live AND reading
  mode): `editor/link-at.js` is the ONE reader of links (pure; ⌘-click in
  source mode uses it too) and decides what a link previews;
  `<clew-link-preview>` (`editor/link-preview.js`) is the window's one
  popover and owns all timing; `editor/link-hover.js` reports the link
  under the pointer from the editor, `preview-client/client.js` from
  reading mode (`link-hover`/`link-unhover`). A note previews as
  `![[path#heading|bare]]` through the block endpoint, in ONE iframe kept
  across hovers and blanked 30 s after closing. What is followed from it —
  its **Open**, its "No note called …" card, a link clicked inside it —
  opens where the setting `linkPreviewOpens` says (the owner's choices
  2026-11-28; Open had replaced the tab being read): `new-tab` (the
  default) a note or a file in a tab of its own — its tab, where this pane
  has one — ⌘-click this tab; `this-tab` the other way round; a PDF as a
  PDF link goes either way (`link-at.js#openInNewTab`;
  `smoke/link-preview-open-scenario.js`). A press in its
  frame takes focus there, and the window's blur that makes is not a reason
  to close (it was: the popover hid under the press and no link in it could
  be clicked, until 2026-11-28); Esc there closes it, focus going back to
  what had it. The plugin has no
  `update` — keep it that way; a keystroke must not pay for hovering.
- **The live preview pane** (§5.12; source mode AND live edit): while the
  cursor is in a formula or a diagram block, `<clew-preview-pane>` shows
  the current source rendered — maths via `typesetTex` (the widget's own
  cached call), diagrams via the block endpoint morphed into ONE iframe.
  Targets are `editor/preview-target.js` (pure); the plugin
  (`preview-pane-plugin.js`) runs only on selection/doc/focus changes. The
  pane and the link preview share `components/chrome/floating-pane.js` —
  extend that base, never copy it. `live/keys.js` makes ArrowUp/Down stop
  at a block widget's edge (CodeMirror's vertical motion jumps over it).
  The pane NEVER covers the block being edited (a critical bug until
  2026-10-03: with no room below it went over the fence, and a TikZ error's
  log hid the typo and took the click meant for it): below the block, else
  beside the text column, else below and shrunk, else hidden; and it takes
  NO pointer events — a click or a wheel over it reaches the note. A failed
  figure shows its first error and folds the log ("Show log",
  `preview-client/figures.js#compactError`); the pane maps the error to the
  fence line by TeX's `l.N` context TEXT (`shared/figure-errors.js` — the
  line number names the WRAPPED document) and marks it
  (`editor/figure-error-mark.js`, a line decoration).
- **Cross-references** (§5.13): `editor/live/numbering.js` MIRRORS the
  engine's post-processor numbering over the note's text (per note, keyed
  by line; `typedRefText` imported from the vendored crossref.js); chips,
  env heads, equation tags, heading prefixes, completion, jump and hover all
  read it. Parity with the engine is ASSERTED by crossref-scenario.js
  (`numbers-match=true`), never assumed — change a rule only with the
  engine's source open. Plugins declare `fences`/`numbered` in their
  engine surface for the editor to see.
- **Citations as objects** (§5.14): the index holds `citations` (pandoc
  forms flagged — `citedBy` honours pandocCitations); the Refs panel's
  Library lists every .bib entry with who cites it and Insert/Copy/PDF/DOI;
  a cite chip opens it; hovering previews `\fullcite` (engine-formatted when
  the vault names a bibliography). BIB_ENTRIES entries carry `bib` (their
  .bib) and `pdf` (the resolved `file` field) — `file` is BibTeX's own.
  **A pill reads the ENGINE's text for the citation as written**
  (`live/cite-text.js`, the owner's report 2026-10-01: `\cite{Akerlof/
  Kranton:2000}` read "Kranton 2000"): ONE block render per note of every
  citation in order (a numeric style numbers by first citation), each a
  paragraph behind a plain-word marker — `⟦n⟧` is Mathematica to the
  dialect, refused or, trusted, RUN — read back from the element carrying
  `data-bibtex` (its class is the style's). Cached per note under its
  citation header plus an epoch a .bib edit or an engine-reconfiguring vault
  setting bumps; re-asked only when the list of citations changes, so typing
  asks for nothing. An ask waits (≤5 s) until the note's header AS SAVED is
  the one it is for (`cite-text.js#headerSaved` — main renders from disk, and
  an ask made between a header edit and its auto-save kept the old style for
  good, 2026-10-10). Until then, or where the engine has none (no
  bibliography, an unknown key), `live/cite-label.js` (pure) shapes the local
  label by command; an unknown key is the key in the danger colour.
  **`\fullcite` is not a pill**: `widgets/fullcite.js` draws the engine's
  whole entry INLINE (`span.fullcite`, jmarkdown e823e76), italics kept —
  the HTML rebuilt by `cite-text.js#inlineHtml` from allowlisted inline tags
  with NO attributes before it enters the editor's DOM; a faint dotted
  underline marks it, it wraps like prose (its line a whole number of prose
  lines), a click reveals its source, no hover. Fallback: the .bib's author,
  year and title, plain.
  `shared/fragment-deps.js` counts a citation dependent (it reads the .bib),
  so a .bib edit retires the server's cached block. The hover's button on a
  citation is "Show in Library" (the spec carries `cite: [keys]`; the first
  key, as a pill's click; ⌘ opens the entry's PDF through `bib-pdf.js`, the
  Library's own opener). Reading mode re-renders a note when the .bib its
  citations come from changes (`shared/citation-files.js#noteBibFiles`; open
  previews rebuilt, others marked stale). **A note's `Bibliography` ADDS to
  the vault's** (jmarkdown 909af7a/e7cf638, 2026-10-03): the vault's file
  (configured in Clew's generated config) then the note's, a later file
  winning a key both hold; `Bibliography mode: replace` restores the note's
  alone; a value may be a comma list, a YAML list or run over several
  header lines — `shared/citation-keys.js#citationLines` reads continuation
  lines as the engine's header does, and `shared/citation-files.js#
  bibliographyList` mirrors the engine's parser (a parity test holds it;
  the engine's module loads its config manager, so it is never imported).
  `smoke/bib-additive.sh` (the scenario on its fixture, its PDFs read by
  pdftotext — a PDF via LaTeX leaves no .tex or .log beside it to read).
- **PDF annotations → note** (§5.15): the viewer (pdf-core.js) lists its
  annotations with the text under them (engine glyph geometry +
  getTextSlices) when pdf-page.js is asked by its PARENT;
  `renderer/pdf-annotations.js` + the pure `shared/pdf-annotations-note.js`
  write or MERGE `<pdf> — Annotations.md` (never deleting); it flushes the
  viewer's pending autosave first. `[[x.pdf#page=N]]` opens a PDF tab there
  — and NEVER over the note it is in (`tree.js#openFileBeside`): its tab
  wherever open, else a new tab, in the other pane of a split; ⌘-click (⌘⌥
  in source mode) keeps it in this pane.
- **Quote-and-cite from a PDF** (§5.15a): text selected in any PDF viewer
  → "Quote in note" (added to EmbedPDF's OWN selection menu at runtime:
  `commands.registerCommand` + `ui.mergeSchema`, no fork change) or
  `pdf:quote-selection` (⌥⌘Q) → a blockquote, `\cite[p. N]{key}` (the
  .bib entry whose `file` is this PDF; a picker otherwise, its answer
  remembered per PDF in the vault's `.clew/pdf-citations.json` —
  `main/pdf-meta.js`, never the .bib, which may be a shared master) and
  `[[x.pdf#page=N|PDF p. N]]`, as a block of its own at the cursor of the
  note being edited (never one in reading mode). The text and its escaping
  are `shared/pdf-quote.js`, every escape checked through the engine: `\[`
  is display maths here, and a `$` is `\$` (an escaped dollar is
  `span.escaped`, out of MathJax's reach, since jmarkdown e02cd51). The
  cite names the PRINTED page, the link the PDF's (`printedPage`: set by
  hand ("PDF: set the printed page number…") > the offset the pages'
  header/footer numbers agree on, over a numeric label that disagrees >
  `/PageLabels` via the fork's `getPageLabels`, cleaned — JSTOR's are
  prefixed, bracketed, and can be a page AHEAD, measured > the PDF page).
  The number is looked for on each page's two OUTERMOST lines wherever
  they sit, plus the top/bottom 12% (`edgeRuns` — LaTeX's default article
  footer is outside any fixed band), and accepted only when pages agree.
  Read that text with getPageGeometry + getTextSlices, NEVER
  getPageTextRects, whose text runs on into stale memory. A
  programmatic insert must also `updateTabView` the cursor — the host
  restores the RECORDED one on re-mount.
- **Sidenotes** (§5.16): footnotes in the margin when the pane is wide —
  reading mode clones the engine's endnotes into a `data-clew-keep` layer
  (the end list hidden by a body class; print/export untouched), live edit
  draws concealed notes' first paragraphs in a scroller layer
  (`live/sidenotes.js`). Setting `sidenotes`.
- Settings: `defaultEditMode`, `liveReveal`, `liveRender{Math,Fences,Embeds}`,
  `liveFrameCap`, `spellcheck`, `spellcheckLanguages`, `autocorrect`, `readingParagraphs`, `editorToolbar(+Prev)`, `editorToolbarGroups`,
  `selectionBubble`, `slashCommands`, `linkPreview`, `linkPreviewOpens`, `previewPane`, `graphReferences`, `sidenotes`; `newTabMode` accepts `live`. Documents over 500 KB
  fall back to source with a banner. Scenarios: `live-*` in smoke/ (README).

### Note API (scripts in rendered notes)

- `window.clew` in previews comes from `src/preview-client/api.js`
  (injected into `<head>` by protocol.js): promise RPC over postMessage.
  `src/renderer/note-api.js` is the ONLY dispatcher — an explicit method
  whitelist, gated per vault (`vault-settings.json` `noteApi`, default
  off; every request carries its sourcePath). Both clew-preview-view and
  the canvas embed handler route `api-request` through it. Never give
  previews a direct IPC path around this gate.
- Shared state is `clewdata.json` in the VAULT ROOT (visible on purpose —
  it travels with a shared vault). `src/main/kv-store.js` owns it: sorted
  keys, debounced writes, watcher-driven external reloads,
  `EV_KV_CHANGED` broadcast to every preview and canvas embed.
- Morphdom never re-executes scripts: note scripts run once per load and
  re-bind on the `clew:render` DOM event / `clew.on('render')`.
- Markup inside code is TEXT — code spans and fences escape `<` (jmarkdown
  1bb6c8e), and a `<script>` in INLINE code stays code since jmarkdown
  0b506dc (script blocks start only at a line start; before, the paragraph
  was cut there and the script RAN in a trusted vault). `smoke/
  code-lt-scenario.js` measures reading view, live edit's table cells,
  fences, callouts and embed frames.

### Rendering (the part that is easy to get wrong)

- The engine must NEVER run in Clew's process: a build mutates the marked
  singleton, `global`, `String.prototype`, and the import cache, and some
  error paths call `process.exit`. Renders fork the engine's own
  `watch-worker.js` (one-shot; a pre-warmed standby is consumed per build
  while its replacement warms; generation counter drops stale results).
- Worker cwd is `<vault>/.clew/engine/` — the engine reads
  `./.jmarkdown/config.json` relative to cwd at import time. Clew generates
  that config (`render-service.js#writeEngineConfig`): `File inclusion:
  false`, `Header style: fenced`, absolute `Template`, `Extensions` loading
  wikilinks + mermaid fences by absolute path, local MathJax/mermaid/
  highlight/FontAwesome via `/__clew_assets__/`.
- Renders are file-mode full documents (`options.output` → `.clew/cache/`) —
  the ONLY mode that stamps `data-source-line` (1-based; engine commit
  `aaa0dab`), which scroll sync and ⌘-click inverse search read; a block
  after a multi-paragraph inline note `[fn: …]` is stamped at its own line
  since jmarkdown 74cf2b1 (it was early by the note's lines —
  `smoke/reading-note-lines-scenario.js`). Auto-save makes disk the source
  of truth.
- Preview URLs carry the window's session id
  (`clew-preview://vault/<sid>/<path>`) because protocol handlers cannot
  see which window asked; the renderer builds them via
  `lib/preview-url.js` (`setPreviewSession` from the vault-opened event).
- The preview iframe is **deliberately unsandboxed**, and the reason is no
  longer PDFs (see below) — it is `fetch`. `sandbox="allow-scripts"` gives
  the frame an opaque origin, and preview documents fetch `clew-preview://`
  URLs constantly: canvas embeds read canvas JSON and POST fragments,
  leaflet maps load GeoJSON/GPX, plugins read their own note. All of that
  fails from a null origin, and `allow-same-origin` would buy back only
  top-navigation/form/download blocking on a frame that is ALREADY
  cross-origin from the app. Isolation instead: previews live on the
  `clew-preview://` origin (the app page is `clew-app://app` — below),
  `setWindowOpenHandler` denies all popups, and a `will-navigate` guard
  pins the app frame. Iframes carry `allow="fullscreen"` (EmbedPDF's
  control needs it). Protocol hardening (2026-09-29): session ids are
  random (not s1, s2 …). **The app page has its own origin**
  (`docs/dev/frame-bridge.md` §2, phase 2, 2026-10-02): `clew-app://app`,
  registered in the ONE `registerSchemesAsPrivileged` call beside
  clew-preview (standard, secure — the clipboard needs a secure context),
  served by `protocol.js#installAppProtocol` from dist/renderer and nothing
  else (`main/app-files.js`: host `app` only, clamped, typed, no-store; the
  page's CSP also as a HEADER with `frame-ancestors 'none'`), and a
  `will-frame-navigate` guard refuses any SUBFRAME loading it
  (`smoke-app-frame-refused:` under the harness). It used to be `file://`,
  i.e. `null` — the origin of every sandboxed frame — so `null` had to be
  allowed to read. Now every clew-preview:// response carries
  `Access-Control-Allow-Origin: clew-app://app` as a CONSTANT
  (`main/preview-cors.js#narrowCors`; preview documents are same-origin)
  and `null` reads nothing; the render POSTs hear only the app page, a
  preview document or no Origin (`renderOriginAllowed`). An engine
  root-relative URL put into the app DOM must be pinned to the preview
  origin (canvas/node-content.js, canvas/portal.js) — against clew-app it
  names nothing. The move repartitioned the preview frames' storage once
  (the TikZ result cache re-typeset each figure once, measured).
  `smoke/app-origin-scenario.js` holds §2.13's assertions. **The render POSTs
  (`__clew_fragment__`, `__clew_block__`) run nothing without the caller
  token** (`docs/dev/frame-bridge.md` §1, agreed with Clew-iOS): 32 random
  bytes per session (`main/caller-token.js`), handed to the window only on
  its own-window paths (`vaults.ownInfo` — never `info`, which the open
  handlers return to OTHER windows) and carried in the JSON body by
  `renderer/lib/caller-token.js#renderPost`, with NO Content-Type (a JSON
  type is preflighted on iOS, which answers no OPTIONS). Preview documents
  are never SERVED it: `preview-client/caller-token.js` asks its parent on
  first use (retry 1 s × 5, then fail), and a parent answers only its own
  child frame on the preview origin (`shared/caller-token.js`). The
  top-level print view is handed it by `print-pdf.js`'s self-post. Every new
  render POST goes through renderPost/callerToken, or it gets a 403. **A
  window listens only to senders it can name** (`shared/message-guard.js`,
  2026-09-29): any frame can post to `window.top` or its parent — a remote
  page a note embeds, a canvas web card — so the app page's bridges
  (`pdf-save.js`: PDF/Excalidraw/office saves, the Excalidraw library, file
  resolution, office thumbnails; `pdf-frames.js`; the office dock's embed
  branch) act only for `fromPreviewOrigin(event)` and answer `event.origin`,
  never `'*'`; and a document's host listeners (`client.js`, `api.js`, the
  viewer pages' reply listeners) accept only the window they expect — the
  parent, or the window a request went to. Not "a frame the app created":
  office live embeds and the Excalidraw/PDF viewers inside notes post to
  window.top from two frames deep. A new listener follows the same rule
  (`smoke/bridges-scenario.js`, `office-bridges-scenario.js`). **And a
  window ADDRESSES only who it means** (§2.8 step 2, 2026-10-02): downward
  posts target `PREVIEW_ORIGIN`; a preview document's upward posts go
  through `message-guard.js#postTo` to `parentOrigin()`/`topOrigin()` (read
  off `location.ancestorOrigins` — parent first, top last, empty at the top
  where a document is its own parent), never `'*'`; replies go to the
  asker's `event.origin`; the app page's frame-matching listeners also
  require `event.origin === PREVIEW_ORIGIN`. Only the content-free token ask
  stays `'*'`.
- **PDFs are EmbedPDF, not Chromium's plugin** (MIT, Pdfium-in-wasm, ~9.5
  MB staged) — and not the npm build: the viewer is the owner's OCG/layers
  fork (EmbedPDF v2.15.0 + the ~/Source/pdfium-ocg patch series; the wasm
  carries the FPDF*OCG* API, the UI a layers panel and per-annotation layer
  assignment). Vendored like the engine: `vendor/embedpdf/dist` is a
  committed dumb mirror of the BUILT snippet viewer, overwritten wholesale
  by `npm run sync-embedpdf` from the master at `~/Source/EmbedPDF/v2`
  (branch `ocg-v2`; `pnpm build` there first — the unrelated example apps
  may fail after the snippet builds). Dev and packaging re-sync when that
  worktree exists; other machines use the committed mirror; NEVER edit
  vendor/ by hand. Served at `/__clew_assets__/embedpdf`
  (paths.js#embedpdfAssets → protocol.js); note the `!vendor/embedpdf/dist/`
  gitignore exception outranking the blanket `dist/` rule.
  One implementation, `preview-client/pdf-core.js`, serves all
  three surfaces: note embeds upgrade `<embed class="pdf-embed">` in place
  (`pdf-embed.js`) — **one page tall at "fit width"** (`pdf-size.js`, Clew-iOS
  9b0b67e's module upstreamed 2026-10-15, the owner's ask: until then `height:
  70vh`, which in a live-edit block frame is 70% of a frame sized to its own
  content — each size report shrank it, 480 → 176px, a toolbar over a
  sliver). The height is EmbedPDF's own sum (viewport gap, the tallest page at
  the fit-width scale, the page gap it scales) set on the next frame, never in
  a resize callback, a few corrections per width; it follows the width (split,
  sidebars, ⟷ — which is now one page at 96vw, in reading view only: a
  live-edit block frame IS the column, where ⟷ could only narrow the box, so
  it is not drawn there, `pdf-embed.js#IN_BLOCK`) and starts at the top of page
  one. Sizes in the link, Obsidian's syntax: `![[x.pdf#height=600]]`,
  `#width=480`, `#width=60%` (the box's content width), joined by `&`,
  `#page=N` (the owner's yes, 2026-10-15: Obsidian's) opening the embed at
  page N's TOP — framed as page one is, the height still one page; out of
  range, the nearest; a link edited to another page goes there, a re-render
  that leaves the link alone keeps the reader's place; the title's link opens
  the PDF tab there too (`actions.js#openWikilink`, sizes and all); the
  title drops them. Placing is done once per page the link names and REPEATED
  until the viewer is seen there (2s at most): EmbedPDF's re-zoom after a
  resize scrolls from its own state, which had not seen the scroll — page
  three opened at page one. Three things EmbedPDF does that
  the module answers (`smoke/pdf-size-scenario.js` measures each): it re-zooms
  150ms after any resize (its `recalcAuto`), so fit width is asked anchored at
  the TOP-LEFT (its centre anchor left the page 36px down) and a document a
  re-zoom left within the viewport's gap of the top goes back to it; a PDF of
  ONE page has a line box's descent under its inline-block page wrapper
  (6.5px), and with the desktop's classic scrollbars a viewport a fraction
  short scrolled, the width changed, EmbedPDF re-zoomed and the viewer
  flickered between two widths for ever — so one page is rounded up with 10px
  of room; and a PDF it cannot open (not a PDF, damaged, behind a password)
  unmounts the viewport and shows its own card or password prompt — the host
  is MEASURED to it (`pdf-size.js#messageHeight`: the toolbar, the card
  `.items-center.justify-center > .max-w-sm`, its area's padding; again on
  the frame's resize), because the card grows as the viewer narrows (the
  prompt 388px at 704 wide, 516 at 208: a fixed 440 clipped it on the iPad),
  and one page again once a password opens it. The card itself is kept
  WHOLE in a narrow viewer (`pdf-card-fit.js`, 2026-10-15, Clew-iOS's 208px):
  its area's 2rem padding shrinks with the width, the card may be narrower
  than its longest word, which wraps (the error card's unbroken
  "FPDF_LoadMemDocument failed" held it at 221px, cut off both sides), and
  the prompt's Cancel and Open wrap rather than run 40px past its edge — a
  wide viewer drawn exactly as before; the prompt is 430px at 208 now. Its
  fit (`cardFit`) counts every box and every text line in the card, a line
  only when wider than 1px (WebKit's zero-width rect at a line's end). The file tab,
  canvas nodes and a canvas SCENE's PDF nodes (`canvas-embed.js`, 2026-09-30
  — until then Chromium's plugin,
  which could not annotate) — which point an iframe at a raw PDF and so have
  no document to upgrade — load `pdf-page.html` from
  `__clew_assets__/clewpdf/`. The save bridge is on the app page, which is
  always `window.top`, so pdf-core posts saves and dirty reports THERE (a
  scene's viewer is a grandchild), and `pdf-frames.js` finds a dirty viewer
  however deep under a view (`holds`) and asks IT to flush; pdf-page answers
  the app page as well as its parent. A note's OWN `<iframe|embed|object>`
  pointing at a vault PDF is rewritten to that viewer as the document is
  served (`main/pdf-frames-rewrite.js`, called from protocol.js's
  `wrapPreviewDocument` and the fragment route: `#page=N` and the author's
  sizes kept, the note's folder resolving relative paths — a live-edit block
  finds it through `renderService.blockSourcePath`); a site export keeps the
  author's iframe. **A WEB PDF** a note's frame names (§4 of
  `docs/dev/pdf-unification.md`, 2026-09-30) is fetched by CLEW, not the
  page — REGISTRATION, not a proxy: the rewrite registers the URL for the
  render's session (`main/remote-pdfs.js`, `session.remotePdfs`) and the
  frame becomes `pdf-page.html?…&readonly=1` on
  `/<sid>/__clew_remote_pdf__/<sha256(url)>`, a route that serves only
  hashes this session registered (404 otherwise; 502 JSON naming a
  failure). The fetcher (`main/remote-fetch.js`, Node http(s) — Electron's
  `net` shares cookies and cannot pin) resolves first and vets EVERY answer
  (`main/remote-guard.js`: loopback, private, link-local/metadata, CGNAT,
  multicast, reserved, documentation, and every IPv6 form carrying one),
  PINS the connection to a vetted address, re-vets each of ≤5 redirects,
  sends no cookies/auth/referer, and wants a 200 PDF (`%PDF-` in 1024
  bytes, 100 MB counted while streaming, 10/20/120 s) — resolver and
  transport injected, so tests/remote-*.test.js need no network. The copy
  lives ON THE DEVICE (`main/remote-pdf-cache.js`, `paths.remotePdfs`,
  sha256(url) → .pdf + .json, daily conditional revalidation, 1 GB LRU),
  never in a vault, whose `.clew/` travels and could carry a planted one.
  The viewer is read-only (`pdf-core` `readonly`: EmbedPDF's own
  `disabledCategories`, no autosave) under a strip — Save a copy to the
  vault (the cached bytes via `saveAttachment`), Open in browser, Reload —
  and names each failure (`preview-client/remote-failures.js`, iOS's
  `insecure-url` included; a headline never states a size limit, since the
  cap is per platform and the host's own message names it); both actions name the HASH, and main looks the
  URL up in the sender's registrations (under CLEW_SMOKE, Open logs
  `smoke-open-external:` instead). A site export keeps the author's iframe.
  **`plugins: true` is gone** (phase 4, 2026-09-30), and dropping it does
  NOT retire Chromium's viewer in Electron 43 (measured). So a vault PDF
  that is asked for as a DOCUMENT — a frame, `<embed>` or `<object>` a
  script adds after render — is 302'd by protocol.js to `pdf-page.html`,
  keeping its `#page=N`. A navigation is told from EmbedPDF's own fetch by
  `Accept` (`text/html,…` vs `*/*`; this scheme sends no Sec-Fetch-Dest).
  Dev and smoke log `smoke-pdf-leak:` for each catch, and no scenario but
  `smoke/pdf-leak-scenario.js` may produce one (`smoke/pdf-sweep.sh`). A
  web PDF §4 cannot recognise (no `.pdf`, no type) still gets Chromium's
  viewer. Never guard `will-download` for PDFs: EmbedPDF's own Download is
  a blob `<a download>`, and a guard cancelled it (measured). The engine's
  `![[x.pdf]]` placeholder carries `data-src`, never `src`, in the preview
  (wikilinks.js; a site export keeps `src`). A real `src` started its own
  load before pdf-embed.js replaced it, on first render and on every morph.
  A PORTAL's PDF node is a
  first-page picture (`main/pdf-thumbs.js`: an offscreen `pdf-page.html?
  thumb=1` renders page 1 with EmbedPDF's `renderPage`; cached at the
  mirrored `.clew/cache/pdf-thumbs/<rel>.png`, mtime-keyed, one job at a
  time — the office-thumbs arrangement; iOS answers `PDF_THUMBNAIL`
  natively with QuickLook at the same path). Heavy wasm belongs in a
  clew-preview document, never the app page (a lesson Clew-iOS paid for on
  a real iPad); on desktop that falls out for free, and those documents
  carry no CSP. Feed it an ArrayBuffer via `openDocumentBuffer` — URL
  loaders read a `clew-preview://` path as base64. Annotations autosave
  into the vault's own PDF (2.5s debounce → `renderer/pdf-save.js` →
  `CH.PDF_WRITE` → `vault.writePdf`, which refuses anything that is not an
  existing `.pdf` inside the vault). **A frame being removed cannot save**
  — its async export never completes and not even a synchronous
  postMessage leaves it (measured 2026-09-29) — so nothing holding an
  unsaved annotation is removed until it lands: each viewer document
  reports `pdf-dirty`; `renderer/pdf-frames.js#retire` keeps an outgoing
  tab view, live frame or canvas card hidden (display:none keeps it
  loaded) and asks it to `pdf-flush`; a close guard and the window's close
  handshake wait for it; inside a preview the morph HOLDS an embed a
  re-render would discard (`pdf-embed.js#holdIfUnsaved` — EmbedPDF stops
  working once detached). visibilitychange flushes a document that lives
  on hidden. Every live viewer is in `preview-client/pdf-handles.js`
  (`viewerHandles`, also `window.__clewPdfHandles`); `pdf-pen.js`, imported
  by pdf-core, is the pen convention — after a pen has been seen, a finger
  pans a viewer whose free-drag tool is armed, a mouse never affected (the
  iOS port's module, upstreamed). `pdf-quiet-nav.js` makes EmbedPDF's page
  pill quiet in every viewer (pdf-unification.md §7a): hidden at rest and
  while scrolling, shown by the pointer in a band around it, by KEYBOARD
  focus (`:has(:focus-visible)`, never a click's leftover focus) or a tap
  there, from Clew's side (shadow-root CSS on `data-overlay-id`, no fork
  change). Anything that removes a view must go through retire() and
  anything that finds "the view for a path" must skip
  `[data-clew-retiring]`. CJK fallback fonts are an app setting
  (`pdfCjkFonts`), downloaded on demand into userData by
  `main/pdf-fonts.js` — 139 MB, so never shipped; `src/shared/pdf-fonts.json`
  (2.6 KB, regenerate with `scripts/gen-pdf-fonts.js`) names the files.
  **A PDF save is GUARDED like a note's** (pdf-unification.md §7b,
  2026-10-03): the viewer names the version it LOADED (the SHA-1 of its
  bytes, `pdf-core.js#versionOf`) and `vault.writePdf` (`main/pdf-guard.js`)
  refuses a write over any other version — both versions to the PDF's
  history first, `{ conflict, mine, theirs }` back; the viewer pauses and
  `renderer/pdf-conflicts.js` asks: Keep mine / Keep theirs / Keep both,
  side by side (the copy "x (conflict YYYY-MM-DD).pdf", `create` — never
  over a file) / Later. The viewer carries the choice out; one that has gone
  leaves it to the versions in history (`PDF_VERSION_RESTORE`).
- **Exports turn on the engine's Obsidian links** (jmarkdown 3d9e65d,
  `obsidian-links.js`; the owner, 2026-10-05: "teach it, Clew switches it
  on"): Clew's own wikilink handling (`engine/wikilinks.js`) serves the
  preview, live edit's blocks, the print PDF and the site export — never a
  note or book EXPORT, which runs the user's config cascade, so its `[[…]]`
  used to print literally (and a `#` in one stopped TeX's first pass, which
  is how minted's `<MINTED>` reached a PDF). Every note and book export (HTML,
  LaTeX, PDF; `clew export` too) now runs through `engine/export-worker.mjs`
  (`export.js#runWorker` with `vault`), which does exactly what the engine's
  watch-worker does but hands `processFile` `obsidianLinks` resolvers — the
  IPC to the engine's own worker carries no functions: `resolveEmbed` is the
  preview's own resolution (`engine/vault-files.js#resolveFileTarget`, moved
  out of wikilinks.js so the worker never loads its chain — query-fences.js
  sets the `vault` global), clamped in a restricted vault (CLEW_VAULT_ROOT /
  CLEW_VAULT_RESTRICTED), and written RELATIVE to the folder of the file the
  export writes (`engine/export-config.js#exportEmbedPath`, every host's
  arithmetic, realpath handed in) — never absolute, which put the user's home folder into a
  .tex or .html they share; not relative to the note either, which works
  only for an export saved beside it (TeX never searches TEXINPUTS for a
  `../` name). For LaTeX both ends by REALPATH — the folder and the image:
  TeX climbs `..` physically, `clew export`'s build folder sits under
  macOS's /var → /private/var link, and a vault reached through a link
  otherwise climbed out to the link's own path (the clamp runs first). A
  BOOK's embeds are relative to the CHAPTER they are written in (the
  engine's `file`, jmarkdown 283cd30) and nothing more: the engine rebases
  it — onto the master, then each page's folder or the .tex's, the last
  between REAL paths (dc36e9b) — and one correction is enough
  (`smoke/book-export-scenario.js`, `export`: `embeds … absolute=false`); a
  single note's are the worker's, because the engine prints them as given;
  `resolveLink` gives
  nothing, so a link prints as its text ("Note > Heading"; in a book a
  chapter link). A note without `[[ ]]` exports byte-identically
  (`smoke/export-links-scenario.js`).
- Exports (`export.js`) use the note's own directory as cwd — the user's
  normal jmarkdown config cascade, NOT the Clew preview config — except
  for a vault this device does not trust (below), whose exports run from
  `paths.restrictedExport` (userData), a folder whose one config key turns
  `Run note code` off: the user's global ~/.jmarkdown still applies, a
  vault's own `.jmarkdown/config.json` never does (it can load engine
  extensions). The engine resolves relative paths from the note's folder,
  not the cwd (measured: HTML and LaTeX byte-identical from either). Two
  keys of the preview's generated config the export worker sets too, so an
  export READS a note as reading view does (`engine/export-config.js#
  configureExportBuild`, which the export worker calls in one line and
  Clew-iOS's imports — every key this paragraph and the next three name;
  `tests/export-config.test.js` over a stand-in configManager,
  `tests/export-worker.test.js` through the real worker; the export
  pipeline's shared modules — this, `shared/citation-files.js`,
  `shared/latex-engine.js`, `shared/export-figures.js` — import no fs, no
  Electron, no `process`, and `node:path`, never `path.posix`: posix on the
  Mac and through Clew-iOS's alias, while the win32 main process, cross-
  built and shipped, keeps its own separators — `tests/shared-export-
  modules.test.js`): `Header style: fenced` — a header is a
  `---` block only; the engine's bare-key header took a first line such as
  `Note: remember this.` (or the demo's `Inbox.md`, `- 2026-08-22 15:02 — …`)
  as a key, waited for a `---` that never came and exported the note EMPTY,
  a 0-byte PDF, no error, until 2026-10-20 (Clew-docs) — and, in HTML, the
  vault bibliography's `resolve` (below). **A
  LaTeX export and a PDF via LaTeX come out in Clew's STYLE**
  (`engine/latex-style.js`, the owner's choice 2026-10-19: "a properly-formatted
  LaTeX document using a font like Garamond"; setting `latexExportStyle`,
  `clew` default | `none`, Settings → Export & PDF → LaTeX, beside the LaTeX
  engine): EB Garamond + Garamond-Math by FILE (both engines
  find TeX Live's) — Garamond-Math only for a document WITH maths (the
  owner's C4, 2026-10-22: `latex-style.js#mathFontOnlyWithMaths`, which every
  host runs over what the engine wrote before compiling — export-worker.mjs
  here, Clew-iOS's export there — takes out the style's `MATH_FONT_LINE`,
  exactly that line, when `texHasMaths` finds none in the body, a book's
  \include'd chapters or the preamble less the style's own block; maths is
  an unescaped `$`, `\(`/`\[` (never `\\[2pt]`), a maths environment,
  \ensuremath, any \math… or \sym…, \frac, \sqrt, siunitx's, mhchem's —
  and \textsuperscript, \textsubscript, \footnote, \footnotemark,
  \thanks, \LaTeXe, which the kernel sets in maths: a superscript or a
  footnote's mark is `\ensuremath{^{\mbox{…}}}`, raised by the MATHS font
  (measured: without Garamond-Math four demo notes' marks moved) — erring
  towards yes, code and comments left out first; unicode-math stays, its own
  default at \begin{document}; measured over the identity harness: 61 notes
  lose the line and nothing else, each PDF identical to before in text,
  pixels and fonts, every note with maths and every HTML byte-identical;
  compile time the same on the Mac, ~0.1 s of ~4.2 s less on the built-in
  TeX; `tests/math-font.test.js`), 12pt on A4 (Letter by region: `Lang`'s, else the
  machine's locale), babel in the document's language (`Lang`: the engine's
  book.js#BABEL table, mirrored and held to it by a test; a bare `en` the
  region's English), microtype, smart quotes,
  enumitem/titlesec/titling/etoolbox tweaks, a colour emoji fallback,
  `hidelinks`. It is CONFIGURATION, the engine's own keys, set by
  `export-config.js#configureExportBuild` after the engine read the user's config files —
  before the build, and AGAIN when the engine merges the note's header
  (it wraps `configManager.mergeMetadata`, the engine's own parse —
  ONCE, and for the engine's own instance only: book.js's chapter checks
  merge into `Object.create(configManager)` trials, which inherit the
  wrapper, and re-deciding from a chapter's one key reset a German book to
  British, measured — from the user's config as it was), because the header's
  `Lang` and `LaTeX engine` decide it: a header forcing pdflatex gets no
  style, a header's Lang its own hyphenation and paper (Clew-docs measured
  the first version deciding without the header: a `Lang: de` note
  hyphenated as British, a header's pdflatex overruled). `export.js#
  latexStyle` sends it for a LaTeX build, never with pdfLaTeX forced —
  `latex-style.js#latexStyleWanted`, the rule every host applies to its
  own settings, locale and platform (`ios` names no emoji face: Clew-iOS's
  TeX has no HarfBuzz, so its fontspec block is the face alone). A
  layout key only where neither the header nor the user's config sets it
  (a config at the engine's DEFAULT_CONFIG sets nothing), and class options
  naming no paper get the region's through `Geometry`; `Packages` and
  `LaTeX preamble` APPENDED to the user's, so its packages load before
  hyperref and its fonts after the user's `\setmainfont` (the owner's global
  Optima loses, as he chose); no key the header set is touched (one-word
  header keys — `Packages`, `Geometry`, `Lang` — overwrite the config's own),
  babel only where none and no polyglossia is loaded (the engine loads babel
  for a book in other languages), every style command guarded
  (`\@ifpackageloaded` inside `\makeatletter` — never the 2021-11 kernel's
  `\IfPackageLoadedTF`, which an older TeX Live lacks, and the style is on by
  default — and `\IfFontExistsTF`) so a header that replaces the packages
  still compiles; luaotfload's `add_fallback` (3.11, TeX Live 2020) is asked
  for before it is used. The emoji fallback is added only for a face that
  exists: luaotfload with a missing fallback face nulls the MAIN font
  (measured). **The title-page directives are LaTeX's own title** (the
  owner, 2026-10-20: `@title`/`@author`/`@date` written as `\title`,
  `\author`, `\date` and a `\maketitle`): jmarkdown's `LaTeX maketitle`
  (efd8a39, default off) is turned ON by `configureExportBuild` for every LaTeX
  build — a note's or a book's, PDF via LaTeX too, whatever
  `latexExportStyle` says — with `configManager.set` before processFile, so
  a header's `LaTeX maketitle: false` (merged later) wins; a user's config
  `false` cannot be told from the engine's default and does not. The body's
  first top-level title block becomes the title where it stands (a part it
  lacks written empty, a header Title with no Date gets `\date{}` — LaTeX's
  `\today` never printed); a second block, a nested one and a book
  chapter's stay lines; a book's master's block is its title page. Its
  title is the PDF's Title too (hyperref's `pdftitle`, jmarkdown b0aa61b)
  where the header names none — the title alone as text, no subtitle; a
  header Title still wins, and nothing else in the .tex changes (measured
  over every export of a note and a book, 2026-10-20). The
  style restyles `\maketitle` through titling: title `\LARGE` centred,
  each author a tabular column (`\and` closes one and opens the next, so
  the author line must open one — without it "Misplaced \crcr", which
  dev.15's style would have hit), the name `\large` small capitals, the
  institution upright under it, the date centred.
  `tests/latex-style.test.js` (the real worker and
  LuaLaTeX, a HOME of its own), `smoke/latex-style-scenario.js`. **PDF
  via LaTeX picks its engine** (`shared/latex-engine.js`, 2026-10-02): read
  off the GENERATED .tex — which holds every preamble that went in, the
  global and vault configs, the note's header, the engine's own packages —
  fontspec, unicode-math, polyglossia, Lua code or `\setmainfont` take
  LuaLaTeX (xeCJK and the XeTeX-only ones XeLaTeX), anything else pdfLaTeX
  as before; the `latexEngine` setting forces one. The owner's global config
  loads fontspec, so every such export used to fail under `latexmk -pdf`.
  The choice and a failure's words are `shared/latex-engine.js` (host-
  neutral: Clew-iOS's TeX has no XeLaTeX, so a host names its `available`
  engines and a document needing another is refused in words —
  `This document needs XeLaTeX (…), which <host> does not have.`;
  `pdfViaLatexFailure`, compilePdf's sentence); latexmk's command and the
  restricted refusal stay main's. A host whose TeX is mp-tikz-wasm (Clew-iOS's
  PDF via LaTeX) asks for `BUILT_IN_TEX` there: default + `opentype` +
  `otf-fonts` + `latex-doc`, `date: 'now'`. `otf-fonts` is latinmodern-math,
  which unicode-math sets wherever no maths font was set — a note whose header
  names its own `LaTeX preamble` keeps the style's packages, not its
  `\setmathfont` — and a styled note with maths failed without it;
  `tests/built-in-tex.test.js` compiles through the pinned build.
  Compiled with the NOTE's folder on BIBINPUTS/TEXINPUTS (a PDF's .tex is
  built in a temporary folder, removed afterwards, so ONLY the PDF lands
  where it was asked for — the clew command's since 2026-10-04, the menu's
  since 2026-10-10 — and `\bibliography{refs}` is the note's: every citation
  came out undefined),
  and since the additive Bibliography every bibliography's folder too
  (`shared/citation-files.js#bibliographyDirs`: the note's files, the configured
  ones as the engine resolves them from the export's working folder, the
  vault's) — `\bibliography{…}` names EACH file by its basename, and a note's
  `../Library/x.bib` was never found; a key in two files is the engine's
  merged `<output>-bibliography.bib` beside the .tex. An export runs the
  user's own config cascade, so the VAULT's bibliography (which previews get
  from Clew's generated config) is handed to the build as processFile's
  `bibliography` option (jmarkdown 455cb61; the CLI's `--bibliography`) — a
  configured file in every respect: a note's own Bibliography adds to it,
  `replace` drops it. Before that, a note citing only the vault's file
  exported every such citation undefined. **An HTML export cites as reading
  view does** (2026-10-20, Clew-docs' finding): `shared/citation-files.js#
  vaultBiblify` is the ONE decision — the vault's `Biblify` (the file,
  `resolve: true`, its `bibliographyStyle`, a custom .csl as `template`
  {name, file}; null when the vault names no file, a style alone included)
  — which `render-service.js#biblifyConfig` writes into the generated config
  and export.js / export-book.js hand the export worker (`biblify` in the
  build message), where every key but the file (processFile's
  `bibliography`) is set over the user's config: reading view's order, the
  engine loading ~/.jmarkdown and then the generated config, merged key by
  key — so the vault's style beats the user's, the user's applies where the
  vault names none, and the note's header, merged later, beats both
  (`Resolve citations: false`, its own `Bibliography style`). Until then
  such an HTML export printed `\cite{key}` as written. HTML only: in LaTeX
  `resolve` changes nothing (measured byte-identical) and a numeric vault
  style would make natbib numeric — not handed over, the user's config's as
  before. A PDF is accepted only if THIS run wrote
  it; a failure names the engine, why it was chosen and the log's first
  error — its message whole over a package's `(fontspec)` lines, joined
  without the marker, to the blank line TeX writes before its terminal
  instructions (`firstLatexError`, 2026-11-06: "Type X to quit or <RETURN>
  to proceed," and the markers got through), over TeX's own lines — a
  message or a help line TeX broke at 79 bytes joined as the missing files'
  are, below, from the .log's BYTES (compilePdf's; Clew-iOS's `texLogBytes
  ?? texLog`): until 2026-11-12 a path past the width read "…/Devices/90
  DCB612-…" (Clew-iOS's catch, a simulator container's) — then that error's help: its
  first paragraph, as TeX writes it after the error's own `l.N` context
  (never another error's: a missing package's context is its Emergency
  stop's, and the help ends at the next `!` — a missing `\input`'s prompt
  ran straight into it), TeX's terminal instructions left out line by line
  and as a sentence sharing a line with prose ("You're in trouble here."
  stays) — only the six a real log or the pinned build puts where help is
  read, each held by a test — its explanations as written, cut
  at 280 characters (`latex-engine.js#firstLatexHelp`, 2026-10-22; a host
  whose TeX reports diagnostics — mp-tikz-wasm's `help` — passes them to
  `pdfViaLatexFailure`, read only where the log has no first error or there
  is none (2026-11-12, Clew-boss reversing 8ea4594's diagnostics-first: over
  128 pinned-build runs, 17 differed, none losing help the diagnostics had,
  and 0.5.1's cut a help line at TeX's break — "ful l" — or stopped it at a
  79-byte line's empty one; the iPad now says the Mac's words from the same
  bytes): the FIRST error's, or none,
  never a later one's — under a missing package the iPad said the Emergency
  stop's "*** (cannot \read …)" until 2026-11-06); a LaTeX3 error
  (\msg_error: "For immediate help type H <return>." under its message)
  writes a blank line under its context and then its help, which is read
  past it — fontspec's "A font might not be found for many reasons. …",
  the owner's "TeX's own help where TeX gives one" (2026-11-06; the Mac
  showed none, the iPad 0.5.1's) — and a fatal one's (\msg_fatal) is none;
  no LaTeX2e or primitive error reads past a blank line.
  **A file TeX could not find is a build warning** (the owner's A1,
  2026-10-22): nonstopmode goes on past an image that is not there — named
  by a full path, or embedded and not in the vault — and the PDF was made
  without it, without a word. `compilePdf` now reads the log of a run that
  made its PDF too, and `shared/latex-engine.js#texMissingFiles` finds every
  `File `x' not found` (graphicx's warning, the driver's `using draft
  setting` error, LaTeX's own for a bare name) — joining the lines TeX broke,
  so a long path is read whole, with the .tex line from `on input line N` or
  the error's `l.N`. TeX breaks at 79 BYTES of UTF-8, not characters
  (measured): pdfTeX after exactly 79, cutting a letter's bytes in two;
  LuaTeX moving a letter of k ≥ 2 bytes that would END on or past byte 79
  to the next line (lines of 79−k to 78 — mp-tikz-wasm's measurement, which
  caught `> 79` for `>= 79` here), and its C-level lines after 80. So the
  lines are joined as BYTES and then decoded — compilePdf
  reads the log as bytes; read as text, pdfTeX's halves are U+FFFD and an
  accented path cut on both lines that name it was lost (Clew-boss's catch,
  2026-10-22) — never into an empty, `l.N` or `<…>` line (mp-tikz-wasm
  948b02f's rule), nor into an error's `! ` line or on from a context's
  SECOND line (2026-11-12): TeX begins each with print_nl, which starts no
  line after one that filled the width — a 79-byte line, then the error at
  once; show_context holds a context's second line to 79, so in a long
  source line it ends "..." at byte 79 and a primitive error's help follows
  at once (measured, both engines; joined, the help was read into the first
  error). And a line its engine ENDED ITSELF at its width leaves an empty
  line when TeX ends it again — a print_ln or a \MessageBreak always writes
  a newline — which is dropped, once (2026-11-12, Clew-boss's go with
  mp-tikz-wasm's X3–X9): until then a LaTeX error's help after a context cut
  in a long source line was none (pdfLaTeX's "Environment … undefined." lost
  "Your command was ignored."), a package error's message stopped at a line
  of exactly 79 bytes, a help at its first. The width: pdfTeX's 79 bytes;
  LuaTeX's 79, but 80 for a context's lines (an ASCII context is held to 79
  and never ends itself there, one of wider letters can); XeTeX's 79
  CHARACTERS — the log's first line names the engine, none read as pdfTeX's
  (measured over every offset with letters of 1–3 bytes, all three engines).
  A warning's "on input line N" past a \MessageBreak is never read by
  texMissingFiles: none of the three messages it reads has one.
  `missingFileWarnings` says each ("PDF via
  LaTeX: TeX could not find the file "…", so the PDF was made without it."),
  added to a note's, a book's and a proof's warnings; the export's notice
  names them first (`build-warnings.js#warningSummary`: "TeX could not find
  picture.png"). Shared so Clew-iOS reads mp-tikz-wasm's log the same way —
  from 0.5.1 its `result.texLogBytes`, the log as bytes, whole under both
  TeXs, and its `diagnostics`, their lines joined (0.5.0 cut them); its
  `result.log` is a string, whole under LuaLaTeX, but under pdfTeX it has
  already lost a letter cut at a break (`äöÀ��`), which no rule recovers.
  `tests/tex-missing-files.test.js` (accented paths broken as
  each TeX breaks them; the real latexmk under pdfLaTeX and LuaLaTeX, and the
  pinned mp-tikz-wasm's byte log and diagnostics under both), `smoke/tex-missing-scenario.js` (run with an empty
  HOME: the user's global fontspec preamble would choose LuaLaTeX). **latexmk and the biber it runs take the USER's configuration
  only** (`latex-engine.js#latexmkCommand`, 2026-10-15): `-norc`, then
  latexmk's own system and user rc files by `-r` (its search, less the
  working folder), and biber the user's own config file or `--noconf`.
  latexmk runs a `latexmkrc`/`.latexmkrc` in its working folder as Perl, and
  biber obeys a `biber.conf` there, whose `output_file` writes anywhere
  (measured, latexmk 4.87, biber 2.21); a book's PDF compiles in the vault's
  `build/`, where a restricted vault could leave either, and a document's TeX
  can write either into ANY folder it runs in (openout_any allows the working
  folder) — the note's and the proof's temporary ones too, which biber reads
  in the same run. And the tools' PATH (`render-service.js#toolchainPath`)
  keeps absolute folders only (`fs-utils.js#absoluteSearchPath`): an empty
  entry — a terminal's leading or trailing `:` — or a `.` is the working
  folder to the shell latexmk runs them through, so a `biber` planted in a
  book's build/ was the one found. `tests/latexmk-command.test.js` runs the
  real tools over planted files. **The engine's figures are cached OUTSIDE the vault** (the owner's
  "Outside", 2026-10-06; jmarkdown d134995 processFile `cacheDir` /
  `copyFigures`; `main/export-cache.js`, `export.js#figureCache`): an export
  makes the engine render mermaid, MetaPost, TiKZ, video posters and
  Mathematica itself, and until 2026-10-10 it kept them in `mermaid/`,
  `MetaPost/`, … beside the NOTE, in the vault. Now a trusted vault's go to
  `<userData>/export-cache/<hash of its identity>/` (reused, every vault
  together capped at 500 MB, least recently used pruned once no export
  runs), a restricted vault's to a temporary folder of the export's own,
  removed when it ends. `copyFigures` is always on: the engine copies what
  an output refers to into `<output base>-figures/<kind>/` beside it, marked
  `.jmarkdown-figures`, so a kept .tex or .html stands on its own (measured:
  compiles, images load, with the cache deleted). Before an export Clew
  Trashes a MARKED folder of that name — never one the user made (the engine
  then copies nothing there and warns; `shared/export-figures.js#
  explainFiguresWarnings`, with the folder's name and mark, says it for
  a reader) — and never while another export it serves is there (a note's
  .tex and .html share one, a book's pages too). A book's go to
  `build/<master>-figures/`. Folders the engine left in vaults before are
  the user's files now, untouched. `smoke/export-cache-scenario.js`.
  The engine's warning for a Mermaid diagram a LaTeX export left out because
  mermaid-cli was not found ("install @mermaid-js/mermaid-cli to render
  mermaid for print", written for its own command line) is said for the host
  by `export-figures.js#explainMermaidWarning`, through explainFiguresWarnings'
  `platform` (export.js and export-book.js pass `process.platform`, Clew-iOS
  `ios`): on the iPad that such diagrams are left out there; on a desktop what
  mermaid-cli is, the npm line, and where Clew looks — /opt/homebrew/bin and
  /usr/local/bin, which `toolchainPath` adds to every export's PATH (measured
  2026-10-20: an app started with launchd's bare PATH found Homebrew's mmdc
  and drew the diagram), and the PATH it was started with (Windows: that
  alone). The diagram's name and a book's `<chapter>:<line>: ` are kept;
  `mmdc failed: …` passes unchanged. A test holds the words to the vendored
  mermaid.js, so a rewording upstream shows.
  **What draws an export's TikZ and MetaPost** (jmarkdown 21dee42, processFile
  `figureEngine`/`mpTikzDist`; `export-cache.js#figureEngineOptions`,
  `export.js#figureEngine`, spread into note and book exports alike): in a
  TRUSTED vault the app setting `exportFigureEngine` — `auto` (the
  default since step C, the owner's yes 2026-10-15: mp-tikz-wasm from
  `paths.mptikzAssets`, the preview's own
  build; the tools for a figure it cannot draw — a font it cannot resolve,
  or since jmarkdown c82d206 a file its bundles lack, siunitx say — warned
  with what came of it) or `external` (the installed
  lualatex/dvisvgm/mpost/mptopdf alone; no option passed; the default until
  then). A stored value counts only when the user CHOSE it
  (`export-cache.js#unpinFigureEngine`, `exportFigureEngineChosen` beside it,
  set by `settings-store.js#set` — the Settings page): every save writes
  every key (the store, `main/settings-store.js`, now apart from Electron and
  tested), so dev.9–11 wrote their default `external` into each settings file
  at the first vault opened, and that pin reads as the default. A
  RESTRICTED vault's exports are
  ALWAYS `wasm`, whatever the setting: the installed lualatex reads any file
  the user can (measured: `\input{<a file outside the vault>}` in a TikZ
  node drew its text into the export), the library's TeX sees no disk.
  Since jmarkdown c82d206 `wasm` never runs the tools on ANY path (no
  library, one that will not load, a call that throws): a figure the
  library did not draw is a `jmd-refused` marker in HTML — "[TiKZ figure not
  drawn]", "[MetaPost figure not drawn]", a reader's words in a quiet dashed
  box (jmarkdown 6bbc3bf), `data-jmd-refused="TiKZ"`/`"metapost"`; nothing in
  LaTeX — and a warning saying why;
  one it tried and failed keeps its error box. The REFUSING stand-ins for
  those four programs first on a restricted export worker's PATH
  (`export-cache.js#texRefusalDir`, `<userData>/restricted-export/no-tex/`;
  POSIX only — Windows finds .exe) are the second guard, each run logged in
  their `ran.log` (`smoke/export-figures-scenario.js`: `stand-ins-ran=0`).
  The marker reaches note and book HTML exports only — the reading view and
  a site export draw `@begin(TiKZ)` themselves. A PDF via LaTeX is the document's own TeX
  (TikZ is written natively into the .tex) typeset by the installed LaTeX —
  so a RESTRICTED vault gets NONE (the owner's decision 2026-10-15,
  `latex-engine.js#latexPdfRefusal`): a note's PDF via LaTeX, a book's and a
  chapter proof are refused BY NAME before anything is built (no save
  dialog, no build/), from the menu, the Book panel and `clew export --pdf`
  alike (`{ refused }` from exportNote/exportBook; a notice in the window,
  exit 1 from the command), pointing to the reading-view PDF or trusting the
  vault; its LaTeX and HTML exports stay (`smoke/latex-pdf-refusal-
  scenario.js`). In LaTeX only MetaPost changes (its PDFs); a
  library render is keyed apart from the tools' in the export cache, so a
  switch re-renders once. Where the two draw differently
  (`smoke/figure-engine-compare.sh`, measured 2026-10-11): a MetaPost SVG is
  px-sized (the preview's size; the tools' pt is 1.33×), so in HTML an
  UNSIZED MetaPost figure shows at ~74%, labels too (one the note sizes,
  `{width='45%'}`, is the same), and it honours `withpen` (the tools' SVG
  drew every stroke at 0.5); a TikZ box ~3% larger; MetaPost PDFs for LaTeX
  within 1 pt, so a PDF via LaTeX is the same to the eye. **A family a
  figure NAMES** (`\fontspec{Georgia}`) is handed over as the preview hands
  it (jmarkdown 97caa3e/9fb3d1c's processFile `figureFonts`, step C's
  follow-up, 2026-10-15): `engine/font-families.js#familyFiles` over the
  index main brings up to date before each export (`export.js#runWorker`,
  CLEW_FONT_INDEX → `export-worker.mjs`) — whole families, so Times New
  Roman's and Georgia's bold and italic, files of their own, are drawn by
  the built-in TeX (until then the engine's search by FILE NAME found the
  regular alone: a restricted export drew every face regular, a trusted one
  sent the figure to the tools); none (`[]`, the engine's final "none") for
  a family this machine lacks or one past 64 MB, as the preview gets none.
  Fonts only, never a tool: restricted vaults' exports have it too. One rule,
  re-exported by `system-fonts.js` for the preview. Clew's own figure fences (```tikz, ```latex, …)
  print as code in every note and book export — the engine draws only its
  own `@begin(TiKZ)`/`:::TiKZ`/`@begin(metapost)`.
  `smoke/export-figures-scenario.js`.
  **Build warnings** — the engine's, incl. its LaTeX-export lint
  (`latex-export [code]: …`, jmarkdown 0631c42, on EVERY build; `Silence
  warnings:` turns codes off) — ride on `EV_RENDER_DONE` and an export's
  result; `renderer/build-warnings.js` keeps them per note and says them
  quietly: a "⚠ N" in the status bar for the active note (reading view
  too), its tooltip grouped by code (`shared/build-warnings.js`), its
  click the list; an export with warnings says so in its notice
  (`smoke/build-warnings-scenario.js`).
- **Vault trust** (`docs/dev/frame-bridge.md` §4; the interim guard
  2026-09-30, the full design 2026-10-02 — owner's approval of phases 1–4).
  A vault's CODE — `.clew/scripts`, its own plugins (engine, preview and
  app surfaces), a note's inline `<script>`/handlers, dataviewjs, the Note
  API, and what a note makes the ENGINE run (script blocks, `Math.…`/
  `calc(…)`, `math.…(`, `function(…)` blocks, Mathematica, the `Load …`/
  `Extension …` header keys — the engine's `Run note code`, jmarkdown
  `note-code.js`) — runs only in a vault THIS DEVICE trusts, and each piece
  only where the DEVICE enabled it for that vault. `main/vault-trust.js`
  (electron-free, tested) keeps `<userData>/vault-trust.json` (version 2):
  per vault, keyed by the root's realpath with a {dev, ino, birth}
  fingerprint checked on every open (a different vault unpacked at a known
  path asks again and inherits nothing), `trusted`, `decided` and `enable`
  {scripts, plugins, noteApi, dataviewJs, network}. The vault's own
  vault-settings.json keys of those names (+ `network`) are only its
  REQUEST (`main/vault-requests.js`): shown by the prompt, copied by a yes,
  mirrored by Settings toggles so a shared vault keeps asking — never read
  as a grant. **Migration**: every vault known at the interim launch was
  trusted; the first sight of such a legacy entry copies its
  vault-settings enablements once, network ON (it had no CSP) — the owner's
  vaults see no change (dry run over a copy of the real store, 2026-10-02);
  the store's version 1 → 2 shows the one-time notice (never under
  CLEW_SMOKE unless `CLEW_SMOKE_TRUST_NOTICE`). The demo vault and a vault
  created from the welcome screen are trusted by construction (the demo
  with its own requests). `session.access` (`refreshAccess`, decided in
  `hooks.onOpen` BEFORE the render service's first config) is the one
  answer everything reads: protocol.js (vault scripts, plugin tags, the
  plugin namespaces, the CSP), render-service `setAccess` (Run note code,
  plugin engine surfaces, `CLEW_DATAVIEW_JS` — `'restricted'` makes the
  block refuse by name), export-site, `PLUGINS_LIST`, the Note API gate
  (`VAULT_ACCESS_GET`). **Plugins**: a VAULT plugin runs only when trusted
  and shadows a global one only then (`plugins.js#enabledPlugins(root,
  access)` — an access without `trusted` is untrusted); a GLOBAL plugin is
  the user's code and runs wherever enabled (§4.7). **The CSP**
  (`main/preview-csp.js`, a response HEADER on every note/block document
  and on vault HTML/SVG/XML): restricted → `script-src` Clew's own URL
  prefixes (`/__clew_preview__/`, `/__clew_assets__/`,
  `/__clew_plugin_file__/`) + `'wasm-unsafe-eval'` + the hashes of the
  inline scripts an EMPTY document renders with
  (`render-service#templateScriptHashes`, per config generation — today
  only the MathJax configuration), vault HTML `script-src 'none'`; and the
  network (§4.9) `connect-src 'self' blob: data:; form-action 'none';
  worker-src 'self' blob:` unless the vault is trusted WITH `network` — no
  CSP at all then, exactly as before. api.js (first in <head>) logs every
  violation as `clew-csp:` (Clew's own features must cause none) and, in a
  restricted document (`data-clew-restricted` on <html>), marks a refused
  script in place and reports it to the app page. **The chrome**
  (`renderer/trust-banner.js`, app page only): the PROMPT on the first open
  of an undecided vault that contains code (`main/vault-code.js#
  codeSummary` — scripts, its own plugins, notes with code, its requests;
  a vault with none never asks), the status-bar INDICATOR "Restricted ·
  Trust…" (`data-status-keep` survives the status bar's redraws), the
  one-time NOTICE. Settings → This vault: the trust switch and the device's
  enablements; Settings → Trusted vaults: revoke/trust/forget. **A trust
  change reloads the window** (and so do the scripts and network
  enablements): `session.askToReload` asks the close question first
  (office Save/Discard/Cancel, PDF flush) — a Cancel changes nothing;
  Keep restricted on an already-restricted vault does not reload. A
  scenario continues across that reload with `CLEW_SMOKE_SCRIPT_RELOADED`.
  Under CLEW_SMOKE the store writes nothing, so a fresh CLEW_USER_DATA opens
  every fixture restricted and UNDECIDED; the modal prompt is drawn there
  only with `CLEW_SMOKE_TRUST_PROMPT=1` (it would swallow other scenarios'
  input), the indicator always (a scenario that needs a KNOWN vault lists it
  under `recentVaults` in that userData's clew-settings.json —
  `smoke/README.md`).
- Per-vault render options live in `<vault>/.clew/vault-settings.json`
  (`jmarkdownProject: true` re-enables the engine's own-line `[[file.md]]`
  inclusion; `pandocCitations: true` turns on `[@key]`/`@key` — off by
  default because `@` is the directive sigil, so a bare `@word` in prose
  becomes a citation key). Changing them goes through `renderService.reconfigure()`,
  which rewrites the engine config, discards the warm standby worker (it
  imported the old config), and re-renders open previews.

## Conventions and gotchas

- **Editor ownership:** only `editorPool` creates/destroys the NOTE
  EditorViews; components adopt `entry.view.dom`. A code field that is not
  a note — the TeX fragment rows in settings — is
  `renderer/editor/mini-editor.js`, which owns its own view and whose
  CALLER must destroy it (the settings view does, on re-render and on
  disconnect); it borrows theme.js's highlighting and fence-languages.js'
  grammars, so a fragment is coloured exactly as the fence it lands in. The pool also owns dirty state,
  auto-save (1s debounce), a per-path EditorState cache (undo survives
  navigation; discarded when disk content diverges), and conflict state
  (the pool ignores echoes of its own saves via `lastWrittenText`).
  **Edit-conflict safety** (FEATURE-IDEAS #1, 2026-10-03; Clew-iOS's
  CONFLICT-SAFETY.md items 1–4): a note changed in two places never loses a
  version silently. MAIN remembers, per note, the mtime and a hash of what it
  last read or wrote (`main/write-guard.js`, the mtime from a FRESH stat after
  the atomic rename — a cached pre-write one gave Clew-iOS a false conflict
  on every second save); the pool's saves are GUARDED (`NOTE_WRITE {guard}`):
  over a version not seen — mtime moved AND the text neither what was seen
  nor what is written — nothing is written and the answer is `{conflict,
  disk}` (`force` overrides). Opt-in: other NOTE_WRITE callers cannot answer a
  refusal; `.clew/` and clewdata.json are never guarded. The pool then
  HOLDS (`#hold`): both versions to the note's history first
  (`HISTORY_KEEP` → `history.js#keepVersion`, whatever the interval or the
  history setting), auto-save paused, kind `save` (refused) or `disk` (a
  change arrived under unsaved edits — the old banner's case, through the
  same hold). The banner and `renderer/conflicts.js`'s sheet offer Keep mine
  (force) / Keep theirs (read AFRESH, so main has seen it — or the next save
  is refused) / Keep both ("Note (conflict YYYY-MM-DD).md") / Compare (a
  line diff); `resolveConflict` keeps the editor's text in history first,
  whatever is chosen. Dropbox's "Note (Name's conflicted copy …).md" beside a
  note gets a persistent notice → the same sheet (keep the note / the copy /
  both); git markers in a note's text get a notice only. The text helpers
  are `shared/conflict-text.js`, Clew-iOS's module, shared so they cannot
  drift. `smoke/conflicts-scenario.js`, `conflicts-typing-scenario.js`.
  **Opening is
  serialised** (2026-10-02, Clew-docs' repro): `open()` of a note already
  being opened WAITS for that open (`entry.opening`) — handing the entry
  back early left a host with no view (an empty pane) or with the old view
  and mode about to be replaced (live edit undrawn under a pressed live
  button); `setMode` compares against the state's OWN compartment
  (`liveStateField` present or not), not only `entry.mode`; and the pool
  emits `state-replaced` whenever it puts a new state in a view, on which
  the host showing it re-applies the tab's mode. Anything DEFERRED that
  reads a live-only field — a `requestMeasure` read/write, a listener, a DOM
  handler — reads it with `state.field(f, false)` and does nothing without
  it: CodeMirror runs a plugin's pending measures after the plugin's
  compartment has gone (`Sidenotes.read`'s "Field is not present").
- **A Meta Bind widget is one opaque piece of text in the editor**
  (`INPUT[…]`, `VIEW[…]`, `BUTTON[…]`; Clew-docs' finding 2026-12-01): the
  engine's tokenizer takes it whole before anything inside is read, so the
  editor's markdown tree has a `MetaBind` node (`jmd/meta-bind-parser.js`,
  like a code span) and the scanner claims the range (`metaBind`), both
  reading the engine's own rule from `engine/meta-bind-syntax.js`. Until
  then `INPUT[toggle:^motto]` drew as "INPUT[toggle:ᵐotto]" in live edit, a
  `_x` as a subscript, a `[[Note]]#prop` as a link, and source mode coloured
  the brackets as a link. One case is the engine's alone: right after a
  sub/superscript written with no space (`H_2INPUT[…]`) marked tries the
  tokenizer and takes a widget the editor reads as text.
  `tests/meta-bind-syntax.test.js`, `smoke/meta-bind-live-scenario.js`.
- **A directive's bracket is prose unless the engine says otherwise**:
  the engine lexes `@name[…]` as inline markdown except where the
  environment's mode is `verbatim`, or `custom` with a handler that takes
  the raw text. Those names are `jmarkdown-scan.js#LITERAL_DIRECTIVES`, where
  the scanner claims the bracket (no /italic/, nothing concealed — the
  owner's `@reveal[http://…/]` read `http:/localhost:8888prez…` in italics);
  a test holds the verbatim half to the vendored engine. In PROSE, since
  jmarkdown 3134543, /italic/ has flanking rules — no letter, digit, `:`
  `/` `.` `~` before the opening slash, no letter, digit or `/` after the
  closing one — so `and/or`, `1/2/3`, paths and URLs stay literal, and a
  bare http(s)/ftp/www/email URL is a link; the scanner mirrors the rule
  (a parity test runs it against the engine's tokenizer) and live edit
  draws bare URLs as links (`jmd/ftp-autolink.js` adds the scheme lezer
  lacks). One limit, in both: `see /tmp/ here` still italicises.
- **jmarkdown dialect facts:** sub/superscripts are TeX-style (`H_2O`,
  `x^2`, `x^{10}`) — `~x~` is strikethrough, `^x^` is not a thing. `*x*` is
  strong, `**x**` intense, `/x/` italic. Mermaid's native forms are
  `:::mermaid`/`@begin(mermaid)`; the ```mermaid fence works only because
  Clew's `obsidian-fences.js` adds it.
- **The colon directives are being retired** (`:::name … :::`, `::name[…]`,
  `:name[…]`; jmarkdown, the owner's decision 2026-10-10, three phases agreed
  with Clew-boss). Phase 1 (done): Clew WRITES none — every Insert reads
  `shared/format-spec.js#BLOCK_INSERTS`: `@begin(name)` … `@end(name)` for a
  name the engine knows, the generic container `@begin(<name>)` … `@end(name)`
  (the `<…>` sigil forces the element `<name>`, as `:::name` printed), `@today`
  (`tests/format-inserts.test.js`, `smoke/insert-forms-scenario.js`). A colon
  block is NOT always its `@begin` twin: for a name the engine numbers
  (theorem family, proof, figure, table, equation) `:::x` is a bare,
  unnumbered `<x>` that drops its caption, `@begin(x)` the numbered
  environment — so "Insert environment…" now gives Theorem 1. The sigils never
  change a known name (`@begin(<figure>)` is Figure 1), and numbering.js /
  note-metadata.js read them as the engine does. Everything still READS colon
  forms until the deletion (phase 3, in lockstep with jmarkdown and Clew-iOS,
  on the owner's date). Do not add a writer of colon forms.
  Phase 2 (done 2026-10-11): **File → Convert Colon Directives…**
  (`vault:convert-colons`) runs the engine's converter
  (`#jmarkdown/colon-to-at.js`) as a DRY RUN and shows a sheet — never
  automatic. `shared/colon-conversion.js` (pure, iOS-shareable) is a note's
  plan: `same` converts by default, `changes-output` rows are unticked with
  their why and @ form, what the converter leaves keeps its reason, `prose`
  is never shown (not even a count — Meta Bind fields, Kanban comments; a
  debug log under `CLEW_COLON_DEBUG`). A note that loads directives (header
  `Load directives`, a folder's — its own up to the root — or the global
  `.jmarkdown/config.json` `Directives`/`Optionals`) passes every colon name
  as `customDirectives`: all needs-you, "Convert anyway" per row. What is
  written is the converter again with `keep` (a row is a LINE — keep works by
  line), checked against the plan; CRLF given back; mixed endings or non-UTF-8
  refused by name. `main/colon-conversion.js`: apply in two passes — check
  each note's hash against its dry run (changed → not written, planned and
  offered again), back it up into `<userData>/colon-conversion/<vault>/
  <time>/` with a manifest and keep it in history, THEN the atomic writes
  (`vault.js#writeNoteAsync`, fsync off the main thread — on APFS a file
  created while fsyncs were in flight held main 270 ms, hence the passes),
  each note read again just before; a note open in an editor is changed
  there as a transaction (the renderer, then `COLON_FINISH`). Undo
  (`vault:undo-colon-conversion`, or the result's button) restores byte for
  byte every note still exactly as written and names the rest.
  `smoke/colon-convert-scenario.js` (+ `make-colon-vault.mjs`): the round
  trip and the 5k cost. A folded list's note folds go into a div of their
  own (`.clew-colon-rows`), never straight into its `<details>`: in WebKit
  each append into a laid-out `<details>` of thousands cost 6–9 ms and its
  relayout 20–42 ms — the 4,001-note list filled for a minute on an iPad,
  168 ms wrapped (Clew-iOS, 2026-10-15); the folds carry no
  `content-visibility` (it hid an off-screen fold from WebKit's find and
  cost Chromium's scroll more than it saved the fill). `smoke/colon-list-
  scenario.js`.
- **Engine embedding gotchas:** never emit `data-target` attributes in
  extension output — the engine's sources-and-targets post-pass deletes such
  elements (Clew uses `data-href`). The engine's bib indexer splits `.bib`
  entries on blank lines. The engine's inline CSS assumes a light page;
  `src/engine/preview.css` carries the dark-theme overrides (alerts,
  highlights, TikZ/MetaPost plates).
- **⌥⌘E writes an environment whose name is typed once** (`format:begin-
  end`, `editor/env-insert.js`, the owner's ask 2026-11-26; Format → Block,
  the toolbar's Block popover, the `//` menu): `@begin()`, an indented empty
  line and `@end()` — on the cursor's line if blank, else after it, never
  splitting a line — or around the selected lines, each indented a step (the
  editor's indent unit; the engine dedents a body). Then a NAME FIELD: both
  names highlighted, the cursor in the opener's, every edit there copied into
  the closer by a transactionFilter in the same transaction (one undo step),
  the closer the BARE name (`<aside>` → `aside`); Enter or Tab ends it on the
  body line, Esc where it is, and moving out or an edit elsewhere ends it.
  It starts with the last name given in the window, selected; with none, `@begin()` is drawn as written (`jmarkdown-scan.js`: an opener holding no name is no environment and never the bare directive "begin" — a chip, its `@` hidden, until 2026-11-27). Its keys sit at
  `Prec.highest` and decline whenever no field is open (or a completion is).
  Live edit needs nothing extra: an environment is revealed whole while the
  cursor is in its opener. `smoke/env-insert-scenario.js`.
- **In live edit an environment's two names are edited as one**
  (`editor/env-link.js`, the owner's ask 2026-11-27: "that would prevent it
  from ever generating a syntax error"; VS Code's linked editing of an HTML
  tag pair): while the cursor is in the name of an `@begin(…)` or an
  `@end(…)` the scanner pairs, `envLinkField` holds both names' ranges, and
  a transactionFilter makes every typed or deleted change in one in the
  other, in the same transaction (one undo step). The link holds while the
  cursor stays in the name — a name backspaced away and typed anew, or one
  the engine would not take yet, stays linked — and goes when it leaves, or
  when a bracket or line break enters a name. Sigils stay as written. Only
  the user's typing and deleting (`input`/`delete` user events): undo, redo
  and programmatic changes are left alone, and so is ⌥⌘E's own name field,
  which copies its edits itself — CodeMirror runs transaction filters last
  to first, and the explicit stand-aside keeps either order safe. Live edit
  ONLY (`live/index.js`'s list): the owner asked for it "in live-edit mode"
  and said no to source mode (2026-11-27, "No to linked editing in source
  code") — do not register it in `editor.js`. `smoke/env-link-scenario.js`.
- **`{{name}}` shows its value in live edit** (the owner's ask 2026-11-28;
  reading view and every export always substituted it — jmarkdown's
  `moustache` rule, the header's value for the name exactly as written):
  `live/header-vars.js` reads the header AS THE ENGINE DOES — Clew's fenced
  header, a key `^[-a-zA-Z0-9 ]+:` (no underscore: `my_var:` is a line of
  the previous value), a value its line's rest plus every non-blank line
  after, as written, a key twice run together — held to the real engine by
  `tests/header-vars.test.js`; the engine's `in` lookup also finds Object's
  own names (`{{constructor}}` prints a function there), which the mirror
  does not copy. The model gives each `mustache` record `raw` and `value`;
  `inline-layer.js#varChip` draws the value (its text as a browser shows the
  HTML the engine puts in) on a chip in the note's face, a name the header
  does not set as `{{name}}` in the danger colour (a typo, most likely), and
  the engine's own markers (`TOC`, `LOF`, …) by name. A header key is
  substituted before `{{TOC}}` is a table of contents. `smoke/live-vars-scenario.js`.
- **Paragraphs are spaced or indented** (the owner's choice 2026-11-28,
  after mock-ups of both; setting `readingParagraphs`, `spaced` by default |
  `indented`, Settings → Reading → "Paragraphs"): reading view, the
  reading-view PDF and live edit. Every host of a note's rendering sends the
  ONE `theme` message (`renderer/lib/preview-look.js#themeMessage`: theme
  and paragraphs; print-pdf.js's own from main), the client puts
  `data-paragraphs` on <html>, and preview.css's `:where()`-weak rules set the
  book style: no paragraph gaps, a paragraph indented 1.5em when it follows
  another or a quote, never after a heading, a list, another block or a
  displayed equation, nor a display's own (the engine writes a display as a
  paragraph of its own whatever the blank lines, so "the sentence goes on"
  is the default). Live edit indents the same lines (`live/paragraph-
  indents.js`, from the parser's tree; `le-para-indent`, redrawn by
  `pool.rebuildLive` on a change) and keeps its blank lines — they are lines
  one types on. **A quote inside its paragraph** (the owner's report: a line
  after a quote with no `>` was drawn inside it — CommonMark's lazy
  continuation): jmarkdown 8ce758d's `Joined quotes` (the engine's default
  since dc93be9, 2026-12-01 — off before; Clew sets
  it true in render-service's generated config and `export-config.js#
  configureExportBuild`, a note's header still able to say false) ends a
  quote at its first line without `>` (`^ {0,3}>`) and marks a quote or
  callout with no blank line between it and a paragraph `jmd-joined-before`/
  `-after`, the text after it `p.jmd-continued`; LaTeX writes no blank lines
  there, so the paragraph goes on unindented. preview.css sets a joined
  quote half a line from its text (spaced) and never indents a continuation;
  the editor's markdown tree ends a quote where the engine does
  (`jmd/joined-quotes.js`, an `endLeaf` rule: a leaf block inside a quote
  ends at a line carrying fewer `>` than the quotes around it — lezer's
  CommonMark read it as the quote's lazy continuation, and source mode and
  live edit drew the text after a quote in the quote's colour until
  2026-11-30, the owner's report; lezer still continues a quote on a `>`
  four spaces in, and a note's own `Joined quotes: false` is not read),
  so live edit draws the continuation as prose and never indents it, and,
  after a CALLOUT whose last line has no `>`, indents the next
  paragraph as reading view does (it follows p.jmd-continued). The demo
  vault's site export was byte-identical across the sync with the key off
  and with it on (it has no joined quote). `tests/paragraph-indents.test.js`
  holds live edit to reading view's rule over the real engine's HTML with
  the key on; `smoke/paragraphs-scenario.js` measures both views and the PDF,
  switched live, and the joined quote's gaps; `tests/joined-quotes.test.js` holds each line's
  quotes to the engine's, `smoke/joined-quote-scenario.js` the colours.
- **Spell checking is the platform's** (the owner's ask 2026-11-28; setting
  `spellcheck`, on by default, Settings → Editor → "Check spelling"):
  CodeMirror turns the browser's checker off on its editing surface, and
  `editor/spellcheck.js` turns it back on in the note editor (source and
  live) and a live-edit table cell, and marks what is not prose
  `spellcheck="false"` in the drawn part of a note — `editor/spell-ranges.js`
  (pure, held to the real scanner and parser: code, maths, citations, link
  targets and URLs, tags, directives' names and literal brackets, a Meta
  Bind widget (its `MetaBind` node; one still being typed, with no closing
  bracket, is no widget yet and is checked), the front
  matter, HTML, TeX and other injected bodies; a scanner face is NOT prose
  unless listed as prose, so a new one goes unchecked rather than
  underlined). Over live edit's 500 KB nothing is checked. The checker is macOS's own on a Mac (the system's languages, nothing
  downloaded), Hunspell on Windows and Linux, whose dictionaries Chromium
  fetches from Google's servers the first time a language is used (the
  owner's choice, Electron's default; nothing typed is sent) — languages from
  `spellcheckLanguages`, else the system's first (`main/spell-menu.js#
  spellLanguages`; the row shows only where SPELL_INFO's `chooseLanguages`
  says so). Electron draws no context menu: `main/spellcheck.js` gives an
  editable place one (`spell-menu.js#editMenuItems`: suggestions, Learn
  Spelling — "Add to Dictionary" off the Mac —, Cut, Copy, Paste, Select
  All); where the page takes the right-click itself (a live-edit table
  cell not being edited, the explorer, a tab) Electron fires nothing. The
  iPad's WKWebView reads the same attributes and draws its own suggestions:
  the editor's half is shared, the host's is the desktop's alone. A hidden
  window checks only the paragraph typed in (Chromium checks the rest when
  idle, which a hidden window never is), so `smoke/spellcheck-scenario.js`
  types on each line it right-clicks; Electron's `spellcheckEnabled` reads
  false even while words are marked (measured, Electron 43).
- **Autocorrect is Clew's, by the same checker** (the owner's ask
  2026-11-29; setting `autocorrect`, OFF by default, Settings → Editor →
  "Correct spelling automatically", needing `spellcheck`): Chromium has no
  autocorrect on the desktop (the `autocorrect` attribute reaches only a
  phone's or tablet's keyboard), so `editor/autocorrect.js` asks the host's
  checker — `window.clew.spelling` (`misspelled`, `suggestions`: the
  preload's, `webFrame.isWordMisspelled`/`getWordSuggestions`, synchronous;
  5–15 ms for a misspelt word on macOS, under 2 ms for a correct one,
  measured) — when a typed space or newline finishes a word in prose
  (spell-ranges.js's rule, as for the underlines), looking back past its
  punctuation ("word." "word),") — never AT the punctuation: at a `.` or `:`
  nothing yet shows a file name, a domain or a path, and until the fix
  "editro.js", "exmaple.com" and "src/renderer/editro.js" were rewritten
  (Clew-boss's catch, 2026-11-29); at the space after one, the word before it
  is "js", after a `.` — and puts in its FIRST suggestion where `editor/autocorrect-rules.js` (pure) allows:
  one edit away (a letter changed, added or dropped, or two neighbours
  swapped), the first letter kept unless the first two are the swapped pair
  — macOS's first guess for "jmarkdown" is "markdown" —, three letters or
  more, lower case or capitalised only at a sentence's start (a hard-wrapped
  line goes on with the sentence), never after `\ @ # ^ _ $ & . :` or a
  digit, nor after a `/` that follows anything but a space or an opening
  mark (`src/word`, `//host/path`, `~/x`; ` /italic/` is prose), nor inside a code span, `$…`, `{…`, `[[…` or `<…` still being
  typed. Not on paste, completion, composition or several cursors. The
  correction is its own undo step (`isolateHistory`: ⌘Z undoes it alone,
  and an edit touching the word after it — ⌥⌫ — is never joined to it);
  Backspace straight after it (nothing typed, the cursor not moved) puts
  back what was typed, and that word —
  or one whose correction ⌘Z undid — is left alone for the rest of the
  session (per window). A table cell's corrections reach the note's history
  isolated too (table-cell-editor.js's forwarder carries the annotation).
  A host with no checker to ask (Clew-iOS's) gets `autocorrect="on"`, and
  its keyboard does the rest — on or off the moment the setting changes
  (`autocorrect.js#SettingWatch`, iPad item (c), Clew-iOS's shape; on the
  Mac nothing is dispatched). `tests/autocorrect.test.js` (its checker a
  stand-in holding macOS's answers), `smoke/autocorrect-scenario.js`.
- **Markdown tables are editable** (`editor/tables.js`): Tab/Shift-Tab walk
  the cells, Enter walks the rows, both adding a row at the end, and the
  table reflows so the pipes line up. Registered with `Prec.high` so Tab
  reaches a table before `indentWithTab` — every handler returns false
  outside a table, which hands the key back. Parsing/formatting are pure
  functions (unit-tested); only the keymap touches CodeMirror.
- **Settings is a sidebar of pages** (`components/views/clew-settings-view.js`;
  the owner's ask 2026-11-29, built after mock-ups of it: one page had grown
  to 13 sections, Appearance alone some 20 rows): General, Editor, Live
  edit, Reading, Export & PDF (TeX fragments and the PDF viewer's fonts
  there too), Files & Diary, Callouts, Office documents, Shell, Hotkeys;
  then, under "This vault", the vault's page (named after it) and Trusted
  vaults. A page is a title, a line saying what it holds, and its settings
  under headings (a page of one section shows that section's heading
  nowhere). The page showing is `settings-page.js`'s (kept for the window,
  and in the page's localStorage across launches; General without it);
  `actions.openSettings(page)` opens at a page by its id — the trust
  notice's "Trusted vaults…" and an app's "can edit notes" indicator
  (`'vault'`) do. The search box above the pages FILTERS them all
  (`settings-search.js`, pure): a setting shows when its label, its values'
  names or its hints hold every word typed, a group whole when its heading
  or its page's name does; each group under "Page › Group", the sidebar
  counting each page's and dimming the rest, no page selected; the words
  painted by the CSS Custom Highlight API (`::highlight(clew-settings-
  match)`, no text rewritten); the Hotkeys page's commands by name. Esc
  clears it; a page clicked ends it. A setting's place is named in other
  text as "Settings → Page → …" (`shared/latex-engine-setting.js` names the
  LaTeX engine's once, held to the view's source by tests/latex-engine.
  test.js). A scenario that clicks or measures a row opens its page first
  (`openSettings('editor')`): another page's rows are in the DOM but not
  drawn. `smoke/settings-nav-scenario.js`. The page list is
  `settings-pages.js#settingsPages` (pure), and a host WITHOUT a part of
  Clew says so — `window.clew.host.lacks` (`lib/host.js#hostLacks`:
  'office', 'shell', 'updates', 'pdf-fonts'; the desktop's preload names
  none, Clew-iOS's shim what the iPad has not) — and gets no page, group
  or words for it: no Office documents or Shell page, no Updates or PDF
  viewer group, General's and Export & PDF's lines without them; the
  Spelling and autocorrect hints are the host's too (`lib/spell-hint.js`:
  iPadOS's checker and the keyboard's corrector on a touch-first host —
  the owner's "(A) Show it, off", 2026-12-01). Clew-iOS patched all this into its build until
  2026-12-02. A change to the view is checked on the Mac by
  `smoke/settings-dump-scenario.js`, every page word for word before and
  after.
- **Commands + keybindings** live in `commands/registry.js` + `builtin.js`
  (CM chord notation). Add shortcuts as commands — never ad-hoc keydown
  listeners — so the palette, the settings hotkey editor, and the native
  menu see them. The menu (`src/main/menu.js`) dispatches command ids over
  `EV_MENU_COMMAND`; `commands/menu-bridge.js` pushes context + the
  effective keymap back over `MENU_STATE` (accelerators are display-only —
  `registerAccelerator: false` — the renderer dispatcher owns every chord).
  The dispatcher listens in the capture phase on window, so an app chord
  beats CodeMirror, canvas and a focused terminal alike; anything that
  RECORDS keys (the Settings hotkey editor) goes through
  `registry.js#recordKeys`, which hands it every key while the dispatcher
  stands aside — a listener of its own came second, after the command the
  chord was bound to. ⌘1–⌘8 go to that tab of the current pane, ⌘9 to its
  last (owner's choice 2026-10-01; Go > Tab). Ctrl-L on a Mac puts the
  cursor's line in the middle of the pane (`editor:recenter`, Emacs's C-l;
  the owner's ask 2026-11-29 — CodeMirror's own Ctrl-L selected the line);
  off the Mac Ctrl-L is Mod-L, Toggle task's, so there it has no default key
  (`smoke/recenter-scenario.js`).
- **Cmd+W is the renderer's** (close tab): no `role: 'close'` in the menu.
- **Panes are moved, never re-appended** (`clew-workspace.js#place`,
  2026-10-02): a layout change touches only the panes whose place changed,
  and those go by `moveBefore` (Chromium's state-preserving move: frames do
  not reload, focus and scroll stay; components get
  `connectedMoveCallback`, defined on ClewElement and the editor toolbar, in
  place of a disconnect). Placement is top-down and leftovers are removed
  only after the pass, so a pane going into a new split is never detached
  on the way. Until then clew-split rebuilt its resizers on every sync, so
  EVERY layout change re-appended EVERY pane: a mode switch in one pane
  reloaded the others' frames, dropped toolbars and jumped a pane's scroll
  (`smoke/split-stability-scenario.js` has the numbers). A custom element
  that can live in a pane and has connect/disconnect work defines
  `connectedMoveCallback`.
- Editor↔preview scroll sync runs over `preview/scroll-sync.js` (bus +
  per-side suppressors). Emit only on user scroll; `suppress()` before any
  programmatic scroll.
- **Obsidian's Excalidraw PLUGIN is AGPL-3.0** (its LICENSE file; its
  package.json says MIT, which is stale — the file governs). Its code must
  never enter this GPL-3.0 tree. Compatibility is achieved by implementing
  the on-disk FORMAT, which is not copyrightable, and verifying behaviour
  against real files — never by lifting source. `@excalidraw/excalidraw`
  itself is MIT and is embedded normally.
- Obsidian compatibility is a hard constraint: never write into
  `.obsidian/`, keep `[[wikilink]]` semantics Obsidian-shaped, `.md` files
  stay `.md`. Clew state lives in `.clew/` (gitignored).
- **The compat line is DRAWN (owner's decision, 2026-08-26): formats are
  owned, behaviors are not chased.** Everything an Obsidian vault puts in
  files renders or refuses BY NAME (Dataview/dataviewjs, Bases incl. maps,
  Kanban boards, the Tasks dialect, Excalidraw incl. images, Charts,
  admonitions, core `query` search embeds, Meta Bind widgets,
  `obsidian://` links). Do NOT add compat features beyond this on your own
  judgment — a real vault plus a real user hitting a named refusal is what
  reopens the question, and nothing else does. The extension story for the
  rest is the code itself: vault plugins, vault scripts, patches
  (`Guide/Obsidian Compatibility.md` in the demo vault is the public
  statement of this).
- **Symlinks are supported** (unlike Obsidian): every vault walk (tree,
  indexer, canvas-rename, bib scan) goes through `src/main/fs-utils.js` —
  `direntKind` follows links, `walkGuard`/`shouldRecurse` realpath-dedupe
  against cycles. New walks MUST use these helpers, not bare
  `entry.isFile()/isDirectory()` (dirents answer false for symlinks).
  In-vault links may point outside the vault by design; chokidar follows
  links by default, so watching just works. **But only in a vault this
  device TRUSTS** (the symlink check, 2026-10-03 — Clew-iOS found its
  preview scheme serving the app's own preferences through a link in a
  vault): in a RESTRICTED vault a path is the vault's only when its
  REALPATH lies inside the root's realpath (`engine/vault-bounds.js#
  insideByRealpath`; missing or dangling counts as outside — a lexical
  check passes a link). `vaults.resolve()` refuses such a path (code
  `ELEAVES`; protocol.js answers 403 `X-Clew-Refused: leaves-vault`), the
  tree walk and the watcher skip it, the indexer (`restricted`) skips it —
  so search, backlinks and apps' queries never name it — and so do the .bib
  scan, the canvas rename walk and site export. The render worker learns it
  from `CLEW_VAULT_RESTRICTED` (`withinVault`): wikilinks.js resolves
  nothing outside and an embed of it says "this link leaves the vault…" in
  place; vault-model.js, query-fences.js and the map fences skip it. The
  vault learns its state BEFORE its first walk (`hooks.isRestricted`), and a
  trust change re-walks (session.refreshAccess). The owner's vaults depend
  on outside links (bibliographies, slide libraries, PDFs) and are trusted:
  unchanged.
- Some engine changes may belong upstream in the jmarkdown repo, but not
  all: syntax Clew needs (wikilinks, `![[Note]]` embeds, …) stays a Clew
  extension in `src/engine/`, and whether a change goes upstream is the
  owner's call, case by case.
