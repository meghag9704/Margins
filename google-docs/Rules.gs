// Margins for Google Docs: the hiding rules.
// Pure functions, no Google APIs, so they can be tested anywhere.
//
// A document is read into "blocks": one per paragraph or list item.
// Each block is a list of runs: { t: text, bg: highlight color or null, fg: text color or null, strike: bool }.
//
// Rules (each person sets their own):
//   marker:        text that hides the rest of a line, default "//". Empty = off.
//   highlights:    highlight colors that mean "keep this private", e.g. ["#ffff00"]
//   textColors:    text colors that mean "keep this private", e.g. ["#ff0000"]
//   strikethrough: true = struck-through text is private
//   skipKept:      true = don't resend text Margins kept from earlier answers

var DEFAULT_RULES = {
  marker: "//",
  highlights: [],
  textColors: [],
  strikethrough: false,
  skipKept: true
};

function normColor_(c) {
  if (!c) return null;
  c = String(c).trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(c)) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  return c;
}

function mergeRules_(r) {
  var out = {};
  for (var k in DEFAULT_RULES) out[k] = DEFAULT_RULES[k];
  if (r) for (var k2 in r) if (r[k2] !== undefined) out[k2] = r[k2];
  out.highlights = (out.highlights || []).map(normColor_);
  out.textColors = (out.textColors || []).map(normColor_);
  return out;
}

// Where the marker starts in a line, ignoring "://" in links. -1 if absent.
function markerIndex_(line, marker) {
  if (!marker) return -1;
  var from = 0;
  while (true) {
    var i = line.indexOf(marker, from);
    if (i < 0) return -1;
    if (marker === "//" && i > 0 && line.charAt(i - 1) === ":") { from = i + 2; continue; }
    return i;
  }
}

// blocks: [[run, ...], ...] (a block may also carry .kept = true)
// returns { text, hidden, lines: [{ shown, gone, kind }] }
function applyRules(blocks, rules) {
  rules = mergeRules_(rules);
  var lines = [], hidden = 0, out = [];
  var inKept = false;
  for (var b = 0; b < blocks.length; b++) {
    var block = blocks[b];
    var raw = block.map(function (r) { return r.t; }).join("");
    if (rules.skipKept && /^Kept from AI\s*$/i.test(raw.trim())) { inKept = true; }
    if (inKept) { if (raw.trim()) { lines.push({ shown: "", gone: raw, kind: "kept" }); } continue; }

    // 1. formatting rules
    var shown = "", gone = "", styled = false;
    for (var i = 0; i < block.length; i++) {
      var r = block[i];
      var bg = normColor_(r.bg), fg = normColor_(r.fg);
      var priv = (bg && rules.highlights.indexOf(bg) >= 0) ||
                 (fg && rules.textColors.indexOf(fg) >= 0) ||
                 (rules.strikethrough && r.strike);
      if (priv) { gone += r.t; if (r.t.trim()) styled = true; }
      else shown += r.t;
    }
    // 2. the marker rule, on what's left
    var m = markerIndex_(shown, rules.marker);
    var marked = false;
    if (m >= 0) { gone = shown.slice(m) + (gone ? " " + gone : ""); shown = shown.slice(0, m); marked = true; }
    shown = shown.replace(/\s+$/, "");
    if (styled) shown = shown.replace(/^\s+/, "");

    var kind = "vis";
    if (styled || marked) { hidden++; kind = shown.replace(/^[\s\-*•]+/, "") ? "part" : "hid"; }
    lines.push({ shown: shown, gone: gone.trim(), kind: kind });
    if (kind !== "hid") out.push(shown);
  }
  var text = out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { text: text, hidden: hidden, lines: lines };
}

if (typeof module !== "undefined") module.exports = { applyRules: applyRules, markerIndex_: markerIndex_, DEFAULT_RULES: DEFAULT_RULES };
