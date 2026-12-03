// Theme.js — the look of the interface drawn by the Babylon GUI layer (UIGui.js), decision #142
// (2026-12-02): thin Nordic minimalism. Bone-white lines, glyphs and letters over the dark world,
// one muted red for danger and hunger. No plates, outlines or shadows: state is told by brightness,
// a thin line or a mark, not by a fill. Numbers live in Constants.js (UI_GUI_*).
//
// The records of UILayout.js keep the geometry (the editor still moves them); the theme replaces
// their colors. A record's role (UI_THEME.role) decides how its kind is drawn.

/** @satisfies {Record<string, any>} */
const UI_THEME = {
    BRAND: '#f0dcb4',              // Hungerdeep wordmark and main menu navigation
    BONE: '#e8e4da',
    RED: '#b5463c',
    INK: '#0b0a09',
    HEAD_FONT: '"Cormorant SC", "Cormorant", Georgia, serif',
    TEXT_FONT: 'Ysabeau, "Segoe UI", sans-serif',
    HEAD_SIZE: 22,                 // px: a text this size or larger is a heading (HEAD_FONT)

    // Containers drawn by the GUI layer; everything nested in them goes with them. The rest of
    // the HUD stays on the old DOM layer of UI.js until its scene is moved over. The start menu
    // keeps its room, music and logo (menuDim, HungerMenuScene): only its buttons (menuNav) are here.
    ROOTS: ['brawlHud', 'menuNav'],
    // Containers whose buttons the arrows walk through (Enter and Space press the chosen one).
    NAV: ['menuNav'],

    // A narrow or upright screen (width / height up to this, the same as the menu's CSS in
    // index.html, max-aspect-ratio 11/10): these fields replace the record's. The menu goes to the
    // bottom center under the logo, with bigger buttons for a finger.
    COMPACT_ASPECT: 1.1,
    COMPACT: {
        menuNav: { anchor: 'bottom-center', x: 0, y: 40, w: 320, h: 208 },
        menuContinue: { anchor: 'bottom-center', y: 162, w: 320, h: 46, fontSize: 22 },
        menuNew: { anchor: 'bottom-center', y: 108, w: 320, h: 46, fontSize: 22 },
        menuSettings: { anchor: 'bottom-center', y: 54, w: 320, h: 46, fontSize: 22 },
        menuExit: { anchor: 'bottom-center', y: 0, w: 320, h: 46, fontSize: 22 },
    },

    /**
     * What a record is, for the theme.
     *   dim — a full-screen shade, kept dark; hurt — the red flash of a blow;
     *   select — a chosen option (drawn as an underline); danger — what the foe aims at (a red mark);
     *   plate — a panel that only groups things (drawn as nothing); cell — a slot inside a window;
     *   primary — the main button of a screen; '' — the plain kind.
     * @param {UIRecord} def
     */
    role(def) {
        const id = String(def.id || '');
        if (def.kind === 'panel') {
            if (/Sel$|Use$/.test(id)) return 'select';
            if (/Foe$/.test(id)) return 'danger';
            if (/Hurt$/.test(id)) return 'hurt';
            const full = def.stretch === 'both';
            if (full) return def.fill ? 'dim' : 'plate';
            return this.parentIsRoot(def) ? 'plate' : (def.fill ? 'cell' : 'plate');
        }
        if (def.kind === 'button') return this.bright(def.fill) > 0.45 || /Finish$|Commit$/.test(id) ? 'primary' : '';
        return '';
    },

    // A panel straight inside a GUI root or a full-screen shade — a group, not a slot.
    parentIsRoot(def) {
        return !def.parent || this.ROOTS.includes(def.parent) || /Dim$|Shade$/.test(def.parent);
    },

    // '#rrggbb' -> 0..1 lightness; '' -> 0.
    bright(hex) {
        const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
        if (!m) return 0;
        const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
        return (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
    },

    // Is the color a warning red (blood, the Seal, damage)?
    isRed(hex) {
        const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
        if (!m) return false;
        const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
        return r > 120 && r > g * 1.6 && r > b * 1.6;
    },

    // The record's text color -> the theme: red stays red, the rest is bone with the record's
    // emphasis kept as brightness (a bright label stays bright, a dim hint stays dim).
    ink(hex) {
        if (this.isRed(hex)) return { color: this.RED, alpha: 1 };
        const l = this.bright(hex);
        return { color: this.BONE, alpha: l >= 0.75 ? 1 : l >= 0.55 ? 0.82 : 0.6 };
    },
};
