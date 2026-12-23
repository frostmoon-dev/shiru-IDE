/** Every colour in the app comes from here. The interface, the editor and the exported image share one theme. */

export type TokenColor =
  | 'keyword' | 'string' | 'number' | 'comment' | 'func' | 'type'
  | 'prop' | 'op' | 'tag' | 'attr' | 'atom';

export interface Theme {
  id: string;
  name: string;
  note: string;
  dark: boolean;
  /** Code window */
  bg: string;
  ink: string;
  gutter: string;
  band: string;
  accent: string;
  accentInk: string;
  code: Record<TokenColor, string>;
  backdrop: Backdrop;
}

/** A flat colour with soft pools of light on top. x, y and r are fractions of the image. */
export interface Backdrop {
  base: string;
  pools: { x: number; y: number; r: number; color: string }[];
}

export const themes: Theme[] = [
  {
    id: 'sumi', name: 'Sumi', note: 'Ink', dark: true,
    bg: '#191a1d', ink: '#dedbd5', gutter: '#6a6b70', band: '#2b2a2c', accent: '#ef8a73', accentInk: '#23100b',
    code: {
      keyword: '#ef8a73', string: '#a9c795', number: '#e2b46e', comment: '#85868c', func: '#8fbbe0', type: '#e6cd93',
      prop: '#c8cfd8', op: '#a9a6a0', tag: '#ef8a73', attr: '#e2b46e', atom: '#d99bb5',
    },
    backdrop: { base: '#b9553f', pools: [{ x: 0.1, y: 0.05, r: 0.8, color: '#e9a178' }, { x: 0.95, y: 0.95, r: 0.85, color: '#3b2b3c' }] },
  },
  {
    id: 'washi', name: 'Washi', note: 'Paper', dark: false,
    bg: '#fcfcfa', ink: '#2a2b2c', gutter: '#94948e', band: '#efeee6', accent: '#b0362c', accentInk: '#ffffff',
    code: {
      keyword: '#b0362c', string: '#45702f', number: '#945400', comment: '#797973', func: '#1c5f96', type: '#765a0e',
      prop: '#3f4a55', op: '#66655f', tag: '#b0362c', attr: '#945400', atom: '#8c3a68',
    },
    backdrop: { base: '#d3d7d2', pools: [{ x: 0.12, y: 0.05, r: 0.75, color: '#f0f0ea' }, { x: 0.95, y: 1, r: 0.8, color: '#a3b0ac' }] },
  },
  {
    id: 'yoru', name: 'Yoru', note: 'Night', dark: true,
    bg: '#12182b', ink: '#d6def2', gutter: '#5d688c', band: '#1f2945', accent: '#8caaff', accentInk: '#0b1230',
    code: {
      keyword: '#8caaff', string: '#8ed9b8', number: '#f4b48d', comment: '#7885ac', func: '#79cdf2', type: '#f0d58c',
      prop: '#c2cdea', op: '#98a5ca', tag: '#8caaff', attr: '#f4b48d', atom: '#f09cb5',
    },
    backdrop: { base: '#2c4a8f', pools: [{ x: 0.85, y: 0.05, r: 0.8, color: '#79b8d8' }, { x: 0.05, y: 1, r: 0.8, color: '#151b3f' }] },
  },
  {
    id: 'sakura', name: 'Sakura', note: 'Blossom', dark: false,
    bg: '#fff9fa', ink: '#46323a', gutter: '#ad929b', band: '#fdebf0', accent: '#bd3260', accentInk: '#ffffff',
    code: {
      keyword: '#bd3260', string: '#33725a', number: '#a35212', comment: '#8c727c', func: '#5f4ba6', type: '#93406c',
      prop: '#5c434d', op: '#846470', tag: '#bd3260', attr: '#a35212', atom: '#2f6a94',
    },
    backdrop: { base: '#f3b6c6', pools: [{ x: 0.1, y: 0.05, r: 0.75, color: '#fde3e4' }, { x: 0.95, y: 0.95, r: 0.8, color: '#d9829f' }] },
  },
  {
    id: 'matcha', name: 'Matcha', note: 'Tea', dark: true,
    bg: '#17211b', ink: '#dbe6d7', gutter: '#61735f', band: '#243229', accent: '#a5d38c', accentInk: '#122010',
    code: {
      keyword: '#a5d38c', string: '#e6d38f', number: '#eeac84', comment: '#7f947e', func: '#8fd0c4', type: '#d3dd8c',
      prop: '#c3d3c2', op: '#9cb09b', tag: '#a5d38c', attr: '#eeac84', atom: '#e5a3a8',
    },
    backdrop: { base: '#7c9f62', pools: [{ x: 0.12, y: 0.05, r: 0.75, color: '#d3dca2' }, { x: 0.95, y: 1, r: 0.85, color: '#26493a' }] },
  },
  {
    id: 'kori', name: 'Kori', note: 'Ice', dark: false,
    bg: '#ffffff', ink: '#1b2733', gutter: '#8c9aa6', band: '#e9f4f8', accent: '#0a62a8', accentInk: '#ffffff',
    code: {
      keyword: '#0a62a8', string: '#0c7361', number: '#ab4410', comment: '#6b7a86', func: '#6a3f9e', type: '#0f6f86',
      prop: '#33475a', op: '#566878', tag: '#0a62a8', attr: '#6a3f9e', atom: '#b02e55',
    },
    backdrop: { base: '#8fcadb', pools: [{ x: 0.1, y: 0, r: 0.8, color: '#e0f3f2' }, { x: 1, y: 1, r: 0.8, color: '#4c90bd' }] },
  },
  {
    id: 'momiji', name: 'Momiji', note: 'Maple', dark: true,
    bg: '#241817', ink: '#f1e0d6', gutter: '#836760', band: '#38241f', accent: '#ff8d62', accentInk: '#2b0f06',
    code: {
      keyword: '#ff8d62', string: '#dcc86f', number: '#f2a0a0', comment: '#a0837a', func: '#f5bb8c', type: '#93c8b9',
      prop: '#e3cfc4', op: '#bba298', tag: '#ff8d62', attr: '#dcc86f', atom: '#c9a7e0',
    },
    backdrop: { base: '#d2502d', pools: [{ x: 0.9, y: 0.05, r: 0.8, color: '#f6b452' }, { x: 0.05, y: 1, r: 0.8, color: '#6b1d2a' }] },
  },
  {
    id: 'kuro', name: 'Kuro', note: 'Black', dark: true,
    bg: '#000000', ink: '#ededed', gutter: '#666666', band: '#1d1d1d', accent: '#ffffff', accentInk: '#000000',
    code: {
      keyword: '#ff7ab8', string: '#7be3b2', number: '#ffc46b', comment: '#8a8a8a', func: '#75c4ff', type: '#c5b3ff',
      prop: '#d6d6d6', op: '#a6a6a6', tag: '#ff7ab8', attr: '#ffc46b', atom: '#ffc46b',
    },
    backdrop: { base: '#3a3c40', pools: [{ x: 0.5, y: 0, r: 0.75, color: '#85898f' }, { x: 0.5, y: 1.1, r: 0.75, color: '#15161a' }] },
  },
];

export const themeById = (id: string): Theme => themes.find((t) => t.id === id) ?? themes[0];

/** 'theme' follows the theme's own backdrop, 'none' is transparent, '#rrggbb' is a flat colour, anything else is a theme id. */
export function resolveBackdrop(value: string, theme: Theme): Backdrop | null {
  if (value === 'none') return null;
  if (value === 'theme') return theme.backdrop;
  if (value.startsWith('#')) return { base: value, pools: [] };
  return themeById(value).backdrop;
}
