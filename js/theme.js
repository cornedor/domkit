// Themes are CSS variable sets (css/themes.css) picked with data-theme on <html>.
// `auto` follows prefers-color-scheme. The accent and density are overrides.
//
// theme.start() applies what this browser picked; before the first paint js/boot.js does, which is a plain script.
// Picks are in localStorage under host.storage; theme.attach(store) keeps them in a store of the page's too.
// Names are asked for when they are read, so a language set later counts.
const read = v => (typeof v === 'function' ? v() : v);
const preset = (id, group, name) => ({ id, get group() { return read(group); }, get name() { return read(name); } });
export const presets = [
  preset('auto', () => T('Basic'), () => T('System')),
  preset('light', () => T('Basic'), () => T('Light')),
  preset('dark', () => T('Basic'), () => T('Dark')),
  preset('mono', () => T('Basic'), () => T('Mono')),
  preset('nord', () => T('More dark'), 'Nord'),
  preset('dracula', () => T('More dark'), 'Dracula'),
  preset('monokai', () => T('More dark'), 'Monokai'),
  preset('gruvbox', 'Gruvbox', 'Gruvbox'),
  preset('gruvbox-light', 'Gruvbox', 'Gruvbox Light'),
  preset('solarized-dark', 'Solarized', 'Solarized Dark'),
  preset('solarized-light', 'Solarized', 'Solarized Light'),
  preset('tokyonight', 'Tokyo Night', 'Tokyo Night'),
  preset('tokyonight-storm', 'Tokyo Night', 'Tokyo Night Storm'),
  preset('tokyonight-day', 'Tokyo Night', 'Tokyo Night Day'),
  preset('catppuccin', 'Catppuccin', 'Catppuccin Mocha'),
  preset('catppuccin-macchiato', 'Catppuccin', 'Catppuccin Macchiato'),
  preset('catppuccin-frappe', 'Catppuccin', 'Catppuccin Frappé'),
  preset('catppuccin-latte', 'Catppuccin', 'Catppuccin Latte'),
  preset('rosepine', 'Rosé Pine', 'Rosé Pine'),
  preset('rosepine-moon', 'Rosé Pine', 'Rosé Pine Moon'),
  preset('rosepine-dawn', 'Rosé Pine', 'Rosé Pine Dawn'),
  preset('kanagawa', 'Kanagawa', 'Kanagawa Wave'),
  preset('kanagawa-dragon', 'Kanagawa', 'Kanagawa Dragon'),
  preset('kanagawa-lotus', 'Kanagawa', 'Kanagawa Lotus'),
  preset('onedark', 'One', 'One Dark'),
  preset('onelight', 'One', 'One Light'),
  preset('emico', 'Emico', 'Emico'),
  preset('emico-light', 'Emico', 'Emico Light'),
];
export const accents = ['#5b8def', '#e5484d', '#f76b15', '#e0a100', '#30a46c', '#12a594', '#8e4ec6', '#d6409f'];
import { changing, changed } from './metrics.js';
import { host, T } from './host.js';
const root = document.documentElement;
const get = (k, d) => { try { return localStorage.getItem(host.storage + k) || d; } catch (e) { return d; } };
const local = (k, v) => { try { v == null ? localStorage.removeItem(host.storage + k) : localStorage.setItem(host.storage + k, v); } catch (e) { /* ignore */ } };
// The picks below follow the user across browsers once a store is attached, as theme.<key>.
const SYNCED = ['theme', 'accent', 'density', 'fs', 'motion', 'custom'];
let prefs = null; // the store once attached: {data: {key: value}, set(key, value)}
const set = (k, v) => { local(k, v); if (prefs && SYNCED.includes(k)) prefs.set('theme.' + k, v == null ? '' : v); };

// The page's own preset and accent (setDefault) count until this browser picks; kept for boot.js.
const dflt = () => get('theme-default', 'auto');
const apply = id => { if (id === 'auto') delete root.dataset.theme; else root.dataset.theme = id; };
const paintAccent = c => { if (c) root.style.setProperty('--accent', c); else root.style.removeProperty('--accent'); };

