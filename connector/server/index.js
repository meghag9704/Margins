#!/usr/bin/env node
// Margins V2: a local connector for Claude desktop.
// Reads notes with the // parts removed, keeps what you choose, logs what was sent.
// No dependencies, no network. Everything stays on this Mac.
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

const VERSION = "0.3.0";
const clean = v => { v = String(v || "").trim(); return v.includes("${") ? "" : v; };
const NOTES_FOLDER = clean(process.env.MARGINS_NOTES_FOLDER);
const MD_FOLDER = clean(process.env.MARGINS_MD_FOLDER);
const MARKER = (process.env.MARGINS_MARKER === undefined || process.env.MARGINS_MARKER.includes("${")) ? "//" : process.env.MARGINS_MARKER.trim();
const LOG_DIR = (process.env.MARGINS_LOG_DIR || "").trim() || path.join(os.homedir(), "Margins");
const LOG_FILE = path.join(LOG_DIR, "sent-log.md");
const APPLE_ON = NOTES_FOLDER !== "" && process.platform === "darwin" && process.env.MARGINS_DISABLE_APPLE !== "1";
const MD_ON = MD_FOLDER !== "";
const KEPT_NAME = "Kept";

// ---------- the // rule ----------
// Anything after the marker (default //, set with MARGINS_MARKER) is hidden; a line that starts with it is hidden whole.
// The // in https:// (or any "://") does not count.
let CURRENT_MARKER = MARKER;
function mark(line) {
  const MARKER = CURRENT_MARKER;
  if (!MARKER) return -1;
  let from = 0;
  while (true) {
    const i = line.indexOf(MARKER, from);
    if (i < 0) return -1;
    if (MARKER === "//" && i > 0 && line[i - 1] === ":") { from = i + 2; continue; }
    return i;
  }
}
function strip(text) {
  const out = [];
  let hidden = 0;
  for (const line of String(text).replace(/\r\n?/g, "\n").split("\n")) {
    const i = mark(line);
    if (i < 0) { out.push(line); continue; }
    hidden++;
    const kept = line.slice(0, i).replace(/\s+$/, "");
    if (kept.trim() !== "") out.push(kept);
  }
  return { text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), hidden };
}

// ---------- Apple Notes (via osascript / JXA) ----------
function jxa(script, args) {
  return new Promise((resolve, reject) => {
    execFile("osascript", ["-l", "JavaScript", "-e", script, ...args],
      { maxBuffer: 32 * 1024 * 1024, timeout: 60000 },
      (err, stdout, stderr) => {
        if (err) {
          const msg = String(stderr || err.message);
          if (/-1743|not allowed|Not authorized/i.test(msg)) {
            return reject(new Error("macOS blocked access to Notes. Open System Settings > Privacy & Security > Automation and allow Claude to control Notes, then try again."));
          }
          return reject(new Error("Apple Notes error: " + msg.trim()));
        }
        try { resolve(JSON.parse(stdout || "null")); } catch (e) { resolve(stdout.trim()); }
      });
  });
}
const JXA_FOLDER = `
function folder(app, name, create) {
  var f = app.folders.whose({name: name});
  if (f.length) return f[0];
  if (!create) return null;
  var nf = app.Folder({name: name}); app.folders.push(nf); return app.folders.whose({name: name})[0];
}`;
const appleNotes = {
  async list() {
    return jxa(`${JXA_FOLDER}
function run(argv){ var app=Application('Notes'); var f=folder(app, argv[0], false); if(!f) return JSON.stringify([]);
  var ns=f.notes(); var out=[]; for (var i=0;i<ns.length;i++){ out.push({name: ns[i].name(), modified: ns[i].modificationDate().toISOString()}); }
  return JSON.stringify(out); }`, [NOTES_FOLDER]);
  },
  async read(name) {
    return jxa(`${JXA_FOLDER}
function run(argv){ var app=Application('Notes'); var f=folder(app, argv[0], false); if(!f) return JSON.stringify(null);
  var ns=f.notes.whose({name: argv[1]}); if(!ns.length) return JSON.stringify(null);
  return JSON.stringify(ns[0].plaintext()); }`, [NOTES_FOLDER, name]);
  },
  async append(name, html, createIfMissing) {
    return jxa(`${JXA_FOLDER}
function run(argv){ var app=Application('Notes'); var f=folder(app, argv[0], true);
  var ns=f.notes.whose({name: argv[1]});
  if(!ns.length){ if(argv[3]!=='1') return JSON.stringify(false);
    var n=app.Note({name: argv[1], body: '<div><h1>'+argv[1]+'</h1></div>'}); f.notes.push(n); ns=f.notes.whose({name: argv[1]}); }
  var note=ns[0]; note.body = note.body() + argv[2]; return JSON.stringify(true); }`,
      [NOTES_FOLDER, name, html, createIfMissing ? "1" : "0"]);
  },
};

