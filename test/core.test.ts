import { expect, test } from 'vitest';
import { toUnits, wrapUnits } from '../src/render';
import { basicTidy, cleanPaste, format } from '../src/tidy';
import { themes } from '../src/themes';
import { readSnippets, revive } from '../src/store';

const units = (text: string, tab = 4) => toUnits([{ text, style: {} }], tab, 1, () => 2);
const rows = (text: string, max: number) => wrapUnits(units(text), max).map((r) => r.map((u) => u.ch).join(''));

test('wraps at spaces, and loses nothing', () => {
  expect(rows('one two three', 8)).toEqual(['one two ', 'three']);
  expect(rows('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  expect(rows('', 4)).toEqual(['']);
});
test('tabs reach the next stop; wide characters stay whole', () => {
  expect(units('a\tb').map((u) => u.ch).join('')).toBe('a   b');
  expect(units('👩‍💻x').map((u) => u.w)).toEqual([2, 1]);
});

test('paste cleaning removes shared indentation only', () => {
  expect(cleanPaste('\r\n\r\n    if x:\r\n        y()\r\n\r\n')).toBe('if x:\n    y()');
  expect(cleanPaste('a\n  b')).toBe('a\n  b');
  expect(cleanPaste('\t\ta\n\t\t\tb')).toBe('a\n\tb');
});
test('basic tidy', () => expect(basicTidy('a  \n\n\n\nb')).toBe('a\n\nb'));

test('formats, and refuses broken code', async () => {
  expect(await format('const a={b:1}', 'TypeScript', 2, 80)).toBe('const a = { b: 1 };');
  expect(await format('<div><p>x</p></div>', 'HTML', 2, 80)).toContain('<p>x</p>');
  expect(await format('.a{color:red}', 'CSS', 4, 80)).toBe('.a {\n    color: red;\n}');
  expect(await format('{"a":1}', 'JSON', 2, 80)).toBe('{ "a": 1 }');
  expect(await format('a:   1', 'YAML', 2, 80)).toBe('a: 1');
  expect(await format('select a from b', 'SQL', 2, 80)).toBe('SELECT\n  a\nFROM\n  b');
  await expect(format('const = ;', 'JavaScript', 2, 80)).rejects.toThrow();
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test.each(themes.map((t) => [t.name, t] as const))('%s is readable', (_, t) => {
  for (const [name, color] of Object.entries({ ink: t.ink, ...t.code })) {
    const need = name === 'comment' ? 4 : 4.5;
    expect(contrast(color, t.bg), `${name} on window`).toBeGreaterThanOrEqual(need);
    expect(contrast(color, t.band), `${name} on highlight`).toBeGreaterThanOrEqual(need - 0.7);
  }
  expect(contrast(t.accent, t.accentInk)).toBeGreaterThanOrEqual(4.5);
});

test('damaged saves never break loading', () => {
  expect(revive(null)).toBeNull();
  expect(revive({ snippets: 'x' })).toBeNull();
  expect(readSnippets([{ code: 'a' }, null, { code: 3 }])).toHaveLength(1);
});