export const theme = {
  presets, accents,
  // solarized was the light one before the dark variant came. One that is gone is the default.
  get current() {
    for (let t of [get('theme', ''), dflt()]) {
      if (t === 'solarized') t = 'solarized-light';
      if (presets.some(p => p.id === t)) return t;
    }
    return 'auto';
  },
  get accent() { return get('accent', ''); },
  get density() { return get('density', 'normal'); },
  set(id) { apply(id); set('theme', id === dflt() ? null : id); },
  setAccent(c) { paintAccent(c || get('accent-default', '')); set('accent', c || null); },
  // setDefault({preset, accent}): what the page has set for who picked nothing.
  setDefault(t) {
    const p = t && presets.some(x => x.id === t.preset) ? t.preset : '', a = t && /^#[0-9a-f]{3,8}$/i.test(t.accent || '') ? t.accent : '';
    local('theme-default', p || null); local('accent-default', a || null);
    apply(theme.current);
    if (!theme.accent) paintAccent(a);
  },
  setDensity(d) { changing(); root.dataset.density = d; set('density', d === 'normal' ? null : d); changed('density'); },
  // On to the next preset; returns its id.
  next() { const i = presets.findIndex(p => p.id === theme.current); theme.set(presets[(i + 1) % presets.length].id); return theme.current; },
};

// ---- display extras: font size, reduced motion, custom token overrides
const TOKENS = ['bg', 'bg-2', 'bg-3', 'fg', 'fg-2', 'border', 'accent', 'ok', 'warn', 'err'];
let customKeys = [];
const motionCss = document.createElement('style');
motionCss.textContent = ':root[data-motion="reduce"] *, :root[data-motion="reduce"] *::before, :root[data-motion="reduce"] *::after { animation: none !important; transition: none !important; }';
document.head.append(motionCss);
// defineProperties, not assign: assign would freeze the getters' values at load.
Object.defineProperties(theme, Object.getOwnPropertyDescriptors({
  get fontSize() { return Number(get('fs', '')) || 0; },
  setFontSize(px) { changing(); if (px) root.style.setProperty('--fs', px + 'px'); else root.style.removeProperty('--fs'); set('fs', px ? String(px) : null); changed('fontsize'); },
  // The size in use right now (px), whatever set it: the setting, the density or the phone breakpoint.
  get effectiveFontSize() { return parseFloat(getComputedStyle(root).fontSize) || 14; },
  get motion() { return get('motion', 'auto'); },
  setMotion(m) { if (m === 'reduce') root.dataset.motion = 'reduce'; else delete root.dataset.motion; set('motion', m === 'reduce' ? 'reduce' : null); },
  // Custom overrides: {'--bg': '#000', …}; anything not starting with "--" is ignored.
  get custom() { try { return JSON.parse(get('custom', '{}')) || {}; } catch (e) { return {}; } },
  setCustom(obj) {
    for (const k of customKeys) root.style.removeProperty(k);
    customKeys = [];
    const clean = {};
    for (const [k, v] of Object.entries(obj || {})) if (/^--[\w-]+$/.test(k) && typeof v === 'string') { root.style.setProperty(k, v); customKeys.push(k); clean[k] = v; }
    set('custom', customKeys.length ? JSON.stringify(clean) : null);
  },
  // The colours of a preset, for swatches: {bg, fg, accent, …}. Read with the local overrides lifted.
  tokens(id) {
    const keep = root.dataset.theme, inline = ['--accent', ...customKeys].map(k => [k, root.style.getPropertyValue(k)]);
    for (const [k] of inline) root.style.removeProperty(k);
    if (id === 'auto') delete root.dataset.theme; else root.dataset.theme = id;
    const cs = getComputedStyle(root), out = {};
    for (const t of TOKENS) out[t] = cs.getPropertyValue('--' + t).trim();
    if (keep) root.dataset.theme = keep; else delete root.dataset.theme;
    for (const [k, v] of inline) if (v) root.style.setProperty(k, v);
    return out;
  },
}));
// repaint applies all picks without storing them again.
function repaint() {
  const keep = prefs; prefs = null;
  apply(theme.current); paintAccent(theme.accent || get('accent-default', ''));
  root.dataset.density = theme.density; theme.setFontSize(theme.fontSize); theme.setMotion(theme.motion); theme.setCustom(theme.custom);
  prefs = keep;
}
theme.start = repaint;

// Another browser may have picked since: what the store has counts. store: {data, set(key, value)}, loaded.
theme.attach = pf => {
  for (const k of SYNCED) if (pf.data && 'theme.' + k in pf.data) local(k, String(pf.data['theme.' + k]) || null);
  repaint();
  prefs = pf; // after: re-applying must not write the values back
};

export default theme;
