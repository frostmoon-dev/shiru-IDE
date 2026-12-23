# Shiru

A small, calm code editor for making clean pictures of code. Paste, look, save.

- **Paste anywhere.** The language is detected, stray indentation is removed, and the code is coloured and framed.
- **Tidy.** Full formatting for JavaScript, TypeScript, JSX, HTML, CSS, JSON, SQL, YAML and Markdown. Re-indenting for C, C++, C#, Java, Go, Rust, PHP, Kotlin, Swift, Scala and Dart. Spacing only for everything else.
- **Save PNG or copy image**, at up to 4x. The picture always holds the whole snippet, even when it is wider than the screen.
- **Focus view** hides everything but the code and its backdrop, for your own screenshots.
- **Eight themes**, each with a matching backdrop, plus four fonts and controls for spacing, corners, wrapping and line numbers.
- **Tabs, a searchable snippet library and line highlighting.** Click a line number to highlight it, shift-click for a range.

Snippets stay in your browser. Nothing is uploaded. Use **Back up** to move them to another browser.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes a static site to `dist/` that any web host can serve. `npm run build:single` packs everything into `dist-single/index.html`, one file that works offline with a double-click.

## Shortcuts

| Action | Windows / Linux | Mac |
| --- | --- | --- |
| Save PNG | Ctrl+S | ⌘S |
| Copy image | Ctrl+Enter | ⌘Enter |
| Focus view | Alt+Enter | ⌥Enter |
| New snippet | Alt+N | ⌥N |
| Tidy | Alt+Shift+F | ⌥⇧F |
| Highlight selected lines | Alt+H | ⌥H |

## Where things are

| File | What it does |
| --- | --- |
| `src/themes.ts` | Every colour. Add a theme here and it appears in the app |
| `src/render.ts` | Draws the exported image |
| `src/detect.ts` | Language detection |
| `src/tidy.ts` | Formatting and paste clean-up |
| `src/editor.ts` | The CodeMirror editor and line highlighting |
| `src/main.ts` | Ties the interface together |
