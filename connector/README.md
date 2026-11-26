# Margins connector for the Claude desktop app

Lets Claude read your notes with the private parts removed, keep parts of answers back into your notes, and show what it was sent.

- **Mac:** Apple Notes (one folder you choose), plus a markdown/text folder such as an Obsidian vault.
- **Windows:** a markdown/text folder such as an Obsidian vault. Apple Notes isn't available on Windows.

## Before you start

- The **Claude desktop app** (not claude.ai in a browser, and not the phone app).
- **Node.js**, the LTS version from [nodejs.org](https://nodejs.org). To check whether you already have it, open Terminal (Mac) or Command Prompt (Windows) and type `node -v`.

## Install

1. Download this repo: the green **Code** button, then **Download ZIP**. Unzip it.
2. **Quit Claude completely.** On a Mac, press Cmd+Q. On Windows, right-click Claude in the system tray and choose Quit.
3. In the `connector` folder, run the installer:
   - **Mac:** double-click `install-mac.command`. If macOS says it can't be opened, right-click it, choose Open, then Open again.
   - **Windows:** double-click `install-windows.bat`. If Windows warns you, click More info, then Run anyway.
4. Answer three questions: the Apple Notes folder (Mac only), your notes folder, and your private marker. Press Enter to keep a suggested answer.
5. Open Claude. Go to **Settings › Skills** (it may be under Capabilities) and upload `margins-skill.zip` from the `connector` folder.
6. If you have another connector that reads the same notes, such as an Apple Notes or Obsidian connector, turn it off. Otherwise Claude can see what you hid.
7. Start a new chat and ask: **"What notes do I have in Margins?"**

On a Mac, the first time Claude reads Apple Notes, macOS asks whether Claude can control Notes. Click Allow.

To change your answers later, run the installer again. To remove Margins, run `node install.js --uninstall` from the `connector` folder.

## Using it

| Say | What happens |
| --- | --- |
| "What notes do I have in Margins?" | A list of note names, with no content |
| "Use my trip note. What am I missing?" | Claude reads the note with your private parts removed |
| "Keep the second point." | Those exact words go into a **Kept** note (or `Kept.md`) and to the end of the source note, with the date and an AI label |
| "What did you send?" | The exact text Claude was given. It's also saved in `~/Margins/sent-log.md` |

## Troubleshooting

- **Claude says Margins isn't connected:** quit Claude completely and reopen it, then start a new chat. Check that Node.js is installed.
- **"Margins didn't respond":** look in Claude's log folder (Mac: `~/Library/Logs/Claude/`, Windows: `%APPDATA%\Claude\logs\`) for `mcp-server-margins.log`, and attach it to [an issue](../../../issues/new/choose).
- **macOS blocked access to Notes:** go to System Settings › Privacy & Security › Automation, find Claude, and turn on Notes.

## Why not a one-click extension file?

Claude also supports one-click extension files (`.mcpb`). In testing, the built-in Node.js that Claude uses for them didn't answer Claude's first message, and Margins timed out. Running Margins with your own Node.js fixed it. `manifest.json` is kept here so the one-click route can come back once that's sorted out.

## For developers

- `server/index.js`: the server. Its only dependency is the MCP SDK.
- `dist/margins-server.js`: the same server bundled into one file. This is what the installer copies. Rebuild it with `npm install && npx esbuild server/index.js --bundle --platform=node --target=node18 --outfile=dist/margins-server.js`.
- Settings are environment variables: `MARGINS_NOTES_FOLDER`, `MARGINS_MD_FOLDER`, `MARGINS_MARKER`, `MARGINS_LOG_DIR`.
