import { LanguageDescription, type LanguageSupport } from '@codemirror/language';
import { languages } from '@codemirror/language-data';

export const popular = [
  'JavaScript', 'TypeScript', 'JSX', 'TSX', 'Python', 'HTML', 'CSS', 'JSON', 'SQL', 'Java', 'C', 'C++', 'C#',
  'Go', 'Rust', 'PHP', 'Ruby', 'Swift', 'Kotlin', 'Shell', 'YAML', 'Markdown',
];

export const allLanguages = languages.map((l) => l.name).sort((a, b) => a.localeCompare(b));

export const PLAIN = 'Plain text';

export const describe = (name: string): LanguageDescription | undefined => languages.find((l) => l.name === name);

export async function loadLanguage(name: string): Promise<LanguageSupport | null> {
  return (await describe(name)?.load()) ?? null;
}

export const languageFromFilename = (file: string): string | null =>
  LanguageDescription.matchFilename(languages, file)?.name ?? null;

const preferred: Record<string, string> = {
  JavaScript: 'js', TypeScript: 'ts', Python: 'py', HTML: 'html', 'C++': 'cpp', C: 'c', Shell: 'sh', YAML: 'yml', Ruby: 'rb', Markdown: 'md',
  Kotlin: 'kt', JSON: 'json', PHP: 'php',
};

export const extensionFor = (name: string): string => preferred[name] ?? describe(name)?.extensions[0] ?? 'txt';
