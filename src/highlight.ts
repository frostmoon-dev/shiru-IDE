import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import type { TokenColor } from './themes';

/** Class names are `t-<colour>`, plus `t-italic`, `t-bold`, `t-strike` and `t-under`. */
export const highlighter = tagHighlighter([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.self], class: 't-keyword' },
  { tag: [t.string, t.special(t.string), t.regexp, t.inserted, t.character, t.docString, t.attributeValue, t.monospace], class: 't-string' },
  { tag: [t.number, t.unit, t.color, t.escape], class: 't-number' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], class: 't-comment t-italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.function(t.definition(t.variableName)), t.function(t.definition(t.propertyName)), t.macroName, t.labelName, t.link, t.url], class: 't-func' },
  { tag: [t.typeName, t.className, t.namespace, t.annotation, t.definition(t.typeName), t.standard(t.typeName)], class: 't-type' },
  { tag: [t.propertyName, t.definition(t.propertyName)], class: 't-prop' },
  { tag: [t.operator, t.punctuation, t.separator, t.bracket, t.derefOperator, t.meta, t.processingInstruction, t.contentSeparator], class: 't-op' },
  { tag: [t.tagName, t.standard(t.tagName), t.deleted], class: 't-tag' },
  { tag: [t.attributeName], class: 't-attr' },
  { tag: [t.bool, t.null, t.atom, t.constant(t.variableName), t.standard(t.variableName), t.special(t.variableName)], class: 't-atom' },
  { tag: t.heading, class: 't-keyword t-bold' },
  { tag: t.strong, class: 't-bold' },
  { tag: t.emphasis, class: 't-italic' },
  { tag: t.strikethrough, class: 't-strike' },
]);

export interface Style { color?: TokenColor; italic?: boolean; bold?: boolean; strike?: boolean }
export interface Segment { text: string; style: Style }

export function parseClasses(classes: string): Style {
  const style: Style = {};
  for (const c of classes.split(' ')) {
    if (c === 't-italic') style.italic = true;
    else if (c === 't-bold') style.bold = true;
    else if (c === 't-strike') style.strike = true;
    else if (c.startsWith('t-')) style.color = c.slice(2) as TokenColor;
  }
  return style;
}

/** The whole document as styled segments, one array per line. */
export function tokenize(state: EditorState): Segment[][] {
  const text = state.doc.toString();
  const tree = ensureSyntaxTree(state, text.length, 4000) ?? syntaxTree(state);
  const lines: Segment[][] = [[]];
  const push = (chunk: string, style: Style) => {
    chunk.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, style });
    });
  };
  let pos = 0;
  highlightTree(tree, highlighter, (from, to, classes) => {
    if (from > pos) push(text.slice(pos, from), {});
    push(text.slice(from, to), parseClasses(classes));
    pos = to;
  });
  if (pos < text.length) push(text.slice(pos), {});
  return lines;
}
