import { expect, test } from 'vitest';
import { detectLanguage } from '../src/detect';

const cases: [string, string][] = [
  ['JavaScript', `const sum = (a, b) => a + b;\nconsole.log(sum(1, 2));`],
  ['JavaScript', `function greet(name) {\n  document.title = \`Hi \${name}\`;\n}`],
  ['TypeScript', `interface User { id: number; name: string }\nexport const get = async (id: number): Promise<User> => (await fetch('/u/' + id)).json();`],
  ['JSX', `export default function App() {\n  return <div className="app"><Card title="x" /></div>;\n}`],
  ['TSX', `type Props = { title: string };\nexport function Card({ title }: Props) {\n  return <h1 className="t">{title}</h1>;\n}`],
  ['Python', `def add(a, b):\n    return a + b\n\nprint(add(1, 2))`],
  ['Python', `import pandas as pd\n\ndf = pd.read_csv("x.csv")\nprint(df.head())`],
  ['Python', `for i in range(10):\n    print(i)`],
  ['HTML', `<!DOCTYPE html>\n<html>\n<body><p>Hi</p></body>\n</html>`],
  ['HTML', `<div class="card">\n  <h2>Title</h2>\n  <p>Body</p>\n</div>`],
  ['CSS', `.card {\n  color: red;\n  padding: 12px;\n}`],
  ['CSS', `body { margin: 0; font-size: 16px; }`],
  ['SCSS', `$gap: 12px;\n.card {\n  padding: $gap;\n  &:hover { color: red; }\n}`],
  ['JSON', `{"name": "shiru", "tags": ["a", "b"]}`],
  ['SQL', `SELECT name, count(*) FROM users\nWHERE active = 1\nGROUP BY name;`],
  ['Java', `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hi");\n  }\n}`],
  ['C#', `using System;\n\nclass Program {\n  static void Main() { Console.WriteLine("Hi"); }\n}`],
  ['C', `#include <stdio.h>\n\nint main(void) {\n  printf("Hi\\n");\n  return 0;\n}`],
  ['C++', `#include <iostream>\nusing namespace std;\nint main() {\n  cout << "Hi" << endl;\n}`],
  ['Go', `package main\n\nimport "fmt"\n\nfunc main() {\n\tx := 1\n\tfmt.Println(x)\n}`],
  ['Rust', `fn main() {\n    let mut v = vec![1, 2];\n    v.push(3);\n    println!("{:?}", v);\n}`],
  ['PHP', `<?php\n$name = "x";\necho "Hi $name";`],
  ['Ruby', `class Dog\n  attr_reader :name\n  def bark\n    puts "Woof"\n  end\nend`],
  ['Swift', `import SwiftUI\n\nstruct V: View {\n  @State var n = 0\n  var body: some View { Text("Hi") }\n}`],
  ['Kotlin', `data class User(val name: String)\n\nfun main() {\n    val u = User("A")\n    println(u)\n}`],
  ['Shell', `#!/bin/bash\nfor f in *.txt; do\n  echo "$f"\ndone`],
  ['Shell', `npm install vite\nnpm run dev`],
  ['YAML', `name: build\non:\n  push:\njobs:\n  - name: test\n    run: npm test`],
  ['Markdown', `# Title\n\nSome **bold** text and a [link](https://a.b).\n\n- one\n- two`],
  ['Dockerfile', `FROM node:22\nWORKDIR /app\nCOPY . .\nRUN npm ci\nCMD ["node", "x.js"]`],
];

test.each(cases)('%s: %s', (language, code) => expect(detectLanguage(code)).toBe(language));
test('prose stays plain', () => expect(detectLanguage('Hello there, this is just a note to myself.')).toBeNull());
