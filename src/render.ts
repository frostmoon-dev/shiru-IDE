import type { Segment, Style } from './highlight';
import type { Backdrop, Theme } from './themes';

/** The same numbers drive the on-screen window (as CSS variables) and the exported image. */
export const metrics = { padX: 24, padY: 20, titleBar: 44, gutterGap: 22, bareTop: 20 };

export type Chrome = 'dots' | 'title' | 'none';

export interface RenderOptions {
  theme: Theme;
  backdrop: Backdrop | null;
  title: string;
  chrome: Chrome;
  font: string;
  fontSize: number;
  lineHeight: number;
  padding: number;
  radius: number;
  shadow: boolean;
  lineNumbers: boolean;
  firstLine: number;
  tabSize: number;
  /** Columns to wrap at, or 0 to fit the longest line. */
  wrap: number;
  highlighted: Set<number>;
  dim: boolean;
  scale: number;
}

export interface Unit { ch: string; style: Style; w: number }

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** One entry per visible character, tabs already expanded to spaces. */
export function toUnits(segments: Segment[], tabSize: number, charW: number, measure: (s: string, style: Style) => number): Unit[] {
  const units: Unit[] = [];
  for (const { text, style } of segments) {
    const chars = /^[\x20-\x7e\t]*$/.test(text) ? text : Array.from(segmenter.segment(text), (s) => s.segment);
    for (const ch of chars) {
      if (ch === '\t') {
        const n = tabSize - (units.length % tabSize);
        for (let i = 0; i < n; i++) units.push({ ch: ' ', style, w: charW });
      } else {
        units.push({ ch, style, w: ch.length === 1 && ch >= ' ' && ch <= '~' ? charW : measure(ch, style) });
      }
    }
  }
  return units;
}

/** Breaks after spaces where possible, and inside a word only when the word alone is too long. */
export function wrapUnits(units: Unit[], max: number): Unit[][] {
  const rows: Unit[][] = [];
  let start = 0;
  let width = 0;
  let lastBreak = -1;
  for (let i = 0; i < units.length; i++) {
    if (width + units[i].w > max + 0.01 && i > start) {
      const cut = lastBreak > start ? lastBreak : i;
      rows.push(units.slice(start, cut));
      start = cut;
      lastBreak = -1;
      width = 0;
      for (let j = start; j < i; j++) width += units[j].w;
    }
    width += units[i].w;
    if (units[i].ch === ' ') lastBreak = i + 1;
  }
  rows.push(units.slice(start));
  return rows;
}

export function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, { base, pools }: Backdrop) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (const { x, y, r, color } of pools) {
    ctx.save();
    ctx.translate(x * w, y * h);
    ctx.scale(w, h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    // Eased stops, so the pool has no visible rim.
    for (const [at, alpha] of [[0, 'ff'], [0.25, 'dd'], [0.5, '88'], [0.75, '2c'], [1, '00']] as const) g.addColorStop(at, color + alpha);
    ctx.fillStyle = g;
    ctx.fillRect(-x, -y, 1, 1);
    ctx.restore();
  }
}

export const fontString = (style: Style, size: number, family: string) =>
  `${style.italic ? 'italic ' : ''}${style.bold ? 700 : 400} ${size}px "${family}", ui-monospace, Menlo, Consolas, monospace`;

/** Browsers refuse canvases past these limits, phones first. */
const MAX_SIDE = 16000;
const MAX_AREA = 120_000_000;

export interface Rendered { canvas: HTMLCanvasElement; scale: number }

