/**
 * Guesses a language from its text. Each rule adds its weight once, however often it matches,
 * so one long file cannot win on repetition alone.
 */
type Rule = [RegExp, number];

const js: Rule[] = [
  [/\b(const|let)\s+(\w+|[{[][^=\n]*[}\]])\s*=/, 5], [/=>/, 2], [/\bfunction\s*\*?\s*\w*\s*\(/, 2], [/\bconsole\.\w+\(/, 4], [/===|!==/, 3],
  [/\brequire\(['"]/, 4], [/^\s*import\s[^;\n]*\sfrom\s+['"]/m, 4], [/^\s*export\s+(default|const|function|class|async)\b/m, 3],
  [/\bdocument\.|\bwindow\./, 3], [/\bawait\s/, 1], [/`[^`]*\$\{/, 3], [/\bnew Promise\b|\basync\s+(function|\()/, 3],
];
const ts: Rule[] = [
  [/^\s*(export\s+)?interface\s+\w+[^{\n]*\{/m, 3], [/^\s*(export\s+)?type\s+\w+(<[^>]+>)?\s*=/m, 5], [/[\w)?\]]\s*:\s*(string|number|boolean|void|unknown|any|never)\b(\[\])?/, 5],
  [/\bas\s+(const|string|number|unknown|any|[A-Z]\w+)\b/, 3], [/\b(private|public|readonly)\s+\w+\s*[:(]/, 2], [/\)\s*:\s*(Promise|Array|Record|Map|Set)</, 4], [/^\s*import\s+type\b/m, 5],
  [/\b(const|let)\s+\w+\s*:\s*[A-Z]\w*/, 4],
];
const jsx: Rule[] = [[/(return|=>|\()\s*\(?\s*<[A-Za-z>]/, 5], [/\bclassName=/, 6], [/<[A-Z]\w*\s+\w+=/, 2]];

const rules: Record<string, Rule[]> = {
  JavaScript: js,
  TypeScript: [...js, ...ts],
  JSX: [...js, ...jsx],
  TSX: [...js, ...ts, ...jsx],
  Python: [
    [/^\s*(async\s+)?def\s+\w+\(.*\)\s*(->\s*[^:]+)?:\s*(#.*)?$/m, 8], [/^\s*class\s+\w+(\([^)]*\))?:\s*$/m, 6], [/^\s*(if|elif|for|while|with|try|except|else)\b[^{\n]*:\s*(#.*)?$/m, 4],
    [/^\s*from\s+[\w.]+\s+import\s/m, 6], [/^import\s+[\w.]+(\s+as\s+\w+)?\s*$/m, 5], [/\bprint\(/, 2], [/\bself\./, 3], [/\b(None|True|False)\b/, 3], [/__\w+__/, 4], [/\bf["']/, 2], [/^\s*@\w+/m, 1],
  ],
  HTML: [[/^\s*<!doctype html/i, 20], [/<(html|head|body|div|span|section|main|nav|p|a|ul|li|button|form|h[1-6]|script|style|img|input|table)\b[^>]*>/i, 6], [/<\/(div|p|a|ul|li|section|body|html|button|h[1-6]|table)>/i, 5], [/\sclass="/, 2]],
  CSS: [[/^\s*[.#]?[\w-]+([\s>+~:.,#[\]="*()-]+[\w-]*)*\s*\{\s*$/m, 1], [/^\s*[a-z-]+\s*:\s*[^;{}\n]+;\s*$/m, 2], [/^\s*(@media|@keyframes|@font-face|@import|@supports)\b/m, 8], [/^\s*[.#][\w-]+[^{}\n;=()]*\{/m, 6], [/^\s*(:root|body|html|\*)[^{\n]*\{/m, 6], [/\b\d+(px|rem|em|vh|vw)\b/, 3], [/\b(color|display|margin|padding|font-size|background)\s*:/, 5]],
  SCSS: [[/^\s*\$[\w-]+\s*:/m, 10], [/^\s*@(mixin|include|use|extend)\b/m, 12], [/&[:.-]/, 5], [/\b\d+(px|rem|em)\b/, 2], [/\b(color|display|margin|padding)\s*:/, 3]],
  SQL: [[/^\s*select\b[\s\S]+?\bfrom\b/im, 10], [/^\s*insert\s+into\b/im, 10], [/^\s*create\s+(or\s+replace\s+)?(table|view|index|function)\b/im, 10], [/^\s*(update\s+\w+\s+set|delete\s+from|alter\s+table)\b/im, 10], [/\b(group|order)\s+by\b/i, 4], [/\b(inner|left|right)\s+join\b/i, 4], [/^\s*with\s+\w+\s+as\s*\(/im, 6]],
  Java: [[/\bpublic\s+(static\s+)?(final\s+)?(class|interface|enum|record|void)\b/, 6], [/\bSystem\.out\.print/, 10], [/^\s*import\s+(static\s+)?(java|javax|org|com)\.[\w.*]+;/m, 10], [/^\s*package\s+[\w.]+;/m, 7], [/@Override\b/, 6], [/\bString\[?\]?\s+\w+/, 3], [/\bprivate\s+(static\s+)?(final\s+)?[A-Z]\w*(<.*>)?\s+\w+/, 3], [/\bnew\s+(ArrayList|HashMap|Scanner)\b/, 6]],
  'C#': [[/^\s*using\s+[A-Z][\w.]*;/m, 9], [/^\s*namespace\s+[\w.]+/m, 6], [/\bConsole\.(Write|Read)/, 10], [/\{\s*get;/, 9], [/\bpublic\s+(static\s+|async\s+|override\s+)*(class|void|string|int|bool|Task|record)\b/, 5], [/\bstring\s+\w+\s*[=;,)]/, 3], [/\bvar\s+\w+\s*=\s*(new|await)\b/, 2]],
  C: [[/^\s*#include\s*<(stdio|stdlib|string|math|stdint|stdbool|ctype|unistd|assert)\.h>/m, 11], [/^\s*#include\b/m, 4], [/\bprintf\(/, 3], [/\b(malloc|free|sizeof)\s*\(/, 3], [/\bint\s+main\s*\(/, 4], [/\b(struct|char|int|void)\s*\*\s*\w+/, 3], [/^\s*#define\b/m, 3]],
  'C++': [[/^\s*#include\s*<(iostream|vector|string|map|memory|algorithm|unordered_map|set|queue)>/m, 12], [/^\s*#include\b/m, 4], [/\bstd::/, 10], [/\bcout\s*<<|\bcin\s*>>/, 8], [/\btemplate\s*</, 8], [/\busing\s+namespace\b/, 10], [/\bint\s+main\s*\(/, 4], [/\bauto\s*[&*]?\s*\w+\s*[=:]/, 3], [/\bnullptr\b/, 5]],
  Go: [[/^\s*package\s+\w+\s*$/m, 9], [/^\s*func\s+(\([^)]*\)\s*)?\w+\(/m, 7], [/:=/, 4], [/\bfmt\.\w+/, 6], [/\bif\s+err\s*!=\s*nil\b/, 9], [/\bchan\s|\bgo\s+func\b|\bdefer\b/, 5], [/^\s*type\s+\w+\s+(struct|interface)\b/m, 9]],
  Rust: [[/\bfn\s+\w+(<[^>]*>)?\s*\(/, 6], [/\blet\s+mut\b/, 9], [/\bimpl(<[^>]*>)?\s+\w+/, 7], [/\b(println|vec|format|panic)!/, 9], [/^\s*use\s+(std|crate|super|\w+)::/m, 8], [/->\s*(Self|Result|Option|&|i32|u\d+|String|bool)/, 5], [/\bpub\s+(fn|struct|enum|mod)\b/, 7], [/&(mut\s|str\b|self\b)/, 4], [/^\s*#\[\w+/m, 5]],
  PHP: [[/<\?php/, 25], [/\$\w+\s*=[^=]/, 4], [/\$this->/, 9], [/\becho\s+['"$]/, 3], [/\$\w+->\w+/, 4]],
  Ruby: [[/^\s*def\s+[\w.?!]+(\(.*\))?\s*$/m, 7], [/^\s*end\s*$/m, 5], [/\bputs\s/, 5], [/\bdo\s*\|\w+(,\s*\w+)*\|/, 9], [/^\s*require(_relative)?\s+['"]/m, 6], [/\battr_(accessor|reader|writer)\b/, 9], [/\.(each|nil\?|empty\?)/, 3], [/^\s*(module|class)\s+[A-Z]\w*(\s*<\s*[\w:]+)?\s*$/m, 4]],
  Swift: [[/^\s*import\s+(SwiftUI|UIKit|Foundation|Combine)\b/m, 14], [/\bfunc\s+\w+\(.*\)\s*(async\s*)?(throws\s*)?(->\s*[\w[\]?]+\s*)?\{/, 6], [/\bguard\s+let\b|\bif\s+let\b/, 6], [/\bvar\s+body\s*:\s*some\s+View\b/, 14], [/@(State|Published|main|Binding|ObservedObject)\b/, 7], [/\blet\s+\w+\s*:\s*(String|Int|Double|Bool|\[)/, 5]],
  Kotlin: [[/\bfun\s+(<\w+>\s*)?[\w.]+\(/, 9], [/\bval\s+\w+/, 5], [/\bdata\s+class\b/, 10], [/\bwhen\s*(\([^)]*\))?\s*\{/, 6], [/\bprintln\(/, 2], [/^\s*import\s+(kotlin|android|androidx)\./m, 10], [/\?\.\w+|\?:/, 1]],
  Shell: [[/^#!.*\b(ba|z)?sh\b/, 25], [/^\s*(sudo|apt(-get)?|npm|npx|yarn|pnpm|pip3?|git|cd|mkdir|curl|chmod|export|echo|docker|brew)\s+[\w\-."'$@/]/m, 6], [/\$\{?\w+\}?/, 1], [/^\s*(fi|done|esac)\s*$/m, 8], [/\bif\s+\[\[?\s/, 8], [/\s\|\s*(grep|awk|sed|xargs|sort|head)\b/, 7]],
  YAML: [[/^---\s*$/m, 5], [/^[\w-]+:\s*$/m, 4], [/^\s*-\s+[\w"'-]+:\s/m, 5], [/^\s*[\w-]+:\s+[^{};]+$/m, 3]],
  Markdown: [[/^#{1,6}\s+\S.*$/m, 4], [/^```/m, 9], [/\[[^\]\n]+\]\([^)\n]+\)/, 6], [/^\s*[-*]\s+\w[^:;{]*$/m, 3], [/\*\*[^*\n]+\*\*/, 5], [/^>\s/m, 3]],
  Dockerfile: [[/^FROM\s+[\w./:-]+/m, 10], [/^(RUN|COPY|WORKDIR|ENTRYPOINT|CMD|ENV|EXPOSE)\s/m, 7]],
  Lua: [[/\blocal\s+(function\s+)?\w+/, 6], [/\bthen\s*$/m, 4], [/^\s*end\)?\s*$/m, 3], [/\.\.\s*["\w]/, 2], [/~=/, 5]],
  XML: [[/^\s*<\?xml/, 25]],
};

export function detectLanguage(source: string): string | null {
  const text = source.slice(0, 20000).trim();
  if (text.length < 8) return null;

  if (/^[[{]/.test(text)) {
    try {
      JSON.parse(source);
      return 'JSON';
    } catch { /* not JSON: carry on */ }
  }

  let best: string | null = null;
  let top = 0;
  // Generics such as Promise<User> look like tags, so JSX also needs a tag that closes.
  const closesTag = /<\/[\w.]*>|\/>/.test(text);
  for (const [name, list] of Object.entries(rules)) {
    if ((name === 'JSX' || name === 'TSX') && !closesTag) continue;
    let score = 0;
    for (const [pattern, weight] of list) if (pattern.test(text)) score += weight;
    // On a tie the earlier, plainer language stays: JavaScript before TypeScript before TSX.
    if (score > top) [best, top] = [name, score];
  }
  return top >= 5 ? best : null;
}
