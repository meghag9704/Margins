// Margins rules, shared by the extension's content script and popup.
// Same rule logic as the connector and the Google Docs sidebar.
(function (root) {
  var DEFAULT_RULES = { marker: "//", highlights: [], textColors: [], strikethrough: false };

  var NAMES = {
    yellow: "#ffff00", green: "#00ff00", "light green": "#b7e1cd", cyan: "#00ffff", blue: "#0000ff",
    "light blue": "#c9daf8", red: "#ff0000", "light red": "#f4cccc", pink: "#ff00ff", magenta: "#ff00ff",
    orange: "#ff9900", "light orange": "#fce5cd", purple: "#9900ff", "light purple": "#d9d2e9",
    gray: "#999999", grey: "#999999", "light yellow": "#fff2cc"
  };

  function hex2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? "0" : "") + n.toString(16); }
  function normColor(c) {
    if (!c) return null;
    c = String(c).trim().toLowerCase();
    if (!c || c === "transparent" || c === "inherit" || c === "initial" || c === "none") return null;
    if (NAMES[c]) return NAMES[c];
    var m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(c);
    if (m) {
      if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
      return "#" + hex2(+m[1]) + hex2(+m[2]) + hex2(+m[3]);
    }
    if (/^#[0-9a-f]{3}$/.test(c)) return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    if (/^#[0-9a-f]{6}$/.test(c)) return c;
    if (/^#[0-9a-f]{8}$/.test(c)) return c.slice(0, 7);
    return null;
  }

  function merge(r) {
    var out = { marker: DEFAULT_RULES.marker, highlights: [], textColors: [], strikethrough: false };
    if (r) {
      if (typeof r.marker === "string") out.marker = r.marker;
      out.highlights = (r.highlights || []).map(normColor).filter(Boolean);
      out.textColors = (r.textColors || []).map(normColor).filter(Boolean);
      out.strikethrough = !!r.strikethrough;
    }
    return out;
  }

  // The shared "Margins rules" note:
  //   marker: [me]
  //   highlight: yellow, #b7e1cd
  //   text color: red
  //   strikethrough: yes
  function parseRulesText(text) {
    var r = { marker: "//", highlights: [], textColors: [], strikethrough: false };
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var m = /^\s*([a-z ]+?)\s*:\s*(.*)$/i.exec(line);
      if (!m) return;
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "marker") r.marker = v.toLowerCase() === "none" ? "" : v;
      else if (k === "highlight" || k === "highlights") r.highlights = v.split(",").map(normColor).filter(Boolean);
      else if (k === "text color" || k === "text colors" || k === "color") r.textColors = v.split(",").map(normColor).filter(Boolean);
      else if (k === "strikethrough") r.strikethrough = /^(yes|true|on|1)$/i.test(v);
    });
    return r;
  }
  function rulesToText(r) {
    r = merge(r);
    return "marker: " + (r.marker || "none") + "\n" +
      "highlight: " + (r.highlights.join(", ") || "none") + "\n" +
      "text color: " + (r.textColors.join(", ") || "none") + "\n" +
      "strikethrough: " + (r.strikethrough ? "yes" : "no");
  }

  function markerIndex(line, marker) {
    if (!marker) return -1;
    var from = 0;
    while (true) {
      var i = line.indexOf(marker, from);
      if (i < 0) return -1;
      if (marker === "//" && i > 0 && line.charAt(i - 1) === ":") { from = i + 2; continue; }
      return i;
    }
  }

  // blocks: [[{t, bg, fg, strike}], ...]  ->  { text, hidden, lines }
  function applyRules(blocks, rules) {
    rules = merge(rules);
    var lines = [], hidden = 0, out = [];
    for (var b = 0; b < blocks.length; b++) {
      var shown = "", gone = "", styled = false;
      blocks[b].forEach(function (r) {
        var bg = normColor(r.bg), fg = normColor(r.fg);
        var priv = (bg && rules.highlights.indexOf(bg) >= 0) || (fg && rules.textColors.indexOf(fg) >= 0) || (rules.strikethrough && r.strike);
        if (priv) { gone += r.t; if (r.t.trim()) styled = true; } else shown += r.t;
      });
      var m = markerIndex(shown, rules.marker), marked = false;
      if (m >= 0) { gone = shown.slice(m) + (gone ? " " + gone : ""); shown = shown.slice(0, m); marked = true; }
      shown = shown.replace(/\s+$/, "");
      if (styled) shown = shown.replace(/^\s+/, "");
      var kind = "vis";
      if (styled || marked) { hidden++; kind = shown.replace(/^[\s\-*•]+/, "") ? "part" : "hid"; }
      lines.push({ shown: shown, gone: gone.trim(), kind: kind });
      if (kind !== "hid") out.push(shown);
    }
    return { text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), hidden: hidden, lines: lines };
  }

  function textToBlocks(text) {
    return String(text || "").replace(/\r\n?/g, "\n").split("\n").map(function (l) { return [{ t: l, bg: null, fg: null, strike: false }]; });
  }

  // Clipboard HTML (from Google Docs, Word, Notion, web pages) -> blocks with styles.
  var BLOCK = /^(P|DIV|LI|H[1-6]|TR|BLOCKQUOTE|PRE|SECTION|ARTICLE|UL|OL|TABLE|BR)$/;
  function htmlToBlocks(html, doc) {
    var d = (doc || new DOMParser().parseFromString(html, "text/html"));
    var blocks = [[]];
    function newBlock() { if (blocks[blocks.length - 1].length) blocks.push([]); }
    function walk(node, st) {
      if (node.nodeType === 3) {
        var t = node.nodeValue.replace(/[\r\n]+/g, " ");
        if (t) blocks[blocks.length - 1].push({ t: t, bg: st.bg, fg: st.fg, strike: st.strike });
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = node.tagName;
      if (tag === "STYLE" || tag === "SCRIPT" || tag === "META" || tag === "TITLE") return;
      if (tag === "BR") { blocks.push([]); return; }
      var s = node.getAttribute && node.getAttribute("style") || "";
      var ns = { bg: st.bg, fg: st.fg, strike: st.strike };
      var m;
      if ((m = /background(?:-color)?\s*:\s*([^;]+)/i.exec(s))) { var c = normColor(m[1].trim()); if (c) ns.bg = c; else if (/transparent/i.test(m[1])) ns.bg = null; }
      if ((m = /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(s))) { var f = normColor(m[1]); if (f) ns.fg = f; }
      if (/text-decoration[^;]*line-through/i.test(s) || tag === "S" || tag === "DEL" || tag === "STRIKE") ns.strike = true;
      if (tag === "MARK" && !ns.bg) ns.bg = "#ffff00";
      var isBlock = BLOCK.test(tag);
      if (isBlock) newBlock();
      if (tag === "LI") blocks[blocks.length - 1].push({ t: "- ", bg: null, fg: null, strike: false });
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i], ns);
      if (isBlock) newBlock();
    }
    walk(d.body || d, { bg: null, fg: null, strike: false });
    return blocks.filter(function (b, i, a) { return b.length || (i > 0 && a[i - 1].length); });
  }

  root.MarginsRules = {
    DEFAULT_RULES: DEFAULT_RULES, normColor: normColor, merge: merge, parseRulesText: parseRulesText, rulesToText: rulesToText,
    markerIndex: markerIndex, applyRules: applyRules, textToBlocks: textToBlocks, htmlToBlocks: htmlToBlocks
  };
  if (typeof module !== "undefined") module.exports = root.MarginsRules;
})(typeof self !== "undefined" ? self : this);