// ---------- Markdown folder ----------
const MD_EXT = /\.(md|markdown|txt)$/i;
function mdRoot() { return path.resolve(MD_FOLDER.replace(/^~(?=$|\/)/, os.homedir())); }
function mdSafe(rel) {
  const root = mdRoot();
  const p = path.resolve(root, rel);
  if (p !== root && !p.startsWith(root + path.sep)) throw new Error("That path is outside your Margins folder.");
  return p;
}
function mdList() {
  const root = mdRoot();
  const out = [];
  (function walk(dir, depth) {
    if (depth > 6 || out.length > 2000) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (MD_EXT.test(e.name)) {
        const st = fs.statSync(full);
        out.push({ name: path.relative(root, full), modified: st.mtime.toISOString() });
      }
    }
  })(root, 0);
  return out;
}

// ---------- resolving a note by id or name ----------
async function allNotes() {
  const notes = [];
  const errors = [];
  if (APPLE_ON) {
    try { for (const n of await appleNotes.list()) notes.push({ id: "apple:" + n.name, source: "Apple Notes", ...n }); }
    catch (e) { errors.push(e.message); }
  }
  if (MD_ON) {
    try { for (const n of mdList()) notes.push({ id: "md:" + n.name, source: "Markdown folder", ...n }); }
    catch (e) { errors.push("Markdown folder error: " + e.message); }
  }
  notes.sort((a, b) => (b.modified || "").localeCompare(a.modified || ""));
  return { notes, errors };
}
async function resolve(ref) {
  ref = String(ref || "").trim();
  if (!ref) throw new Error("Say which note.");
  if (ref.startsWith("apple:") || ref.startsWith("md:")) return { id: ref, matches: null };
  const { notes } = await allNotes();
  const low = ref.toLowerCase().replace(MD_EXT, "");
  const exact = notes.filter(n => n.name.toLowerCase().replace(MD_EXT, "") === low);
  if (exact.length === 1) return { id: exact[0].id };
  const part = exact.length ? exact : notes.filter(n => n.name.toLowerCase().includes(low));
  if (part.length === 1) return { id: part[0].id };
  return { id: null, matches: part.slice(0, 20) };
}
async function readRaw(id) {
  if (id.startsWith("apple:")) {
    if (!APPLE_ON) throw new Error("Apple Notes isn't turned on in Margins settings.");
    const t = await appleNotes.read(id.slice(6));
    if (t === null) throw new Error(`No note called "${id.slice(6)}" in the "${NOTES_FOLDER}" folder.`);
    return t;
  }
  if (id.startsWith("md:")) {
    if (!MD_ON) throw new Error("No markdown folder is set in Margins settings.");
    const p = mdSafe(id.slice(3));
    if (!fs.existsSync(p)) throw new Error(`No file called "${id.slice(3)}" in your Margins folder.`);
    return fs.readFileSync(p, "utf8");
  }
  throw new Error("Unknown note id.");
}

