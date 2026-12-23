import type { Settings } from './store';
import { resolveBackdrop, themeById, themes, type Backdrop } from './themes';

export const fonts = [
  ['JetBrains Mono Variable', 'JetBrains Mono'], ['Geist Mono Variable', 'Geist Mono'],
  ['Fira Code Variable', 'Fira Code'], ['IBM Plex Mono', 'IBM Plex Mono'],
];

type Attrs = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k in el && typeof v !== 'string') (el as unknown as Attrs)[k] = v;
    else el.setAttribute(k, String(v));
  }
  el.append(...kids);
  return el;
}

const css = (b: Backdrop | null) =>
  b ? [...b.pools.map((p) => `radial-gradient(circle at ${p.x * 100}% ${p.y * 100}%, ${p.color}, transparent 75%)`), b.base].join(', ') : '';

/** Builds the style panel and returns a function that brings it in line with the settings. */
export function buildInspector(
  root: HTMLElement,
  get: () => Settings,
  set: (patch: Partial<Settings>) => void,
  firstLine: { get: () => number; set: (n: number) => void },
  reset: () => void,
): () => void {
  const syncs: (() => void)[] = [];
  const press = (el: HTMLElement, on: () => boolean) => syncs.push(() => el.setAttribute('aria-pressed', String(on())));

  const seg = <K extends keyof Settings>(key: K, label: string, options: [Settings[K], string][]) => {
    const group = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const [value, text] of options) {
      const b = h('button', { type: 'button', onclick: () => set({ [key]: value } as Partial<Settings>) }, text);
      press(b, () => get()[key] === value);
      group.append(b);
    }
    return h('div', { class: 'row' }, h('span', {}, label), group);
  };

  const slider = (key: 'fontSize' | 'lineHeight' | 'padding' | 'radius' | 'wrap', label: string, min: number, max: number, step: number) => {
    const id = `set-${key}`;
    const input = h('input', { id, type: 'range', min: String(min), max: String(max), step: String(step) });
    const out = h('output', { for: id });
    input.oninput = () => set({ [key]: Number(input.value) });
    syncs.push(() => { input.value = String(get()[key]); out.textContent = String(get()[key]); });
    return h('div', { class: 'row' }, h('label', { for: id }, label), h('div', { class: 'slide' }, input, out));
  };

  const toggle = (key: 'shadow' | 'lineNumbers' | 'dim', label: string) => {
    const input = h('input', { id: `set-${key}`, type: 'checkbox', role: 'switch' });
    input.onchange = () => set({ [key]: input.checked });
    syncs.push(() => { input.checked = get()[key]; });
    return h('label', { class: 'switch' }, label, input);
  };

  const themeGrid = h('div', { class: 'themes' });
  for (const t of themes) {
    const bar = (color: string, width: number) => h('s', { style: `background:${color};width:${width}%` });
    const b = h('button', { type: 'button', title: `${t.name}: ${t.note}`, onclick: () => set({ theme: t.id }) },
      h('i', { style: `background:${t.bg}` }, bar(t.code.keyword, 45), bar(t.code.string, 82), bar(t.code.func, 60)), t.name);
    press(b, () => get().theme === t.id);
    themeGrid.append(b);
  }

  const drops = h('div', { class: 'drops' });
  const drop = (value: string, label: string) => {
    const b = h('button', { type: 'button', title: label, 'aria-label': label, class: value === 'none' ? 'none' : '', onclick: () => set({ backdrop: value }) });
    if (value !== 'none') syncs.push(() => { b.style.background = css(resolveBackdrop(value, themeById(get().theme))); });
    press(b, () => get().backdrop === value);
    // The theme's own backdrop is already the first choice.
    syncs.push(() => { b.hidden = value === get().theme && get().backdrop !== value; });
    drops.append(b);
  };
  drop('theme', 'Match the theme');
  for (const t of themes) drop(t.id, t.name);
  drop('#ffffff', 'White');
  drop('none', 'Transparent');
  const color = h('input', { id: 'set-color', type: 'color', 'aria-label': 'Your own backdrop colour' });
  color.oninput = () => set({ backdrop: color.value });
  const colorDrop = h('label', { title: 'Your own colour' }, color);
  syncs.push(() => {
    const own = get().backdrop.startsWith('#') && get().backdrop !== '#ffffff';
    colorDrop.setAttribute('aria-pressed', String(own));
    colorDrop.style.background = own ? get().backdrop : '';
    if (own) color.value = get().backdrop;
  });
  drops.append(colorDrop);

  const font = h('select', { id: 'set-font' }, ...fonts.map(([value, name]) => h('option', { value }, name)));
  font.onchange = () => set({ font: font.value });
  syncs.push(() => { font.value = get().font; });

  const fit = h('button', { type: 'button', onclick: () => set({ wrap: 0 }) }, 'Fit code');
  const wrap = h('button', { type: 'button', onclick: () => set({ wrap: get().wrap || 80 }) }, 'Wrap');
  press(fit, () => !get().wrap);
  press(wrap, () => !!get().wrap);
  const wrapSlider = slider('wrap', 'Wrap at', 30, 140, 1);
  syncs.push(() => { wrapSlider.hidden = !get().wrap; });

  const first = h('input', { id: 'set-first', type: 'number', min: '0', max: '99999', inputmode: 'numeric' });
  first.oninput = () => { const n = parseInt(first.value, 10); if (n >= 0 && n <= 99999) firstLine.set(n); };
  syncs.push(() => { if (document.activeElement !== first) first.value = String(firstLine.get()); });

  root.append(
    h('section', {}, h('h3', {}, 'Theme'), themeGrid),
    h('section', {}, h('h3', {}, 'Backdrop'), drops, slider('padding', 'Space', 0, 128, 4)),
    h('section', {}, h('h3', {}, 'Window'),
      seg('chrome', 'Top bar', [['dots', 'Dots'], ['title', 'Name'], ['none', 'None']]),
      h('div', { class: 'row' }, h('span', {}, 'Width'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Width' }, fit, wrap)), wrapSlider,
      slider('radius', 'Corners', 0, 28, 1), toggle('shadow', 'Shadow')),
    h('section', {}, h('h3', {}, 'Text'),
      h('div', { class: 'row' }, h('label', { for: 'set-font' }, 'Font'), font),
      slider('fontSize', 'Size', 11, 26, 1), slider('lineHeight', 'Line height', 1.2, 2.2, 0.05),
      seg('tabSize', 'Indent', [[2, '2'], [4, '4'], [8, '8']])),
    h('section', {}, h('h3', {}, 'Lines'), toggle('lineNumbers', 'Line numbers'),
      h('div', { class: 'row' }, h('label', { for: 'set-first' }, 'Start at'), first), toggle('dim', 'Fade unhighlighted lines')),
    h('section', {}, h('h3', {}, 'Image'), seg('scale', 'Sharpness', [[1, '1x'], [2, '2x'], [3, '3x'], [4, '4x']])),
    h('button', { type: 'button', class: 'quiet', onclick: reset }, 'Reset style'),
  );
  const sync = () => syncs.forEach((f) => f());
  return sync;
}
