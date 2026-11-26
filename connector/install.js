#!/usr/bin/env node
// Margins installer for the Claude desktop app (Mac and Windows).
//   node install.js            set up or change settings
//   node install.js --uninstall
// It copies the Margins server to ~/Margins/app and adds it to Claude's config file,
// keeping everything else in that file. A backup is saved next to it first.
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const readline = require("readline");

const HOME = os.homedir();
const APP_DIR = path.join(HOME, "Margins", "app");
const SERVER_SRC = path.join(__dirname, "dist", "margins-server.js");
const SERVER_DST = path.join(APP_DIR, "margins-server.js");

function configPath() {
  if (process.env.MARGINS_CONFIG_PATH) return process.env.MARGINS_CONFIG_PATH; // for testing
  if (process.platform === "darwin") return path.join(HOME, "Library", "Application Support", "Claude", "claude_desktop_config.json");
  if (process.platform === "win32") return path.join(process.env.APPDATA || path.join(HOME, "AppData", "Roaming"), "Claude", "claude_desktop_config.json");
  return path.join(HOME, ".config", "Claude", "claude_desktop_config.json");
}

let LINES = null;
async function ask(rl, q, def) {
  process.stdout.write(def !== undefined && def !== "" ? `${q} [${def}]: ` : `${q}: `);
  if (!LINES) LINES = rl[Symbol.asyncIterator]();
  const r = await LINES.next();
  let a = r.done ? "" : String(r.value).trim();
  if (!process.stdin.isTTY) process.stdout.write(a + "\n");
  return a === "" ? (def || "") : a === "-" ? "" : a;
}

function readConfig(p) {
  if (!fs.existsSync(p)) return {};
  const raw = fs.readFileSync(p, "utf8").trim();
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch (e) { throw new Error(`Claude's config file isn't valid JSON, so I didn't touch it:\n  ${p}\nFix or remove it, then run this again.`); }
}

function writeConfig(p, cfg) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (fs.existsSync(p)) fs.copyFileSync(p, p.replace(/\.json$/, ".before-margins.json"));
  fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n");
}

async function main() {
  const cfgPath = configPath();
  console.log("\nMargins setup\n");

  if (process.argv.includes("--uninstall")) {
    const cfg = readConfig(cfgPath);
    if (cfg.mcpServers && cfg.mcpServers.margins) {
      delete cfg.mcpServers.margins;
      writeConfig(cfgPath, cfg);
      console.log("Removed Margins from Claude. Your notes, Kept note and log weren't touched.");
    } else console.log("Margins wasn't set up in Claude, so there was nothing to remove.");
    console.log("Quit Claude completely and reopen it.\n");
    return;
  }

  if (!fs.existsSync(SERVER_SRC)) throw new Error("Can't find dist/margins-server.js. Run this from inside the connector folder you downloaded.");

  console.log("Before you start: quit Claude completely (Mac: Cmd+Q. Windows: right-click Claude in the tray and choose Quit).");
  console.log("Press Enter to accept the value in [brackets]. Type - to leave something empty.\n");

  const existing = (readConfig(cfgPath).mcpServers || {}).margins;
  const prev = (existing && existing.env) || {};
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  let notesFolder = "";
  if (process.platform === "darwin") {
    notesFolder = await ask(rl, "Apple Notes folder Margins may read", prev.MARGINS_NOTES_FOLDER !== undefined ? prev.MARGINS_NOTES_FOLDER : "Margins");
  }
  let mdFolder = await ask(rl, "Folder of markdown or text files Margins may read (an Obsidian vault works). Full path, or - for none",
    prev.MARGINS_MD_FOLDER || (process.platform === "darwin" ? "" : path.join(HOME, "Margins", "notes")));
  mdFolder = mdFolder.replace(/^~(?=$|[\\/])/, HOME).replace(/^"(.*)"$/, "$1");
  const marker = await ask(rl, "Private marker: everything after it on a line stays on your computer", prev.MARGINS_MARKER || "//");
  rl.close();

  if (!notesFolder && !mdFolder) throw new Error("Pick at least one place for Margins to read from.");
  if (mdFolder && !fs.existsSync(mdFolder)) { fs.mkdirSync(mdFolder, { recursive: true }); console.log(`Made the folder ${mdFolder}`); }

  fs.mkdirSync(APP_DIR, { recursive: true });
  fs.copyFileSync(SERVER_SRC, SERVER_DST);

  const cfg = readConfig(cfgPath);
  cfg.mcpServers = cfg.mcpServers || {};
  const env = { MARGINS_MARKER: marker };
  if (notesFolder) env.MARGINS_NOTES_FOLDER = notesFolder;
  if (mdFolder) env.MARGINS_MD_FOLDER = mdFolder;
  cfg.mcpServers.margins = { command: process.execPath, args: [SERVER_DST], env };
  writeConfig(cfgPath, cfg);

  console.log("\nDone. Margins is set up.");
  if (notesFolder) console.log(`  Apple Notes folder: ${notesFolder}${process.platform === "darwin" ? " (make it in Notes if it doesn't exist)" : ""}`);
  if (mdFolder) console.log(`  Files folder: ${mdFolder}`);
  console.log(`  Marker: ${marker || "(off)"}`);
  console.log(`  Log of what's sent: ${path.join(HOME, "Margins", "sent-log.md")}`);
  console.log("\nNext:");
  console.log("  1. Open Claude and add the skill: Settings > Skills (or Capabilities) > upload margins-skill.zip");
  console.log("  2. Turn off any other connector that reads the same notes.");
  console.log("  3. Start a new chat and ask: What notes do I have in Margins?\n");
}

main().catch(e => { console.error("\n" + (e.message || e) + "\n"); process.exit(1); });