// ---------- the log of what was sent ----------
function logSent(entry) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const block = `\n## ${entry.at} · ${entry.what}\n\n${entry.hidden} hidden part${entry.hidden === 1 ? "" : "s"} removed.\n\n~~~text\n${entry.text}\n~~~\n`;
  if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, "# Margins: context sent\n\nEverything Margins gave Claude, word for word.\n");
  fs.appendFileSync(LOG_FILE, block);
}
function readLog(n) {
  if (!fs.existsSync(LOG_FILE)) return [];
  const raw = fs.readFileSync(LOG_FILE, "utf8");
  const parts = raw.split(/\n(?=## )/).slice(1);
  return parts.slice(-n);
}

// ---------- keep ----------
function today() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function keptHtml(text, question, from) {
  const head = `<b>AI · ${today()}</b>` + (question ? ` · ${esc(question)}` : "") + (from ? ` · from “${esc(from)}”` : "");
  const body = String(text).split("\n").map(l => `<div>${l.trim() ? esc(l) : "<br>"}</div>`).join("");
  return `<div><br></div><div>${head}</div>${body}`;
}
function keptMd(text, question, from) {
  const head = `**AI · ${today()}**` + (question ? ` · ${question}` : "") + (from ? ` · from “${from}”` : "");
  return `\n\n${head}\n\n${String(text).split("\n").map(l => "> " + l).join("\n")}\n`;
}

// ---------- the shared "Margins rules" note ----------
// A note (Apple Notes) or file ("Margins rules.md") with a line like "marker: [me]".
// It syncs like any other note, so the same rules reach every device.
const RULES_NAME = "Margins rules";
let rulesSource = "installer setting";
async function loadSharedRules() {
  let text = null;
  try {
    if (APPLE_ON) text = await appleNotes.read(RULES_NAME);
    if (text == null && MD_ON) {
      for (const n of [RULES_NAME + ".md", RULES_NAME + ".txt"]) {
        const p = mdSafe(n);
        if (fs.existsSync(p)) { text = fs.readFileSync(p, "utf8"); break; }
      }
    }
  } catch (e) { text = null; }
  const m = text != null && /^\s*marker\s*:\s*(.*?)\s*$/im.exec(text);
  if (m) { CURRENT_MARKER = /^none$/i.test(m[1]) ? "" : m[1]; rulesSource = `the "${RULES_NAME}" note`; }
  else { CURRENT_MARKER = MARKER; rulesSource = "installer setting"; }
}

// ---------- tools ----------
const TOOLS = [
  {
    name: "margins_list_notes",
    description: "List the notes Margins can share (newest first). Use this to find the note the person means. Returns names only, never content.",
    inputSchema: { type: "object", properties: { search: { type: "string", description: "Optional words to filter note names" } } },
  },
  {
    name: "margins_read_note",
    description: "Read one note with the person's private parts removed. Anything after the person's private marker (usually //) is removed on the device before you see the note. This is the only way to read the person's notes. Never ask for the hidden parts.",
    inputSchema: { type: "object", properties: { note: { type: "string", description: "The note's id from margins_list_notes, or its name" } }, required: ["note"] },
  },
  {
    name: "margins_keep",
    description: "Save part of your answer into the person's notes when they say 'keep that' or similar. Pass the exact words they chose, copied verbatim; do not rewrite. It goes into the Kept note and, if a source note is given, at the end of that note too.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "The exact text to keep, verbatim" },
        question: { type: "string", description: "The question that produced it, in the person's words, short" },
        source_note: { type: "string", description: "Id or name of the note this conversation was about, if any" },
      },
      required: ["text"],
    },
  },
  {
    name: "margins_show_sent",
    description: "Show exactly what Margins gave you, word for word, from its local log. Use when the person asks what was sent or shared.",
    inputSchema: { type: "object", properties: { count: { type: "number", description: "How many recent entries (default 3)" } } },
  },
];

function ok(text) { return { content: [{ type: "text", text }] }; }
function fail(text) { return { content: [{ type: "text", text }], isError: true }; }

