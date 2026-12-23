import type { EditorState } from '@codemirror/state';
import { detectLanguage } from './detect';
import { Editor, markedLines } from './editor';
import { tokenize } from './highlight';
import { icon } from './icons';
import { buildInspector, h } from './inspector';
import { allLanguages, extensionFor, languageFromFilename, loadLanguage, PLAIN, popular } from './languages';
import { boot, copyImage, copyText, saveFile } from './platform';
import { fontString, metrics, paintBackdrop, renderImage, toBlob } from './render';
import { blank, defaults, fresh, load, newId, readSnippets, revive, save, type Snippet, type State } from './store';
import { basicTidy, cleanPaste, format, hasFormatter, reindentable } from './tidy';
import { resolveBackdrop, themeById } from './themes';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement;
let state: State;

boot((carried) => { state = load() ?? revive(carried) ?? fresh(); start(); }, () => state);

function start() {
  const board = $('board');
  const frame = $('window');
  const name = $<HTMLInputElement>('name');
  const langSelect = $<HTMLSelectElement>('lang');
  const sessions = new Map<string, EditorState>();

  for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon!));

  const find = (id: string) => state.snippets.find((s) => s.id === id);
  const current = (): Snippet => find(state.active)!;

  /* Saving */
  let saveTimer = 0;
  let warned = false;
  const flush = () => {
    clearTimeout(saveTimer);
    if (!save(state) && !warned) {
      warned = true;
      toast('This browser is not keeping your snippets. Use Back up to keep a copy.');
    }
    drawList();
  };
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(flush, 300); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  /* Messages */
  let toastTimer = 0;
  function toast(message: string, action?: { label: string; run: () => void }) {
    const el = $('toast');
    el.replaceChildren(message);
    if (action) el.append(h('button', { type: 'button', onclick: () => { el.classList.remove('on'); action.run(); } }, action.label));
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('on'), action ? 7000 : 2800);
  }

  /* Editor */
  let detectTimer = 0;
  const editor = new Editor($('code'), (tr) => {
    const s = current();
    if (tr.docChanged) {
      s.code = tr.newDoc.toString();
      if (s.auto) { clearTimeout(detectTimer); detectTimer = window.setTimeout(detect, 350); }
    }
    s.marks = markedLines(tr.state);
    measureSoon();
    drawStats();
    saveSoon();
  }, (text) => {
    // A paste into an empty snippet is a fresh start: clean it, then find its language at once.
    if (editor.view.state.doc.length) return false;
    receive(text);
    return true;
  });

  function receive(text: string, filename?: string) {
    const s = current();
    if (filename) { s.name = filename; s.unnamed = false; const l = languageFromFilename(filename); if (l) { s.lang = l; s.auto = false; } }
    editor.replaceAll(cleanPaste(text));
    clearTimeout(detectTimer);
    if (s.auto) detect(); else applyLanguage();
    drawNames();
    $('stage').scrollTo(0, 0);
  }

  function detect() {
    const s = current();
    if (!s.auto) return;
    const lang = detectLanguage(s.code) ?? (s.code.trim() ? s.lang : null);
    if (lang !== s.lang) { s.lang = lang; applyLanguage(); }
  }

  async function applyLanguage() {
    const s = current();
    if (s.unnamed) s.name = s.lang ? `untitled.${extensionFor(s.lang)}` : 'untitled';
    drawNames();
    drawLang();
    saveSoon();
    const { id, lang } = s;
    try {
      const support = lang ? await loadLanguage(lang) : null;
      if (current().id === id && current().lang === lang) editor.setLanguage(support);
    } catch {
      toast(`Could not load ${lang} colours. Check your connection.`);
    }
  }

  /* Tabs and snippets */
  function activate(id: string) {
    if (id === state.active && sessions.has(id)) return;
    if (sessions.has(state.active)) sessions.set(state.active, editor.view.state);
    clearTimeout(detectTimer);
    state.active = id;
    if (!state.open.includes(id)) state.open.push(id);
    show();
  }

  function show() {
    const s = current();
    const session = sessions.get(s.id) ?? editor.createState(s.code, s.marks);
    sessions.set(s.id, session);
    editor.show(session);
    configure();
    applyLanguage();
    draw();
    $('stage').scrollTo(0, 0);
  }

  function create(): Snippet {
    const empty = state.snippets.find((s) => !s.code && s.unnamed);
    const s = empty ?? blank();
    if (!empty) state.snippets.unshift(s);
    activate(s.id);
    editor.view.focus();
    return s;
  }

  function closeTab(id: string) {
    const at = state.open.indexOf(id);
    state.open = state.open.filter((x) => x !== id);
    const s = find(id);
    if (s && !s.code && s.unnamed) drop(id);
    if (state.active === id) {
      const next = state.open[Math.min(at, state.open.length - 1)];
      sessions.delete(id);
      if (next) { state.active = next; show(); } else create();
    }
    sessions.delete(id);
    draw();
    saveSoon();
  }

  const drop = (id: string) => { state.snippets = state.snippets.filter((s) => s.id !== id); };

  function remove(id: string) {
    const at = state.snippets.findIndex((s) => s.id === id);
    const s = state.snippets[at];
    const wasOpen = state.open.includes(id);
    drop(id);
    if (wasOpen) closeTab(id);
    draw();
    saveSoon();
    toast(`Deleted ${s.name}`, { label: 'Undo', run: () => { state.snippets.splice(at, 0, s); activate(id); draw(); saveSoon(); } });
  }

  /* Drawing the interface */
  function drawNames() {
    const s = current();
    if (document.activeElement !== name) name.value = s.name;
    $('tabs').replaceChildren(...state.open.map((id) => {
      const t = find(id)!;
      const on = id === state.active;
      return h('div', { class: on ? 'tab on' : 'tab' },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(on), title: t.name, onclick: () => activate(id), onauxclick: (e: MouseEvent) => { if (e.button === 1) closeTab(id); } }, t.name),
        iconButton('close', `Close ${t.name}`, () => closeTab(id)));
    }));
    $('tabs').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    drawList();
  }

  function iconButton(kind: string, label: string, run: () => void, cls = '') {
    const b = h('button', { type: 'button', 'aria-label': label, title: label, class: cls, onclick: run });
    b.innerHTML = icon(kind);
    return b;
  }

  function drawList() {
    const q = $<HTMLInputElement>('find').value.trim().toLowerCase();
    const hits = state.snippets.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.lang ?? '').toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
    $('list').replaceChildren(...hits.map((s) => h('li', { class: s.id === state.active ? 'on' : '' },
      h('button', { type: 'button', onclick: () => { activate(s.id); if (innerWidth < 940) panel('library', false); } },
        h('b', {}, s.name), h('small', {}, `${s.lang ?? PLAIN}, ${lineCount(s.code)}`)),
      iconButton('trash', `Delete ${s.name}`, () => remove(s.id), 'icon'))));
    if (!hits.length) $('list').append(h('p', {}, 'No snippets match.'));
  }

  const lineCount = (code: string) => { const n = code.split('\n').length; return `${n.toLocaleString()} ${n === 1 ? 'line' : 'lines'}`; };
  const drawStats = () => { $('stats').textContent = lineCount(current().code); };

  langSelect.append(
    h('option', { value: 'auto' }, 'Detect'), h('option', { value: '' }, PLAIN),
    h('optgroup', { label: 'Popular' }, ...popular.map((l) => h('option', { value: l }, l))),
    h('optgroup', { label: 'All languages' }, ...allLanguages.filter((l) => !popular.includes(l)).map((l) => h('option', { value: l }, l))),
  );
  function drawLang() {
    const s = current();
    langSelect.options[0].textContent = s.auto && s.lang ? `Auto: ${s.lang}` : 'Detect language';
    langSelect.value = s.auto ? 'auto' : s.lang ?? '';
  }

  function draw() { drawNames(); drawLang(); drawStats(); sync(); measureSoon(); }

  /* Style */
  function configure() {
    const { lineNumbers, wrap, tabSize } = state.settings;
    editor.configure({ lineNumbers, wrap: wrap > 0, tabSize, firstLine: current().firstLine });
  }

  function applyStyle() {
    const o = state.settings;
    const theme = themeById(o.theme);
    const vars: Record<string, string> = {
      bg: theme.bg, ink: theme.ink, gutter: theme.gutter, band: theme.band, accent: theme.accent, 'accent-ink': theme.accentInk,
      pad: `${o.padding}px`, radius: `${o.radius}px`, size: `${o.fontSize}px`, leading: String(o.lineHeight), font: `"${o.font}"`,
    };
    for (const [k, v] of Object.entries(theme.code)) vars[`t-${k}`] = v;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, v);
    root.style.colorScheme = theme.dark ? 'dark' : 'light';
    frame.classList.toggle('shadow', o.shadow);
    $('bar').dataset.chrome = o.chrome;
    paint();
    measureSoon();
  }

  /** The on-screen backdrop is painted by the same code as the exported one, at a quarter of the size. */
  function paint() {
    const canvas = $<HTMLCanvasElement>('backdrop');
    const back = resolveBackdrop(state.settings.backdrop, themeById(state.settings.theme));
    board.classList.toggle('clear', !back);
    canvas.hidden = !back;
    if (!back) return;
    canvas.width = Math.max(1, Math.min(1200, Math.round(board.clientWidth / 4)));
    canvas.height = Math.max(1, Math.min(1200, Math.round(board.clientHeight / 4)));
    paintBackdrop(canvas.getContext('2d')!, canvas.width, canvas.height, back);
  }
  const boardSize = new ResizeObserver(() => { paint(); if (focused()) measureSoon(); });
  boardSize.observe(board);

  const ruler = document.createElement('canvas').getContext('2d')!;
  let measureFrame = 0;
  function measureSoon() { cancelAnimationFrame(measureFrame); measureFrame = requestAnimationFrame(measure); }
  function measure() {
    const o = state.settings;
    const s = current();
    ruler.font = fontString({}, o.fontSize, o.font);
    const ch = ruler.measureText('0'.repeat(100)).width / 100;
    const lines = s.code.split('\n');
    let code = 24 * ch;
    if (o.wrap) code = o.wrap * ch;
    else {
      for (const line of lines) {
        if (line.length * o.tabSize * o.fontSize * 1.3 < code) continue;
        let text = '';
        for (const c of line) text += c === '\t' ? ' '.repeat(o.tabSize - (text.length % o.tabSize)) : c;
        code = Math.max(code, ruler.measureText(text).width);
      }
    }
    const gutter = o.lineNumbers ? String(s.firstLine + lines.length - 1).length * ch + metrics.gutterGap : 0;
    const width = Math.ceil(metrics.padX * 2 + gutter + code) + 1;
    root.style.setProperty('--win-w', `${width}px`);
    // In the focus view wide code shrinks to fit, so a screenshot never cuts a line off.
    const room = board.clientWidth - 2 * parseFloat(getComputedStyle(board).paddingLeft);
    frame.style.zoom = focused() ? String(Math.min(1, room / width)) : '';
    root.style.setProperty('--min-lines', s.code ? '1' : '6');
    frame.classList.toggle('dim', o.dim && s.marks.length > 0);
    editor.view.requestMeasure();
  }
  document.fonts.addEventListener('loadingdone', measureSoon);

  const sync = buildInspector($('style'), () => state.settings, (patch) => {
    Object.assign(state.settings, patch);
    applyStyle();
    if ('lineNumbers' in patch || 'wrap' in patch || 'tabSize' in patch) configure();
    sync();
    saveSoon();
  }, {
    get: () => current().firstLine,
    set: (n) => { current().firstLine = n; configure(); measureSoon(); saveSoon(); },
  }, () => {
    const before = { ...state.settings };
    const put = (s: typeof before) => { state.settings = s; applyStyle(); configure(); sync(); saveSoon(); };
    put({ ...defaults, theme: before.theme });
    toast('Style reset', { label: 'Undo', run: () => put(before) });
  });

  /* Making the image */
  async function picture() {
    const o = state.settings;
    const s = current();
    const { canvas, scale } = await renderImage(tokenize(editor.view.state), {
      ...o, theme: themeById(o.theme), backdrop: resolveBackdrop(o.backdrop, themeById(o.theme)), title: s.name,
      firstLine: s.firstLine, highlighted: new Set(markedLines(editor.view.state)),
    });
    return { blob: await toBlob(canvas), reduced: scale < o.scale - 0.01 };
  }

  const isEmpty = () => { if (current().code.trim()) return false; toast('Paste some code first.'); return true; };

  let previewUrl = '';
  function preview(blob: Blob) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    const dialog = $<HTMLDialogElement>('preview');
    dialog.querySelector('img')!.src = previewUrl;
    if (!dialog.open) dialog.showModal();
  }

  const tooLarge = ' It is long, so it was made smaller to fit.';

  async function saveImage() {
    if (isEmpty()) return;
    try {
      const { blob, reduced } = await picture();
      const base = current().name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\.[\w+]+$/, '') || 'code';
      const result = await saveFile(`${base}.png`, blob);
      if (result === 'blocked') preview(blob);
      if (result === 'saved') toast(`Saved ${base}.png.${reduced ? tooLarge : ''}`);
    } catch (e) { toast((e as Error).message); }
  }

  async function copyPicture() {
    if (isEmpty()) return;
    const made = picture();
    try {
      const copied = await copyImage(made.then((m) => m.blob));
      const { blob, reduced } = await made;
      if (copied) toast(`Image copied.${reduced ? tooLarge : ''}`);
      else preview(blob);
    } catch (e) { toast((e as Error).message); }
  }

  /* Tidy */
  async function tidy() {
    if (isEmpty()) return;
    const s = current();
    const lang = s.lang ?? '';
    const before = s.code;
    if (!hasFormatter(lang)) {
      const trimmed = editor.replaceAll(basicTidy(before));
      const moved = reindentable.has(lang) && editor.reindent();
      toast(trimmed || moved ? (reindentable.has(lang) ? 'Indentation tidied.' : 'Spacing tidied.') : 'Already tidy.');
      return;
    }
    try {
      const out = await format(before, lang, state.settings.tabSize, state.settings.wrap || 80);
      if (current().id !== s.id || s.code !== before) return;
      toast(editor.replaceAll(out) ? 'Tidied.' : 'Already tidy.');
    } catch (e) {
      const line = (e as { loc?: { start?: { line: number } } }).loc?.start?.line ?? /line:? (\d+)/i.exec((e as Error).message)?.[1];
      toast(line ? `Line ${Number(line) + s.firstLine - 1} does not read as ${lang}, so nothing was changed.` : `This does not read as ${lang}, so nothing was changed.`);
    }
  }

  /* Panels and focus view */
  function panel(which: 'library' | 'style', open: boolean) {
    if (open && innerWidth < 940) panel(which === 'library' ? 'style' : 'library', false);
    state[which] = open;
    $(which).classList.toggle('open', open);
    $(`toggle-${which}`).setAttribute('aria-expanded', String(open));
    saveSoon();
  }

  function focusView(on: boolean) {
    document.body.classList.toggle('focus', on);
    if (on) {
      (document.activeElement as HTMLElement | null)?.blur();
      toast('Press Esc or tap the backdrop to leave.');
    } else $('toast').classList.remove('on');
    measureSoon();
  }
  const focused = () => document.body.classList.contains('focus');

  /* Wiring */
  $('new').onclick = create;
  $('focus').onclick = () => focusView(true);
  $('board').onclick = (e) => { if (focused() && !(e.target as Element).closest('#window')) focusView(false); };
  $('toggle-library').onclick = () => panel('library', !state.library);
  $('toggle-style').onclick = () => panel('style', !state.style);
  $('find').oninput = drawList;
  $('tidy').onclick = tidy;
  $('mark').onclick = () => { editor.toggleSelection(); editor.view.focus(); };
  $('copy-code').onclick = async () => { if (!isEmpty()) toast((await copyText(current().code)) ? 'Code copied.' : 'Your browser blocked the copy. Select the code and copy it.'); };
  $('copy-image').onclick = copyPicture;
  $('save-image').onclick = saveImage;

  langSelect.onchange = () => {
    const s = current();
    s.auto = langSelect.value === 'auto';
    s.lang = s.auto ? detectLanguage(s.code) : langSelect.value || null;
    applyLanguage();
  };

  name.oninput = () => {
    const s = current();
    s.name = name.value.trim() || 'untitled';
    s.unnamed = !name.value.trim();
    const lang = languageFromFilename(s.name);
    if (lang && lang !== s.lang) { s.lang = lang; s.auto = false; applyLanguage(); } else { drawNames(); saveSoon(); }
  };
  name.onblur = () => { name.value = current().name; };
  name.onkeydown = (e) => { if (e.key === 'Enter') { name.blur(); editor.view.focus(); } };

  $('backup').onclick = async () => {
    const file = new Blob([JSON.stringify({ shiru: 1, snippets: state.snippets }, null, 2)], { type: 'application/json' });
    const result = await saveFile('shiru-snippets.json', file);
    if (result === 'saved') toast('Backup saved.');
    if (result === 'blocked') toast((await copyText(await file.text())) ? 'Saving is blocked here, so the backup was copied as text.' : 'Saving is blocked here.');
  };
  $('restore').onclick = () => $('restore-file').click();
  $<HTMLInputElement>('restore-file').onchange = async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const have = new Set(state.snippets.map((s) => `${s.name}\n${s.code}`));
      const incoming = readSnippets(JSON.parse(await file.text()).snippets);
      if (!incoming.length) throw new Error();
      const added = incoming.filter((s) => !have.has(`${s.name}\n${s.code}`)).map((s) => ({ ...s, id: newId() }));
      state.snippets.push(...added);
      drawList();
      saveSoon();
      toast(added.length ? `Added ${added.length} ${added.length === 1 ? 'snippet' : 'snippets'}.` : 'You already have all of these.');
    } catch { toast('That file is not a Shiru backup.'); }
  };

  // Paste anywhere: into this snippet when it is empty, otherwise into a new one.
  document.addEventListener('paste', (e) => {
    if (e.defaultPrevented || (e.target as Element).closest?.('input, select, .cm-editor, dialog')) return;
    const text = e.clipboardData?.getData('text/plain');
    if (!text?.trim()) return;
    e.preventDefault();
    if (current().code) create();
    receive(text);
  });

  addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); document.body.classList.add('dropping'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', async (e) => {
    document.body.classList.remove('dropping');
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault();
    for (const file of Array.from(e.dataTransfer.files).slice(0, 20)) {
      if (file.size > 2_000_000) { toast(`${file.name} is too large to open here.`); continue; }
      const text = await file.text();
      if (text.includes('\0')) { toast(`${file.name} is not a text file.`); continue; }
      if (current().code) create();
      receive(text, file.name);
    }
  }, true);

  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const [cmd, alt] = mac ? ['⌘', '⌥'] : ['Ctrl+', 'Alt+'];
  const keys: [string, string][] = [
    ['Save PNG', `${cmd}S`], ['Copy image', `${cmd}Enter`], ['Focus view', `${alt}Enter`], ['New snippet', `${alt}N`], ['Tidy', mac ? '⌥⇧F' : 'Alt+Shift+F'],
    ['Highlight selected lines', `${alt}H`], ['Highlight one line', 'Click its number'], ['Highlight a range', 'Shift-click a number'], ['Find in code', `${cmd}F`],
  ];
  $('shortcuts').querySelector('dl')!.append(...keys.flatMap(([what, how]) => [h('dt', {}, what), h('dd', {}, how)]));
  $('help').onclick = () => $<HTMLDialogElement>('shortcuts').showModal();

  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const mod = e.metaKey || e.ctrlKey;
    let run: (() => void) | undefined;
    if (mod && !e.altKey && !e.shiftKey) run = { KeyS: saveImage, Enter: copyPicture }[e.code];
    else if (e.altKey && e.shiftKey && !mod) run = { KeyF: tidy }[e.code];
    else if (e.altKey && !mod) run = { KeyN: create, KeyH: () => editor.toggleSelection(), Enter: () => focusView(!focused()) }[e.code];
    else if (e.key === 'Escape' && focused()) run = () => focusView(false);
    if (!run) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  }, true);

  panel('library', state.library);
  panel('style', state.style);
  applyStyle();
  show();
}
