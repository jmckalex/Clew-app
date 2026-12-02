// Clew — an Obsidian-style note app built on the jmarkdown engine.
// Copyright © 2026 J. McKenzie Alexander <jmckalex@gmail.com> · https://jmckalex.org
//
// This file is part of Clew, free software released under the GNU General
// Public License, version 3 or later. Clew is distributed in the hope that it
// will be useful, but WITHOUT ANY WARRANTY. See LICENSE at the repository
// root, or <https://www.gnu.org/licenses/>.
//
// SPDX-License-Identifier: GPL-3.0-or-later

// What Settings → Editor → "Check spelling" says under its switch: whose
// checker marks the words, where its languages are chosen, how a marked
// word's suggestions are reached — the host's, so the host says which it is.
// An iPad's web view reports its platform as "MacIntel", so the platform
// alone named macOS's System Settings and its right-click menu there:
// lib/host.js#touchFirst tells the iPad apart (Clew-iOS patched this hint in
// its build until 2026-12-02). Pure — tests/spell-hint.test.js.

const NOT_CHECKED = 'Code, maths, citations, link targets, directives and the front matter are not checked.';

/**
 * @param {{ touchFirst: boolean, mac: boolean }} host - a touch-first host
 *   (the iPad), else a Mac or not
 * @returns {string}
 */
export function spellHint({ touchFirst, mac }) {
	if (touchFirst) {
		// iPadOS's checker draws its own suggestions; how they are reached is
		// the device's to show, so the hint does not say.
		return `iPadOS’s own spell checker, in the languages of your keyboards. ${NOT_CHECKED}`;
	}
	if (mac) {
		return 'macOS’s own spell checker, in the languages chosen in System Settings → Keyboard → Text Input. '
			+ `Right-click a marked word for suggestions or Learn Spelling. ${NOT_CHECKED}`;
	}
	return `Right-click a marked word for suggestions or Add to Dictionary. ${NOT_CHECKED} `
		+ 'The dictionaries are downloaded from Google’s servers the first time a language is used; nothing you type is sent.';
}