async function callTool(name, args) {
  args = args || {};
  if (!APPLE_ON && !MD_ON && name !== "margins_show_sent") {
    return fail("Margins has no notes source set. In Claude: Settings > Extensions > Margins, set an Apple Notes folder or a markdown folder.");
  }
  if (name === "margins_list_notes") {
    const { notes, errors } = await allNotes();
    const q = String(args.search || "").toLowerCase();
    const list = notes.filter(n => !q || n.name.toLowerCase().includes(q)).filter(n => !(n.source === "Apple Notes" && n.name === KEPT_NAME)).filter(n => n.name.replace(/\.(md|txt)$/i, "") !== RULES_NAME);
    const lines = list.slice(0, 100).map(n => `- ${n.name}  (id: ${n.id}, ${n.source}, edited ${n.modified.slice(0, 10)})`);
    const where = [APPLE_ON ? `Apple Notes folder "${NOTES_FOLDER}"` : null, MD_ON ? `markdown folder ${mdRoot()}` : null].filter(Boolean).join(" and ");
    return ok((lines.length ? `Notes in ${where}:\n` + lines.join("\n") : `No notes found in ${where}.`) + (errors.length ? "\n\nProblems: " + errors.join(" ") : ""));
  }
  if (name === "margins_read_note") {
    const r = await resolve(args.note);
    if (!r.id) {
      if (!r.matches || !r.matches.length) return fail(`No note matches "${args.note}". Use margins_list_notes to see what's there.`);
      return fail(`More than one note matches "${args.note}":\n` + r.matches.map(n => `- ${n.name} (id: ${n.id})`).join("\n") + "\nAsk which one, then call again with its id.");
    }
    await loadSharedRules();
    const s = strip(await readRaw(r.id));
    const label = r.id.replace(/^(apple|md):/, "");
    logSent({ at: today() + " " + new Date().toTimeString().slice(0, 5), what: label, text: s.text, hidden: s.hidden });
    return ok(`Note: ${label}\n${s.hidden ? `(${s.hidden} private part${s.hidden === 1 ? " was" : "s were"} removed by Margins. Don't guess at them or ask for them.)` : "(Nothing was hidden.)"}\n\n${s.text || "(The visible part of this note is empty.)"}`);
  }
  if (name === "margins_keep") {
    const text = String(args.text || "").trim();
    if (!text) return fail("Nothing to keep.");
    const q = args.question ? String(args.question).trim() : "";
    let src = null;
    if (args.source_note) { const r = await resolve(args.source_note); src = r.id; }
    const srcLabel = src ? src.replace(/^(apple|md):/, "") : "";
    const done = [];
    // Kept note: Apple Notes if on, else markdown.
    if (APPLE_ON && (!src || src.startsWith("apple:") || !MD_ON)) {
      await appleNotes.append(KEPT_NAME, keptHtml(text, q, srcLabel), true);
      done.push(`the "${KEPT_NAME}" note in Apple Notes (folder "${NOTES_FOLDER}")`);
    } else if (MD_ON) {
      const p = mdSafe("Kept.md");
      if (!fs.existsSync(p)) fs.writeFileSync(p, "# Kept\n");
      fs.appendFileSync(p, keptMd(text, q, srcLabel));
      done.push("Kept.md in your markdown folder");
    }
    if (src && src.startsWith("apple:") && APPLE_ON) {
      const okd = await appleNotes.append(src.slice(6), keptHtml(text, q, ""), false);
      if (okd) done.push(`the end of "${srcLabel}"`);
    } else if (src && src.startsWith("md:") && MD_ON) {
      const p = mdSafe(src.slice(3));
      if (fs.existsSync(p)) { fs.appendFileSync(p, keptMd(text, q, "")); done.push(`the end of ${srcLabel}`); }
    }
    return ok("Kept. Saved to " + done.join(" and ") + ".");
  }
  if (name === "margins_show_sent") {
    const n = Math.max(1, Math.min(20, Number(args.count) || 3));
    const e = readLog(n);
    return ok(e.length ? `The last ${e.length} thing${e.length === 1 ? "" : "s"} Margins gave Claude, word for word (log: ${LOG_FILE}):\n\n` + e.join("\n") : "Margins hasn't sent anything yet.");
  }
  return fail("Unknown tool: " + name);
}

// ---------- MCP server (official SDK, stdio) ----------
async function main() {
  const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
  const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
  const { ListToolsRequestSchema, CallToolRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
  const server = new Server(
    { name: "margins", version: VERSION },
    { capabilities: { tools: {} },
      instructions: "Margins is the only way to read this person's notes. Text after the person's private marker has been removed on their device; never ask for it. When they say 'keep that', call margins_keep with the exact words." }
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    try { return await callTool(req.params.name, req.params.arguments); }
    catch (e) { return fail(e.message || String(e)); }
  });
  await server.connect(new StdioServerTransport());
  console.error(`[margins] started v${VERSION}. Apple Notes folder: ${APPLE_ON ? NOTES_FOLDER : "(off)"}. Markdown folder: ${MD_ON ? MD_FOLDER : "(off)"}.`);
}
if (require.main === module) {
  main().catch(e => { console.error("[margins] failed to start:", e); process.exit(1); });
}

module.exports = { strip, mark };
