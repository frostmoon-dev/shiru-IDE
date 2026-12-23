import type { Plugin } from 'prettier';

/** Fixes what copying from a web page, chat or terminal does to code, without touching the code itself. */
export function cleanPaste(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\uFEFF/g, '').replace(/\u00A0/g, ' ').split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return dedent(lines).join('\n');
}

/** Removes the indentation that every line shares. */
export function dedent(lines: string[]): string[] {
  let shared: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = line.match(/^[ \t]*/)![0];
    if (shared === null) shared = indent;
    else while (!indent.startsWith(shared)) shared = shared.slice(0, -1);
    if (!shared) return lines;
  }
  return shared ? lines.map((l) => (l.startsWith(shared!) ? l.slice(shared!.length) : l.trimStart())) : lines;
}

/** For languages with no formatter here: tidy the edges and the blank lines only. */
export function basicTidy(text: string): string {
  return cleanPaste(text).split('\n').map((l) => l.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n');
}

type Loader = () => Promise<unknown>;
const estree: Loader = () => import('prettier/plugins/estree');
const babel: Loader = () => import('prettier/plugins/babel');
const typescript: Loader = () => import('prettier/plugins/typescript');
const postcss: Loader = () => import('prettier/plugins/postcss');
const html: Loader = () => import('prettier/plugins/html');
const markdown: Loader = () => import('prettier/plugins/markdown');
const yaml: Loader = () => import('prettier/plugins/yaml');
const graphql: Loader = () => import('prettier/plugins/graphql');

const prettierFor: Record<string, [parser: string, plugins: Loader[]]> = {
  JavaScript: ['babel', [babel, estree]],
  JSX: ['babel', [babel, estree]],
  TypeScript: ['typescript', [typescript, estree]],
  TSX: ['typescript', [typescript, estree]],
  JSON: ['json', [babel, estree]],
  CSS: ['css', [postcss]],
  SCSS: ['scss', [postcss]],
  LESS: ['less', [postcss]],
  HTML: ['html', [html, postcss, babel, estree]],
  Vue: ['vue', [html, postcss, babel, typescript, estree]],
  Markdown: ['markdown', [markdown]],
  YAML: ['yaml', [yaml]],
  GraphQL: ['graphql', [graphql]],
};

const sqlDialects: Record<string, 'sql' | 'mysql' | 'postgresql' | 'sqlite' | 'mariadb' | 'plsql' | 'transactsql'> = {
  SQL: 'sql', MySQL: 'mysql', PostgreSQL: 'postgresql', SQLite: 'sqlite', 'MariaDB SQL': 'mariadb', PLSQL: 'plsql', 'MS SQL': 'transactsql',
};

/** Languages whose nesting is in their brackets, so re-indenting cannot change what they do. */
export const reindentable = new Set(['C', 'C++', 'C#', 'Java', 'Go', 'Rust', 'PHP', 'Kotlin', 'Swift', 'Scala', 'Dart']);

export const hasFormatter = (language: string) => language in prettierFor || language in sqlDialects;

/** Full formatting. Throws when the code does not parse, so the caller can leave it untouched. */
export async function format(text: string, language: string, tabWidth: number, printWidth: number): Promise<string> {
  if (language in sqlDialects) {
    const { format: formatSql } = await import('sql-formatter');
    return formatSql(text, { language: sqlDialects[language], tabWidth, keywordCase: 'upper' });
  }
  const [parser, loaders] = prettierFor[language];
  const [prettier, ...plugins] = await Promise.all([import('prettier/standalone'), ...loaders.map((load) => load())]);
  const out = await prettier.format(text, {
    parser, plugins: plugins.map((p) => ((p as { default?: Plugin }).default ?? p) as Plugin), tabWidth, printWidth,
  });
  return out.trimEnd();
}
