/** Saving and copying, on an ordinary web page or inside a claude.ai artifact. */

interface Downloads { save(file: { filename: string; data: Blob }): Promise<unknown> }
interface Host {
  use?(name: 'downloads'): Promise<Downloads | null>;
  hot?: { data?: unknown; ready?(start: (data: unknown) => void): void; snapshot?(take: () => unknown): void };
}
const host = (window as unknown as { claude?: Host }).claude;

let downloads: Downloads | null = null;
host?.use?.('downloads').then((d) => { downloads = d; }, () => {});

/** 'blocked' means this page may not save files, so the caller should show the file instead. */
export async function saveFile(filename: string, data: Blob): Promise<'saved' | 'cancelled' | 'blocked'> {
  if (host?.use) {
    if (!downloads) return 'blocked';
    try {
      await downloads.save({ filename, data });
      return 'saved';
    } catch (e) {
      return /declin|cancel|denied|abort/i.test(`${(e as { code?: string }).code} ${(e as Error).message}`) ? 'cancelled' : 'blocked';
    }
  }
  const url = URL.createObjectURL(data);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'saved';
}

/** Takes a promise, because Safari only allows the copy while the click is still being handled. */
export async function copyImage(png: Promise<Blob>): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Starts the app, handing back unsaved state when the host has just reloaded the page. */
export function boot(start: (carried: unknown) => void, take: () => unknown) {
  host?.hot?.snapshot?.(take);
  if (host?.hot?.ready) host.hot.ready(start);
  else start(host?.hot?.data);
}
