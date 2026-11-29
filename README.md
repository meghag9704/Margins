# Margins

Hide what AI shouldn't see. Keep what it gets right.

Don't want to share everything in a doc with AI? Mark it up or scratch it out, and the AI only sees what you want it to see. And when AI gives you something useful, easily add it back to your notes for reference.

Margins is a filter between your notes and AI, both ways:

1. **Hide what you don't want AI to see.** Put `//` (or your own marker) in front of anything that's just for you. Margins takes it out on your device before Claude, ChatGPT, Gemini or Copilot sees the note.
2. **Keep what AI gets right.** Save only the parts of a response you want, back into your notes, labeled as AI.

No new app, no account, nothing stored on our end. Free and open source.

**Try it without installing anything:** open the website's **Use it** tab (link in the About box on the right of this page).

**Status: public beta, December 2026.** It works, but expect rough edges. Please [tell us what breaks](../../issues/new/choose).

## What it does

| | |
| --- | --- |
| **Hide** | Everything after your marker on a line stays on your computer. `//` is the default, and you can choose another. In Google Docs, highlights, text colors and strikethrough can count as private too |
| **Ask** | Ask about a note the way you normally would |
| **Keep** | Say "keep that" (or paste it in Google Docs) and the exact words go back into your notes, labeled as from AI |
| **Check** | Ask "what did you send?" to see what went out, word for word |

## Pick your setup

| You use | Install | Guide |
| --- | --- | --- |
| **Any browser**, just trying it out | Nothing. Open the website and go to **Use it** | [docs/index.html](docs/index.html) |
| **Chrome** (or Edge, Brave, Arc) with Claude, ChatGPT, Gemini or Copilot in the browser. Also the easiest way to use Google Docs: copy and paste | Load unpacked | [browser-extension](browser-extension/README.md) |
| Claude desktop app on a **Mac**, with Apple Notes, Obsidian or a folder of notes | `connector/install-mac.command` | [connector](connector/README.md) |
| Claude desktop app on **Windows**, with Obsidian or a folder of notes | `connector/install-windows.bat` | [connector](connector/README.md) |
| **Google Docs**, with any AI | Paste four files into Apps Script | [google-docs](google-docs/README.md) |
| **iPhone**, with any AI | Two Shortcuts | [docs/iphone-shortcuts.md](docs/iphone-shortcuts.md) |

Testing the beta? Start with [TESTERS.md](TESTERS.md).

## One set of rules everywhere

Write your rules once, in a note called **Margins rules**:

```
marker: [me]
highlight: yellow
text color: red
strikethrough: no
```

Put it in your Apple Notes Margins folder or your notes folder (`Margins rules.md`), and it syncs like any other note. The connector reads its marker from that note. The Chrome extension can import the note (Rules › Use these), and its rules sync through Chrome. Still to do: the iPhone shortcuts use `//` only, and Google Docs keeps its own rules.

## What Margins can and can't promise

It can promise:
- Text you marked private never reaches the AI **through Margins**.
- It reads only the folder or doc you point it at.
- Nothing goes to a Margins server, because there isn't one.

It can't promise:
- Protection for anything that reaches the AI another way, such as another notes connector, an attached file, or a pasted note.
- Anything about what happens after the text is sent. From then on, the AI company's own settings apply.

More in [PRIVACY.md](PRIVACY.md).

## Repo layout

```
browser-extension/  Chrome extension for claude.ai, chatgpt.com, Gemini, Copilot
connector/     Claude desktop connector and skill (Mac and Windows)
google-docs/   Google Docs sidebar (Apps Script)
docs/          the Margins website (index.html) and the iPhone guide
```

## Website

`docs/index.html` is the Margins website. To put it online for free, go to **Settings › Pages** in this repo, choose **Deploy from a branch**, then `main` and `/docs`.

## License

MIT. See [LICENSE](LICENSE). Made by Megha Goel.
