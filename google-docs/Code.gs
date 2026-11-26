// Margins for Google Docs.
// Runs inside Google Docs with access to the open document only.
// Nothing goes to any server but Google's; Margins never calls an AI itself.

function onOpen(e) {
  DocumentApp.getUi().createAddonMenu()
    .addItem("Open Margins", "showSidebar")
    .addToUi();
}
function onInstall(e) { onOpen(e); }

function showSidebar() {
  var html = HtmlService.createHtmlOutputFromFile("Sidebar").setTitle("Margins");
  DocumentApp.getUi().showSidebar(html);
}

// ---------- settings (per person, across all their docs) ----------
function getRules() {
  var raw = PropertiesService.getUserProperties().getProperty("rules");
  return mergeRules_(raw ? JSON.parse(raw) : null);
}
function saveRules(rules) {
  var r = mergeRules_(rules);
  PropertiesService.getUserProperties().setProperty("rules", JSON.stringify(r));
  return r;
}

// ---------- reading the doc ----------
function runsOf_(textEl, start, end) {
  // textEl: a Text element. start/end: optional character range (inclusive end).
  var s = textEl.getText();
  if (start == null) start = 0;
  if (end == null) end = s.length - 1;
  if (s.length === 0 || end < start) return [];
  var idx = textEl.getTextAttributeIndices();
  var runs = [];
  for (var i = 0; i < idx.length; i++) {
    var a = idx[i], b = (i + 1 < idx.length ? idx[i + 1] : s.length) - 1;
    var lo = Math.max(a, start), hi = Math.min(b, end);
    if (lo > hi) continue;
    runs.push({
      t: s.substring(lo, hi + 1),
      bg: textEl.getBackgroundColor(a),
      fg: textEl.getForegroundColor(a),
      strike: !!textEl.isStrikethrough(a)
    });
  }
  return runs;
}

function blocksOf_(container, out) {
  var n = container.getNumChildren();
  for (var i = 0; i < n; i++) {
    var c = container.getChild(i);
    var type = c.getType();
    if (type === DocumentApp.ElementType.PARAGRAPH || type === DocumentApp.ElementType.LIST_ITEM) {
      var prefix = type === DocumentApp.ElementType.LIST_ITEM ? "- " : "";
      var runs = runsOf_(c.editAsText());
      if (prefix) runs.unshift({ t: prefix, bg: null, fg: null, strike: false });
      out.push(runs);
    } else if (type === DocumentApp.ElementType.TABLE) {
      var rows = c.getNumRows();
      for (var r = 0; r < rows; r++) {
        var row = c.getRow(r);
        for (var k = 0; k < row.getNumCells(); k++) blocksOf_(row.getCell(k), out);
      }
    }
  }
  return out;
}

function selectionBlocks_() {
  var sel = DocumentApp.getActiveDocument().getSelection();
  if (!sel) return null;
  var out = [];
  var els = sel.getRangeElements();
  for (var i = 0; i < els.length; i++) {
    var re = els[i], el = re.getElement();
    if (!el.editAsText) continue;
    var t = el.editAsText();
    if (re.isPartial()) out.push(runsOf_(t, re.getStartOffset(), re.getEndOffsetInclusive()));
    else out.push(runsOf_(t));
  }
  return out.length ? out : null;
}

// What would be sent. scope: "doc" or "selection".
function preview(scope, rulesOverride) {
  var doc = DocumentApp.getActiveDocument();
  var blocks = null, usedSelection = false;
  if (scope === "selection") { blocks = selectionBlocks_(); usedSelection = !!blocks; }
  if (!blocks) blocks = blocksOf_(doc.getBody(), []);
  var res = applyRules(blocks, rulesOverride || getRules());
  res.title = doc.getName();
  res.usedSelection = usedSelection;
  return res;
}

// Colors used in this doc, so people can pick which ones mean "private".
function scanColors() {
  var blocks = blocksOf_(DocumentApp.getActiveDocument().getBody(), []);
  var hl = {}, fg = {};
  blocks.forEach(function (b) {
    b.forEach(function (r) {
      var t = r.t.trim();
      if (!t) return;
      if (r.bg) { var k = r.bg.toLowerCase(); hl[k] = hl[k] || { color: k, sample: t.slice(0, 40), count: 0 }; hl[k].count++; }
      if (r.fg && !/^#0{6}$/.test(r.fg)) { var f = r.fg.toLowerCase(); fg[f] = fg[f] || { color: f, sample: t.slice(0, 40), count: 0 }; fg[f].count++; }
    });
  });
  var vals = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.count - a.count; }); };
  return { highlights: vals(hl), textColors: vals(fg) };
}

// ---------- the log of what was sent ----------
function logSent(entry) {
  var p = PropertiesService.getUserProperties();
  var log = JSON.parse(p.getProperty("log") || "[]");
  var text = String(entry.text || "");
  if (text.length > 2500) text = text.slice(0, 2500) + "\n[…the rest was also sent]";
  log.unshift({ at: new Date().toISOString(), doc: entry.doc, to: entry.to, q: entry.q, hidden: entry.hidden, text: text });
  while (JSON.stringify(log).length > 8500 && log.length > 1) log.pop();
  p.setProperty("log", JSON.stringify(log));
  return log.length;
}
function getLog() { return JSON.parse(PropertiesService.getUserProperties().getProperty("log") || "[]"); }

// ---------- keep ----------
// where: "end" (a Kept from AI section at the end) or "cursor"
function keep(text, question, where) {
  text = String(text || "").replace(/\r\n?/g, "\n").trim();
  if (!text) throw new Error("Paste the part of the answer you want to keep.");
  var doc = DocumentApp.getActiveDocument();
  var body = doc.getBody();
  var stamp = "AI · " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d, yyyy") + (question ? " · " + question : "");
  var paras = text.split(/\n+/);

  if (where === "cursor") {
    var cur = doc.getCursor();
    if (!cur) throw new Error("Click in the doc where it should go, then try again.");
    var el = cur.getElement();
    while (el.getParent() && el.getParent().getType() !== DocumentApp.ElementType.BODY_SECTION) el = el.getParent();
    var at = body.getChildIndex(el) + 1;
    var meta = body.insertParagraph(at, stamp);
    styleMeta_(meta);
    for (var i = 0; i < paras.length; i++) styleKept_(body.insertParagraph(at + 1 + i, paras[i]));
    return "Kept at your cursor.";
  }

  var found = false;
  var n = body.getNumChildren();
  for (var j = 0; j < n; j++) {
    var c = body.getChild(j);
    if (c.getType() === DocumentApp.ElementType.PARAGRAPH && /^Kept from AI\s*$/i.test(c.asParagraph().getText().trim())) { found = true; break; }
  }
  if (!found) body.appendParagraph("Kept from AI").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  styleMeta_(body.appendParagraph(stamp));
  paras.forEach(function (p) { styleKept_(body.appendParagraph(p)); });
  return "Kept at the end of the doc, under Kept from AI.";
}
function styleMeta_(p) {
  p.setHeading(DocumentApp.ParagraphHeading.NORMAL);
  var t = p.editAsText();
  t.setForegroundColor("#6b6b6b").setFontSize(9).setBold(true).setBackgroundColor(null).setStrikethrough(false);
  p.setSpacingBefore(10);
}
function styleKept_(p) {
  p.setHeading(DocumentApp.ParagraphHeading.NORMAL);
  p.setIndentStart(18).setIndentFirstLine(18);
  var t = p.editAsText();
  t.setForegroundColor("#111111").setBold(false).setFontSize(11).setBackgroundColor(null).setStrikethrough(false);
}
