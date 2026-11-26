// Margins in the browser: runs on claude.ai, chatgpt.com, gemini.google.com and copilot.microsoft.com.
//  - Paste: private parts (your marker, and highlight/text colors from Google Docs, Word, Notion…) are removed before the text lands in the box.
//  - Typing: if your message contains your marker, a bar offers to remove those parts, and Enter asks first.
//  - Keep: select part of an answer and click Keep.
// Nothing leaves this page except what you send to the AI yourself.
(function () {
  "use strict";
  var R = self.MarginsRules;
  var rules = R.merge(null);
  var enabled = true;
  var SITE = location.hostname.replace(/^www\./, "");

  chrome.storage.sync.get({ rules: null, off: [] }, function (v) {
    if (v.rules) rules = R.merge(v.rules);
    enabled = (v.off || []).indexOf(SITE) < 0;
  });
  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area === "sync" && ch.rules) rules = R.merge(ch.rules.newValue);
    if (area === "sync" && ch.off) enabled = (ch.off.newValue || []).indexOf(SITE) < 0;
  });

  // ---------- small UI ----------
  var host = document.createElement("div");
  host.id = "margins-ext";
  var shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML =
    '<style>' +
    ':host{all:initial}' +
    '.toast,.bar,.keep{font:13px/1.4 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#111;background:#fff;border:1px solid #111;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.12);position:fixed;z-index:2147483647}' +
    '.toast{right:16px;bottom:16px;padding:10px 14px;max-width:320px}' +
    '.bar{left:50%;transform:translateX(-50%);bottom:110px;padding:8px 10px 8px 14px;display:flex;gap:10px;align-items:center}' +
    '.keep{padding:0}' +
    'button{font:inherit;font-weight:700;border:1px solid #111;border-radius:999px;padding:4px 12px;background:#fff;color:#111;cursor:pointer}' +
    'button.dark{background:#111;color:#fff}' +
    'b{font-weight:700}.y{background:#fff3a3;padding:0 3px;border-radius:2px}' +
    '[hidden]{display:none!important}' +
    '</style>' +
    '<div class="toast" id="toast" hidden></div>' +
    '<div class="bar" id="bar" hidden><span id="barText"></span><button class="dark" id="barRemove">Remove</button><button id="barSkip">Keep it</button></div>' +
    '<button class="keep dark" id="keep" hidden style="padding:6px 12px">Keep</button>';
  function mount() { if (!host.isConnected) (document.body || document.documentElement).appendChild(host); }
  var $ = function (id) { return shadow.getElementById(id); };
  var toastTimer;
  function toast(html, ms) {
    mount();
    var t = $("toast"); t.innerHTML = html; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 4000);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // ---------- helpers ----------
  function editorOf(el) {
    while (el && el !== document.body) {
      if (el.tagName === "TEXTAREA" || (el.isContentEditable && (!el.parentElement || !el.parentElement.isContentEditable))) return el;
      el = el.parentElement;
    }
    return null;
  }
  function editorText(ed) { return ed.tagName === "TEXTAREA" ? ed.value : ed.innerText; }
  function insertText(text) { return document.execCommand("insertText", false, text); }
  function replaceAll(ed, text) {
    ed.focus();
    if (ed.tagName === "TEXTAREA") {
      ed.select();
      if (!insertText(text)) { ed.value = text; ed.dispatchEvent(new Event("input", { bubbles: true })); }
    } else {
      var r = document.createRange(); r.selectNodeContents(ed);
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      insertText(text);
    }
  }
  function log(text, hidden, how) {
    chrome.storage.local.get({ sent: [] }, function (v) {
      var sent = v.sent; sent.unshift({ at: Date.now(), site: SITE, how: how, hidden: hidden, text: text.slice(0, 20000) });
      chrome.storage.local.set({ sent: sent.slice(0, 50) });
    });
  }
  function count(n) { return n + " private part" + (n === 1 ? "" : "s"); }

  // ---------- paste ----------
  document.addEventListener("paste", function (e) {
    if (!enabled) return;
    var ed = editorOf(e.target);
    if (!ed || !e.clipboardData) return;
    var html = e.clipboardData.getData("text/html");
    var plain = e.clipboardData.getData("text/plain");
    if (!html && !plain) return;
    var blocks = html ? R.htmlToBlocks(html) : R.textToBlocks(plain);
    var res = R.applyRules(blocks, rules);
    if (!res.hidden) return; // nothing private: let the site handle the paste normally
    e.preventDefault(); e.stopImmediatePropagation();
    ed.focus();
    insertText(res.text);
    log(res.text, res.hidden, "paste");
    toast("<b>Margins</b> removed " + count(res.hidden) + " from what you pasted.", 5000);
  }, true);

  // ---------- typed markers ----------
  var current = null, skipped = "";
  function check() {
    if (!enabled || !rules.marker) { $("bar").hidden = true; return; }
    var ed = editorOf(document.activeElement);
    if (!ed) return;
    var text = editorText(ed);
    var res = R.applyRules(R.textToBlocks(text), { marker: rules.marker });
    if (res.hidden && text !== skipped) {
      mount(); current = { ed: ed, res: res };
      $("barText").innerHTML = 'Your message has ' + count(res.hidden) + ' after <span class="y">' + esc(rules.marker) + '</span>.';
      $("bar").hidden = false;
    } else { $("bar").hidden = true; current = null; }
  }
  var checkTimer;
  document.addEventListener("input", function () { clearTimeout(checkTimer); checkTimer = setTimeout(check, 250); }, true);
  shadow.addEventListener("click", function (e) {
    if (e.target.id === "barRemove" && current) {
      var res = R.applyRules(R.textToBlocks(editorText(current.ed)), { marker: rules.marker });
      replaceAll(current.ed, res.text);
      log(res.text, res.hidden, "typed");
      $("bar").hidden = true; current = null;
      toast("<b>Margins</b> removed " + count(res.hidden) + ". Check it, then send.");
    } else if (e.target.id === "barSkip" && current) {
      skipped = editorText(current.ed); $("bar").hidden = true; current = null;
    }
  });
  // Enter with marked parts still in the message: stop once and ask.
  document.addEventListener("keydown", function (e) {
    if (!enabled || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
    var ed = editorOf(e.target);
    if (!ed || !rules.marker) return;
    var text = editorText(ed);
    if (text === skipped) return;
    var res = R.applyRules(R.textToBlocks(text), { marker: rules.marker });
    if (!res.hidden) return;
    e.preventDefault(); e.stopImmediatePropagation();
    check();
    toast("Not sent yet. <b>Remove</b> the private parts, or choose <b>Keep it</b> to send as is.", 6000);
  }, true);

  // ---------- keep ----------
  var keepBtn = $("keep"), pending = "";
  document.addEventListener("mouseup", function (e) {
    if (e.composedPath && e.composedPath().indexOf(host) >= 0) return;
    setTimeout(function () {
      var s = getSelection(); var t = s ? String(s).trim() : "";
      if (!enabled || !t || t.length < 3 || editorOf(s.anchorNode && s.anchorNode.parentElement)) { keepBtn.hidden = true; return; }
      var rect = s.getRangeAt(0).getBoundingClientRect();
      pending = t; mount();
      keepBtn.style.left = Math.min(window.innerWidth - 80, Math.max(8, rect.right - 60)) + "px";
      keepBtn.style.top = Math.max(8, rect.top - 40) + "px";
      keepBtn.hidden = false;
    }, 10);
  }, true);
  document.addEventListener("mousedown", function (e) { if (!(e.composedPath && e.composedPath().indexOf(host) >= 0)) keepBtn.hidden = true; }, true);
  keepBtn.addEventListener("click", function () {
    var text = pending; keepBtn.hidden = true;
    chrome.storage.local.get({ kept: [] }, function (v) {
      v.kept.unshift({ at: Date.now(), site: SITE, title: document.title, url: location.href, text: text });
      chrome.storage.local.set({ kept: v.kept.slice(0, 500) }, function () {
        toast("<b>Kept.</b> Open Margins from the toolbar to see it or copy it into your notes.");
      });
    });
  });
})();