export async function renderImage(lines: Segment[][], o: RenderOptions): Promise<Rendered> {
  const sample = lines.map((l) => l.map((s) => s.text).join('')).join('\n').slice(0, 20000) || 'a';
  await Promise.all([{}, { italic: true }, { bold: true }].map((s) => document.fonts.load(fontString(s, o.fontSize, o.font), sample)));

  const probe = document.createElement('canvas').getContext('2d')!;
  const setFont = (ctx: CanvasRenderingContext2D, style: Style) => { ctx.font = fontString(style, o.fontSize, o.font); };
  setFont(probe, {});
  const charW = probe.measureText('0'.repeat(100)).width / 100;
  const measure = (s: string, style: Style) => { setFont(probe, style); return probe.measureText(s).width; };

  const units = lines.map((l) => toUnits(l, o.tabSize, charW, measure));
  const widthOf = (row: Unit[]) => row.reduce((n, u) => n + u.w, 0);
  const codeW = o.wrap ? o.wrap * charW : units.reduce((n, row) => Math.max(n, widthOf(row)), 24 * charW);
  const rows = units.map((row) => (o.wrap ? wrapUnits(row, codeW) : [row]));

  const lineH = o.fontSize * o.lineHeight;
  const gutterW = o.lineNumbers ? String(o.firstLine + lines.length - 1).length * charW + metrics.gutterGap : 0;
  const top = o.chrome === 'none' ? metrics.bareTop : metrics.titleBar;
  const bottom = metrics.padY;
  const winW = Math.ceil(metrics.padX * 2 + gutterW + codeW);
  const winH = Math.ceil(top + rows.reduce((n, r) => n + r.length, 0) * lineH + bottom);
  const W = winW + o.padding * 2;
  const H = winH + o.padding * 2;

  const scale = Math.min(o.scale, MAX_SIDE / W, MAX_SIDE / H, Math.sqrt(MAX_AREA / (W * H)));
  if (scale < 0.5) throw new Error(`${lines.length.toLocaleString()} lines is too long for one readable picture. Try a shorter part.`);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This image is too large for your browser.');
  ctx.scale(scale, scale);

  if (o.backdrop) paintBackdrop(ctx, W, H, o.backdrop);

  ctx.translate(o.padding, o.padding);
  const shape = new Path2D();
  shape.roundRect(0, 0, winW, winH, o.radius);
  ctx.save();
  if (o.shadow) {
    // Shadow blur and offset ignore the transform, so they are scaled by hand. CSS blur = canvas blur.
    ctx.shadowColor = 'rgba(0,0,0,.34)';
    ctx.shadowBlur = 48 * scale;
    ctx.shadowOffsetY = 20 * scale;
  }
  ctx.fillStyle = o.theme.bg;
  ctx.fill(shape);
  ctx.restore();
  ctx.save();
  ctx.clip(shape);

  const middle = (y: number, h: number, text: string) => {
    const m = ctx.measureText(text);
    return y + h / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  };

  if (o.chrome !== 'none') {
    if (o.chrome === 'dots') {
      ['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(metrics.padX + 6 + i * 20, metrics.titleBar / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.font = '500 13px "Instrument Sans Variable", system-ui, sans-serif';
    ctx.fillStyle = o.theme.code.comment;
    ctx.textAlign = 'center';
    ctx.fillText(o.title, winW / 2, middle(0, metrics.titleBar, 'x'), winW - (o.chrome === 'dots' ? 180 : 48));
    ctx.textAlign = 'left';
  }

  let y = top;
  const left = metrics.padX + gutterW;
  const dimming = o.dim && o.highlighted.size > 0;
  rows.forEach((wrapped, i) => {
    const on = o.highlighted.has(i + 1);
    if (on) {
      ctx.fillStyle = o.theme.band;
      // Whole pixels, so neighbouring bands meet without a seam.
      const snap = (n: number) => Math.round(n * scale) / scale;
      const from = snap(y);
      ctx.fillRect(0, from, winW, snap(y + wrapped.length * lineH) - from);
    }
    ctx.globalAlpha = dimming && !on ? 0.36 : 1;
    if (o.lineNumbers) {
      setFont(ctx, {});
      ctx.fillStyle = on ? o.theme.ink : o.theme.gutter;
      ctx.textAlign = 'right';
      ctx.fillText(String(o.firstLine + i), left - metrics.gutterGap, middle(y, lineH, '0'));
      ctx.textAlign = 'left';
    }
    for (const row of wrapped) {
      let x = left;
      for (let a = 0; a < row.length; ) {
        const { style } = row[a];
        let b = a;
        let text = '';
        let w = 0;
        while (b < row.length && row[b].style === style) { text += row[b].ch; w += row[b].w; b++; }
        setFont(ctx, style);
        ctx.fillStyle = style.color ? o.theme.code[style.color] : o.theme.ink;
        const base = middle(y, lineH, 'x');
        ctx.fillText(text, x, base);
        if (style.strike) ctx.fillRect(x, base - o.fontSize * 0.3, w, 1);
        x += w;
        a = b;
      }
      y += lineH;
    }
    ctx.globalAlpha = 1;
  });
  ctx.restore();
  return { canvas, scale };
}

export const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This image is too large for your browser.'))), 'image/png'));
