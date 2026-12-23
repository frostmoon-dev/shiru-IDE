import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, ensureSyntaxTree, getIndentation, IndentContext, indentOnInput, indentString, indentUnit, syntaxHighlighting, type LanguageSupport } from '@codemirror/language';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, type Extension, RangeSet, StateEffect, StateField, type Transaction } from '@codemirror/state';
import { Decoration, drawSelection, dropCursor, EditorView, GutterMarker, gutterLineClass, gutters, keymap, lineNumbers, placeholder, rectangularSelection, crosshairCursor } from '@codemirror/view';
import { highlighter } from './highlight';

const setMarks = StateEffect.define<number[]>();
const lineMark = Decoration.line({ class: 'marked' });
const gutterMark = new (class extends GutterMarker { elementClass = 'marked'; })();

/** Highlighted lines. They stay with their text while it is edited around them. */
const marks = StateField.define<RangeSet<Decoration>>({
  create: () => RangeSet.empty,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setMarks)) {
        const lines = [...new Set(e.value)].filter((n) => n >= 1 && n <= tr.state.doc.lines).sort((a, b) => a - b);
        value = Decoration.set(lines.map((n) => lineMark.range(tr.state.doc.line(n).from)));
      }
    }
    return value;
  },
  provide: (f) => [
    EditorView.decorations.from(f),
    gutterLineClass.compute([f], (state) => {
      const at: number[] = [];
      state.field(f).between(0, state.doc.length, (from) => { at.push(from); });
      return RangeSet.of([...new Set(at.map((p) => state.doc.lineAt(p).from))].map((p) => gutterMark.range(p)));
    }),
  ],
});

export function markedLines(state: EditorState): number[] {
  const out = new Set<number>();
  state.field(marks).between(0, state.doc.length, (from) => { out.add(state.doc.lineAt(from).number); });
  return [...out].sort((a, b) => a - b);
}

export interface EditorSettings { lineNumbers: boolean; firstLine: number; wrap: boolean; tabSize: number }

export class Editor {
  readonly view: EditorView;
  private language = new Compartment();
  private options = new Compartment();
  private lastMark = 0;

  constructor(parent: HTMLElement, private onChange: (tr: Transaction) => void, private onPaste: (text: string) => boolean) {
    this.view = new EditorView({
      parent,
      state: EditorState.create({}),
      dispatchTransactions: (trs, view) => {
        view.update(trs);
        for (const tr of trs) if (tr.docChanged || tr.effects.some((e) => e.is(setMarks))) this.onChange(tr);
      },
    });
  }

  /** A fresh state with its own undo history. */
  createState(code: string, lines: number[]): EditorState {
    const state = EditorState.create({
      doc: code,
      extensions: [
        this.options.of([]),
        this.language.of([]),
        gutters({ fixed: false }),
        history(), drawSelection(), dropCursor(), indentOnInput(), bracketMatching(), closeBrackets(),
        EditorState.allowMultipleSelections.of(true), rectangularSelection(), crosshairCursor(),
        search({ top: true }), highlightSelectionMatches(),
        syntaxHighlighting(highlighter),
        placeholder('Paste your code here'),
        marks,
        EditorView.contentAttributes.of({ 'aria-label': 'Code', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
        EditorView.domEventHandlers({
          paste: (event) => {
            const text = event.clipboardData?.getData('text/plain');
            if (!text || !this.onPaste(text)) return false;
            event.preventDefault();
            return true;
          },
        }),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      ],
    });
    return state.update({ effects: setMarks.of(lines) }).state;
  }

  show(state: EditorState) { this.view.setState(state); }

  setLanguage(support: LanguageSupport | null) {
    this.view.dispatch({ effects: this.language.reconfigure(support ?? []) });
  }

  configure(o: EditorSettings) {
    const ext: Extension[] = [EditorState.tabSize.of(o.tabSize), indentUnit.of(' '.repeat(o.tabSize))];
    if (o.wrap) ext.push(EditorView.lineWrapping);
    if (o.lineNumbers) {
      ext.push(lineNumbers({
        formatNumber: (n) => String(n + o.firstLine - 1),
        domEventHandlers: {
          mousedown: (view, block, event) => {
            const e = event as MouseEvent;
            if (e.button) return false;
            this.toggleMark(view.state.doc.lineAt(block.from).number, e.shiftKey);
            e.preventDefault();
            return true;
          },
        },
      }));
    }
    this.view.dispatch({ effects: this.options.reconfigure(ext) });
  }

  setMarks(lines: number[]) { this.view.dispatch({ effects: setMarks.of(lines) }); }

  private toggleMark(line: number, range: boolean) {
    const now = new Set(markedLines(this.view.state));
    if (range && this.lastMark) {
      const [a, b] = [Math.min(line, this.lastMark), Math.max(line, this.lastMark)];
      for (let n = a; n <= b; n++) now.add(n);
    } else if (!now.delete(line)) now.add(line);
    this.lastMark = line;
    this.setMarks([...now]);
  }

  /** Highlights the selected lines, or clears them when they already all are. */
  toggleSelection() {
    const { doc, selection } = this.view.state;
    const lines = selection.ranges.flatMap((r) => {
      const [a, b] = [doc.lineAt(r.from).number, doc.lineAt(r.to).number];
      return Array.from({ length: b - a + 1 }, (_, i) => a + i);
    });
    const now = new Set(markedLines(this.view.state));
    const clear = lines.every((n) => now.has(n));
    for (const n of lines) clear ? now.delete(n) : now.add(n);
    this.setMarks([...now]);
  }

  /** Swaps the whole text as one undoable step. */
  replaceAll(text: string) {
    const { doc } = this.view.state;
    if (doc.toString() === text) return false;
    const lines = markedLines(this.view.state);
    this.view.dispatch({
      changes: { from: 0, to: doc.length, insert: text }, selection: { anchor: 0 }, effects: setMarks.of(lines), userEvent: 'input.format',
    });
    return true;
  }

  /** Re-indents by syntax. Lines inside multi-line strings and comments are left exactly as they are. */
  reindent() {
    const { state } = this.view;
    const tree = ensureSyntaxTree(state, state.doc.length, 3000);
    if (!tree) return false;
    const updated: Record<number, number> = {};
    const context = new IndentContext(state, { overrideIndentation: (start) => updated[start] ?? -1 });
    const changes: { from: number; to: number; insert: string }[] = [];
    for (let n = 1; n <= state.doc.lines; n++) {
      const line = state.doc.line(n);
      if (!line.text.trim()) continue;
      const node = tree.resolveInner(line.from, 1);
      let inside = false;
      for (let at: typeof node | null = node; at; at = at.parent) if (at.from < line.from && /string|template|comment|heredoc/i.test(at.name)) inside = true;
      if (inside) continue;
      const indent = getIndentation(context, line.from);
      if (indent === null) continue;
      const current = /^\s*/.exec(line.text)![0];
      const next = indentString(state, indent);
      if (current !== next) {
        updated[line.from] = indent;
        changes.push({ from: line.from, to: line.from + current.length, insert: next });
      }
    }
    if (changes.length) this.view.dispatch({ changes, userEvent: 'input.format' });
    return changes.length > 0;
  }
}
