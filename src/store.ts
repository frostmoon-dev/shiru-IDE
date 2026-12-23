import { cleanPaste } from './tidy';
import type { Chrome } from './render';

export interface Snippet {
  id: string;
  name: string;
  /** Language name, or null for plain text. */
  lang: string | null;
  /** True while the language follows the code instead of a choice. */
  auto: boolean;
  /** True until the person names it: the extension then follows the language. */
  unnamed: boolean;
  code: string;
  /** Highlighted line numbers, counted from 1. */
  marks: number[];
  firstLine: number;
}

export interface Settings {
  theme: string;
  backdrop: string;
  chrome: Chrome;
  font: string;
  fontSize: number;
  lineHeight: number;
  padding: number;
  radius: number;
  shadow: boolean;
  lineNumbers: boolean;
  wrap: number;
  tabSize: number;
  dim: boolean;
  scale: number;
}

export interface State { snippets: Snippet[]; open: string[]; active: string; settings: Settings; library: boolean; style: boolean }

export const defaults: Settings = {
  theme: 'sumi', backdrop: 'theme', chrome: 'dots', font: 'JetBrains Mono Variable', fontSize: 15, lineHeight: 1.65,
  padding: 56, radius: 14, shadow: true, lineNumbers: true, wrap: 0, tabSize: 2, dim: false, scale: 2,
};

const KEY = 'shiru.v1';

export const newId = () => Math.random().toString(36).slice(2, 10);

export const blank = (): Snippet => ({ id: newId(), name: 'untitled', lang: null, auto: true, unnamed: true, code: '', marks: [], firstLine: 1 });

const samples = (): Snippet[] => [
  {
    ...blank(), name: 'tides.ts', lang: 'TypeScript', unnamed: false, marks: [9, 10], code: cleanPaste(`
type Tide = { time: Date; height: number };

const HOURS = 12.42; // one full tide cycle

/** The next high tide after a given moment. */
export function nextHigh(tides: Tide[], after = new Date()) {
  const highs = tides.filter((t, i) => {
    const [prev, next] = [tides[i - 1], tides[i + 1]];
    if (!prev || !next) return false;
    return t.height > prev.height && t.height > next.height;
  });

  const found = highs.find((t) => t.time > after);
  if (found) return found;

  const last = highs.at(-1);
  if (!last) throw new Error("No high tide on record");
  const time = new Date(last.time.getTime() + HOURS * 36e5);
  return { ...last, time };
}`),
  },
  {
    ...blank(), name: 'garden.py', lang: 'Python', unnamed: false, code: cleanPaste(`
from dataclasses import dataclass, field
from datetime import date, timedelta


@dataclass
class Plant:
    name: str
    every: int  # days between watering
    last: date = field(default_factory=date.today)

    @property
    def due(self) -> bool:
        return date.today() >= self.last + timedelta(days=self.every)


def to_water(garden: list[Plant]) -> list[str]:
    """Names of every plant that is thirsty today."""
    return sorted(p.name for p in garden if p.due)


bed = [Plant("Fern", 2), Plant("Aloe", 14), Plant("Mint", 1)]
print(f"Water today: {', '.join(to_water(bed)) or 'nothing'}")`),
  },
];

function prefersDark(): boolean {
  const forced = document.documentElement.dataset.theme;
  return forced ? forced === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}

export function fresh(): State {
  const snippets = samples();
  return {
    snippets, open: snippets.map((s) => s.id), active: snippets[0].id,
    settings: { ...defaults, theme: prefersDark() ? 'sumi' : 'washi' }, library: innerWidth >= 1180, style: innerWidth >= 940,
  };
}

/** Accepts anything saved earlier and fills in what is missing, so an old save always opens. */
export function revive(raw: unknown): State | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<State>;
  const snippets = readSnippets(r.snippets);
  if (!snippets.length) return null;
  const ids = new Set(snippets.map((s) => s.id));
  const open = (Array.isArray(r.open) ? r.open : []).filter((id) => ids.has(id));
  if (!open.length) open.push(snippets[0].id);
  return {
    snippets, open, active: r.active && open.includes(r.active) ? r.active : open[0],
    settings: readSettings(r.settings), library: !!r.library && innerWidth >= 1180, style: !!r.style && innerWidth >= 940,
  };
}

function readSettings(raw: unknown): Settings {
  const out: Settings = { ...defaults };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(defaults) as (keyof Settings)[]) {
      const value = (raw as Record<string, unknown>)[key];
      if (typeof value === typeof defaults[key]) (out as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

export function readSnippets(raw: unknown): Snippet[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((s) => s && typeof s === 'object' && typeof s.code === 'string').map((s) => ({
    id: typeof s.id === 'string' ? s.id : newId(),
    name: typeof s.name === 'string' && s.name ? s.name : 'untitled',
    lang: typeof s.lang === 'string' ? s.lang : null,
    auto: s.auto !== false,
    unnamed: s.unnamed === true,
    code: s.code,
    marks: Array.isArray(s.marks) ? s.marks.filter((n: unknown) => Number.isInteger(n) && (n as number) > 0) : [],
    firstLine: Number.isInteger(s.firstLine) && s.firstLine >= 0 ? s.firstLine : 1,
  }));
}

export function load(): State | null {
  try {
    return revive(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** False when the browser refused, for example because its storage is full. */
export function save(state: State): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
