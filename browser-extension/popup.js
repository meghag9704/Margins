(function(){
  var R=self.MarginsRules, $=function(id){return document.getElementById(id)};
  var HL=[["yellow","#ffff00"],["light yellow","#fff2cc"],["light green","#b7e1cd"],["cyan","#00ffff"],["light blue","#c9daf8"],["light red","#f4cccc"],["light purple","#d9d2e9"],["light orange","#fce5cd"]];
  var FG=[["red","#ff0000"],["dark red","#cc0000"],["blue","#0000ff"],["green","#38761d"],["purple","#9900ff"],["gray","#999999"]];
  var site=null;
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function when(ts){return new Date(ts).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
  function copy(t,b){navigator.clipboard.writeText(t).then(function(){var o=b.textContent;b.textContent="Copied";setTimeout(function(){b.textContent=o},1200)})}

  document.querySelectorAll("nav button").forEach(function(b){b.onclick=function(){
    document.querySelectorAll("nav button").forEach(function(x){x.setAttribute("aria-selected",x===b)});
    ["kept","sent","rules"].forEach(function(t){$(t).hidden=t!==b.dataset.t});
  }});

  // site toggle
  chrome.tabs && chrome.tabs.query({active:true,currentWindow:true},function(tabs){
    try{ site=new URL(tabs[0].url).hostname.replace(/^www\./,""); }catch(e){}
    var ok=site&&/^(claude\.ai|chatgpt\.com|gemini\.google\.com|copilot\.microsoft\.com)$/.test(site);
    $("siteName").textContent=ok?"On for "+site:"Works on Claude, ChatGPT, Gemini, Copilot";
    $("siteOn").hidden=!ok;
    chrome.storage.sync.get({off:[]},function(v){$("siteOn").checked=v.off.indexOf(site)<0});
  });
  $("siteOn").onchange=function(){chrome.storage.sync.get({off:[]},function(v){var off=v.off.filter(function(s){return s!==site});if(!$("siteOn").checked)off.push(site);chrome.storage.sync.set({off:off})})};

  // kept
  function asNote(k){return "AI · "+new Date(k.at).toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"})+" · "+k.site+"\n"+k.text}
  function renderKept(){chrome.storage.local.get({kept:[]},function(v){
    var box=$("kept");box.textContent="";
    if(!v.kept.length){box.appendChild(el("div","muted","Nothing kept yet. In a chat, select part of an answer and click Keep."));return}
    var all=el("div","row"),b=el("button","btn dark","Copy all for your notes");b.onclick=function(){copy(v.kept.map(asNote).join("\n\n"),b)};all.appendChild(b);box.appendChild(all);
    v.kept.forEach(function(k,i){
      var it=el("div","item");it.appendChild(el("div","meta",when(k.at)+" · "+k.site));it.appendChild(el("div","text",k.text));
      var r=el("div","row"),c=el("button","btn","Copy"),d=el("button","btn","Delete");
      c.onclick=function(){copy(asNote(k),c)};d.onclick=function(){v.kept.splice(i,1);chrome.storage.local.set({kept:v.kept},renderKept)};
      r.appendChild(c);r.appendChild(d);it.appendChild(r);box.appendChild(it);
    });
  })}
  // sent
  function renderSent(){chrome.storage.local.get({sent:[]},function(v){
    var box=$("sent");box.textContent="";
    box.appendChild(el("div","muted","What Margins cleaned before it went into the chat box, word for word. Stored only in this browser."));
    if(!v.sent.length){box.appendChild(el("div","muted","Nothing yet."));return}
    v.sent.forEach(function(s){var it=el("div","item");it.appendChild(el("div","meta",when(s.at)+" · "+s.site+" · "+s.hidden+" removed ("+(s.how==="paste"?"pasted":"typed")+")"));it.appendChild(el("div","text",s.text));box.appendChild(it)});
    var c=el("button","btn","Clear");c.onclick=function(){chrome.storage.local.set({sent:[]},renderSent)};box.appendChild(c);
  })}
  // rules
  function chips(id,list,chosen,kind){var box=$(id);box.textContent="";list.forEach(function(p){
    var l=el("label","chip"),cb=el("input");cb.type="checkbox";cb.value=p[1];cb.dataset.k=kind;cb.checked=chosen.indexOf(p[1])>=0;
    var dot=el("i");dot.style.background=p[1];l.appendChild(cb);l.appendChild(dot);l.appendChild(document.createTextNode(p[0]));box.appendChild(l)})}
  function show(r){
    r=R.merge(r);$("marker").value=r.marker;$("strike").checked=r.strikethrough;
    chips("hl",HL,r.highlights,"hl");chips("fg",FG,r.textColors,"fg");
    var known=function(list){return list.map(function(p){return p[1]})};
    $("hlMore").value=r.highlights.filter(function(c){return known(HL).indexOf(c)<0}).join(", ");
    $("fgMore").value=r.textColors.filter(function(c){return known(FG).indexOf(c)<0}).join(", ");
    $("shared").value=R.rulesToText(r);
  }
  function read(){
    var pick=function(k){return [].map.call(document.querySelectorAll("input[data-k="+k+"]:checked"),function(c){return c.value})};
    var more=function(id){return $(id).value.split(",").map(R.normColor).filter(Boolean)};
    return R.merge({marker:$("marker").value.trim(),highlights:pick("hl").concat(more("hlMore")),textColors:pick("fg").concat(more("fgMore")),strikethrough:$("strike").checked});
  }
  function save(r,msg){chrome.storage.sync.set({rules:r},function(){show(r);$("saveMsg").textContent=msg})}
  $("save").onclick=function(){save(read(),"Saved.")};
  $("copyShared").onclick=function(){copy($("shared").value,$("copyShared"))};
  $("useShared").onclick=function(){save(R.merge(R.parseRulesText($("shared").value)),"Using the rules from the note.")};
  chrome.storage.sync.get({rules:null},function(v){show(v.rules)});
  renderKept();renderSent();
  chrome.storage.onChanged.addListener(function(){renderKept();renderSent()});
})();
