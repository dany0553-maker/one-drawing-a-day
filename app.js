(function(){
"use strict";
var CFG=window.APP_CONFIG||{};

var $=function(s){return document.querySelector(s)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
var pad=function(n){return String(n).padStart(2,"0")};
var ymd=function(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
var parse=function(s){var p=s.split("-").map(Number);return new Date(p[0],p[1]-1,p[2],12)};
var dayDiff=function(a,b){return Math.round((parse(b)-parse(a))/864e5)};
var fLong=new Intl.DateTimeFormat("he-IL",{weekday:"long",day:"numeric",month:"long"});
var fShort=new Intl.DateTimeFormat("he-IL",{day:"numeric",month:"long"});
var fMonth=new Intl.DateTimeFormat("he-IL",{month:"long",year:"numeric"});
var fCm=new Intl.DateTimeFormat("he-IL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
var fmtLong=function(s){return fLong.format(parse(s))};
var fmtShort=function(s){return fShort.format(parse(s))};
var fmtDot=function(s){var p=String(s).split('-');return p[2]+'.'+p[1]+'.'+p[0]};

var REACTS=["❤️","😍","🔥","👏","🤯"];
var COL={b:"var(--p0)",p:"var(--p1)",y:"var(--p2)",g:"var(--p3)",r:"var(--red)"};
var KINDS=["tri","circ","dia","half","sq","zig"];
var PALETTE=["#2aa1f0","#f58aa0","#f7b928","#35b872","#a58bff","#ff8a3d","#f0443c","#14b8a6","#a3e635","#e879f9","#b4783c","#64748b"];
var SHAPES=["tri","circ","dia","half","sq","zig"];
var BUCKET="drawings";
var START=/^\d{4}-\d{2}-\d{2}$/.test(CFG.START_DATE||"")?CFG.START_DATE:null;

var S={unf:new Set(),scope:"following",favs:{},favEdit:null,favMsg:"",sb:null,uid:null,view:"boot",
  authMode:"login",authEmail:"",
  drawings:[],byId:{},names:{},starts:{},looks:{},order:[],first:null,authStart:"",
  loaded:false,err:"",lastLoad:0,
  tab:"days",filter:"all",month:null,
  lb:null,editing:false,pendingDel:null,reacting:false,pick:null,focusC:false,startModal:false,
  sheet:false,prefDate:null,ch:null,authShape:"",authColor:"",setShape:"",setColor:"",asked:false,gal:false};
var now=new Date();S.month={y:now.getFullYear(),m:now.getMonth()};
var U={items:[],busy:false,msg:"",msg2:""};

/* ---------- shapes ---------- */
function shape(kind,color,size){
  var st="fill:"+color;
  var p={
    tri:'<path d="M3 25 14 3 25 25Z"/>',
    circ:'<circle cx="14" cy="14" r="11"/>',
    dia:'<path d="M14 2 26 14 14 26 2 14Z"/>',
    half:'<path d="M2 24a12 12 0 0 1 24 0Z"/>',
    sq:'<rect x="4" y="4" width="20" height="20" rx="3" transform="rotate(12 14 14)"/>',
    zig:'<path d="M2 20 8 8 14 20 20 8 26 20" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>'
  }[kind];
  if(kind==="zig")st="fill:none;stroke:"+color;
  return '<svg class="shape" viewBox="0 0 28 28" width="'+size+'" height="'+size+'" aria-hidden="true" style="'+st+'">'+p+'</svg>';
}
function strip(){
  var seq=[["tri","b"],["circ","y"],["dia","r"],["half","p"],["zig","g"],["sq","b"],["tri","p"],["circ","g"],["dia","y"],["half","r"]];
  return '<div class="strip" aria-hidden="true">'+seq.map(function(x){return shape(x[0],COL[x[1]],28)}).join("")+'</div>';
}
function pIndex(uid){return Math.max(0,Math.min(S.order.indexOf(uid),5))}
function hasLook(uid){return !!(S.looks[uid]&&S.looks[uid].k&&S.looks[uid].c)}
function kindOf(uid){return hasLook(uid)?S.looks[uid].k:KINDS[pIndex(uid)]}
function pColor(uid){return hasLook(uid)?S.looks[uid].c:"var(--p"+pIndex(uid)+")"}
function marker(uid,size){return shape(kindOf(uid),pColor(uid),size||14)}
function pickerHTML(kind,color,idp){
  var sh=SHAPES.map(function(k){return '<button type="button" class="pk-s" data-act="pk-shape" data-v="'+k+'" data-g="'+idp+'" aria-pressed="'+(k===kind)+'" aria-label="צורה">'+shape(k,color||"var(--fg)",26)+'</button>'}).join("");
  var co=PALETTE.map(function(c){return '<button type="button" class="pk-c" data-act="pk-color" data-v="'+c+'" data-g="'+idp+'" aria-pressed="'+(c===color)+'" aria-label="צבע" style="background:'+c+'"></button>'}).join("");
  return '<div class="picker" id="pk-'+idp+'"><div class="pk-prev">'+shape(kind||"tri",color||"#a4a9b8",44)+'</div><div class="pk-row">'+sh+'</div><div class="pk-row">'+co+'</div></div>';
}
function rndPick(a){return a[Math.floor(Math.random()*a.length)]}
function takenLooks(){var t={};Object.keys(S.looks).forEach(function(u){if(u!==S.uid&&hasLook(u))t[S.looks[u].k+S.looks[u].c]=1});return t}
function promptFor(date){
  var P=window.PROMPTS||[];if(!P.length)return "";
  var base=START||"2026-08-26";
  var n=dayDiff(base,date);
  return P[((n%P.length)+P.length)%P.length];
}
var PROMPTS_FROM="2026-11-21";
function promptShown(date){return date>=PROMPTS_FROM?promptFor(date):""}
function nameOf(uid){var n=S.names[uid];if(n)return n;return uid===S.uid?"אני":"חבר/ה"}

/* ---------- personal start dates ---------- */
function firstOf(uid){var m=null;S.drawings.forEach(function(d){if(d.uid===uid&&(!m||d.date<m))m=d.date});return m}
function startOf(uid){
  var base=S.starts[uid]||START||null;
  var f=firstOf(uid);
  if(!base)return f||ymd(new Date());
  return (f&&f<base)?f:base;
}
function dayNum(uid,date){return Math.max(1,dayDiff(startOf(uid),date)+1)}
function missingDays(uid){
  var t=ymd(new Date()),n=0,d=parse(startOf(uid));
  while(ymd(d)<t){if(!S.byId[ymd(d)+"_"+uid])n++;d.setDate(d.getDate()+1)}
  return n;
}
function emptyText(){
  var t=ymd(new Date()),st=S.uid?startOf(S.uid):t;
  if(st<t)return "התחלת ב-"+fmtShort(st)+". אפשר להעלות את כל הציורים מהימים שעברו, ולבחור תאריך לכל ציור.";
  return "העלו את הציור הראשון שלכם והוא יופיע כאן, ליד הציורים של החבר/ה.";
}

/* ---------- images ---------- */
/* הציורים פרטיים: כל תמונה מקבלת קישור חתום וזמני (7 ימים), שנשמר בדפדפן כדי שהמטמון של התמונות ימשיך לעבוד */
var SIGN_TTL=7*86400,SIGN_KEY="signed-v1",DAY_MS=86400000;
var signed=(function(){try{return JSON.parse(localStorage.getItem(SIGN_KEY)||"{}")||{}}catch(e){return {}}})();
function saveSigned(){
  var now=Date.now();Object.keys(signed).forEach(function(p){if(!(signed[p].exp>now))delete signed[p]});
  try{localStorage.setItem(SIGN_KEY,JSON.stringify(signed))}catch(e){}
}
function pub(path){
  if(!path||!S.sb)return "";
  var s=signed[path],now=Date.now();
  if(!s||!(s.exp>now+DAY_MS))needSign(path);
  return s&&s.exp>now?s.url:"";
}
var signQ={},signT=null;
function needSign(p){signQ[p]=1;clearTimeout(signT);signT=setTimeout(function(){var ps=Object.keys(signQ);signQ={};signPaths(ps).then(function(n){if(n)render()})},40)}
async function signPaths(paths){
  var now=Date.now(),seen={},want=paths.filter(function(p){if(!p||seen[p])return false;seen[p]=1;var s=signed[p];return !(s&&s.exp>now+DAY_MS)});
  var n=0;
  for(var i=0;i<want.length;i+=500){
    var chunk=want.slice(i,i+500);
    try{
      var r=await S.sb.storage.from(BUCKET).createSignedUrls(chunk,SIGN_TTL);
      (r.data||[]).forEach(function(x){var u=x.signedUrl||x.signedURL;if(u&&x.path){signed[x.path]={url:u,exp:now+(SIGN_TTL-3600)*1000};n++}});
      /* מה שלא נחתם: לא לנסות שוב בדקה הקרובה */
      chunk.forEach(function(p){if(!signed[p]||!(signed[p].exp>now))signed[p]={url:"",exp:now+60000}});
    }catch(e){chunk.forEach(function(p){if(!signed[p])signed[p]={url:"",exp:now+60000}})}
  }
  if(want.length)saveSigned();
  return n;
}

/* קובץ קטן וציבורי לווידג'ט באייפון: רק התאריכים שבהם ציירתי (בלי תמונות, בלי שמות) */
var WIDGET_BUCKET="widget";
async function publishWidget(){
  if(!S.sb||!S.uid||!S.loaded)return;
  var days=S.drawings.filter(function(d){return d.uid===S.uid}).map(function(d){return d.date}).sort().reverse().slice(0,400);
  var body=JSON.stringify({v:1,days:days}),key="widget-sent:"+S.uid;
  try{if(localStorage.getItem(key)===body)return}catch(e){}
  try{
    var r=await S.sb.storage.from(WIDGET_BUCKET).upload(S.uid+"/streak.json",new Blob([body],{type:"application/json"}),{upsert:true,cacheControl:"60",contentType:"application/json"});
    if(r&&!r.error){try{localStorage.setItem(key,body)}catch(e){}}
  }catch(e){}
}
function thumbUrl(d){return pub(d.thumb||d.path)}
function imgTag(d,alt,full){
  return '<img src="'+esc(full?pub(d.path):thumbUrl(d))+'" alt="'+esc(alt)+'" loading="'+(full?"eager":"lazy")+'" decoding="async">';
}

/* ---------- data helpers ---------- */
function compute(){
  S.byId={};
  S.drawings.forEach(function(d){S.byId[d.id]=d});
  var set=new Set(S.drawings.map(function(d){return d.uid}));
  Object.keys(S.names).forEach(function(k){set.add(k)});
  if(S.uid)set.add(S.uid);
  S.order=Array.from(set).sort();
  var min=null;
  S.order.forEach(function(u){var s=startOf(u);if(!min||s<min)min=s});
  S.first=min;
  if(S.filter!=="all"&&!set.has(S.filter))S.filter="all";
}
function followed(u){return u===S.uid||S.scope==="all"||!S.unf.has(u)}
function visible(){if(S.gal&&S.uid)return S.drawings.filter(function(d){return d.uid===(S.galUid||S.uid)});return S.drawings.filter(function(d){return (S.filter==="all"||d.uid===S.filter)&&followed(d.uid)})}
var UNF_KEY="unf-v1";
function unfLoadLocal(){try{var a=JSON.parse(localStorage.getItem(UNF_KEY)||"[]");if(Array.isArray(a))S.unf=new Set(a)}catch(e){}}
async function unfSave(){
  var arr=Array.from(S.unf);
  try{localStorage.setItem(UNF_KEY,JSON.stringify(arr))}catch(e){}
  try{await run(function(){return S.sb.from("profiles").update({unfollow:arr}).eq("id",S.uid)})}catch(e){if(!S.unfWarned){S.unfWarned=true;toast("נשמר בטלפון הזה בלבד")}}
}
unfLoadLocal();
function followListHTML(){
  var others=S.order.filter(function(u){return u!==S.uid});
  if(!others.length)return "";
  return '<div class="fol" id="fol-box"><div class="lb-date">את מי אני רואה</div>'+others.map(function(u){
    var on=!S.unf.has(u);
    return '<div class="fol-row">'+marker(u,22)+'<b>'+esc(nameOf(u))+'</b><button type="button" class="fol-b'+(on?' on':'')+'" data-act="follow-toggle" data-u="'+esc(u)+'" aria-pressed="'+on+'">'+(on?"עוקב ✓":"לעקוב")+'</button></div>';
  }).join("")+'</div>';
}
function lbList(){
  return visible().slice().sort(function(a,b){
    if(a.date===b.date)return S.order.indexOf(a.uid)-S.order.indexOf(b.uid);
    return a.date<b.date?1:-1;
  });
}
function count(uid){return S.drawings.filter(function(d){return d.uid===uid}).length}
function daysWord(n){return n===1?"יום אחד":n+" ימים"}
function canUpload(){return !!(S.sb&&S.uid)}

/* ---------- main render ---------- */
function render(){
  var fab=$("#fab");
  if(S.view==="setup"||S.view==="offline"||S.view==="auth"||S.view==="boot"){
    var body=S.view==="setup"?setupHTML():S.view==="offline"?offlineHTML():S.view==="auth"?authHTML():'<div class="note-box">טוען…</div>';
    $("#app").innerHTML='<header class="top"><span class="sticker">המחברת</span></header>'+body;
    fab.hidden=true;
    return;
  }
  compute();
  if(S.gal){$("#app").innerHTML=galHTML();fab.hidden=!(S.loaded&&canUpload())||S.sheet||!!S.lb;if(S.lb)renderLb();return}
  var html=headerHTML();
  if(S.err){
    html+='<div class="note-box">לא הצלחנו לטעון את הציורים כרגע. בדקו את החיבור לאינטרנט. <button class="linkbtn" data-act="reload">לנסות שוב</button></div>';
  }
  if(!S.loaded&&!S.err){
    html+='<div class="note-box">טוען את הספר…</div>';
  }else if(S.loaded){
    html+=todayHTML()+streaksHTML()+controlsHTML()+daysHTML();
  }
  $("#app").innerHTML=html;
  fab.hidden=!(S.loaded&&canUpload())||S.sheet||!!S.lb;
  if(S.lb)renderLb();
}

function favList(uid,mine){
  var chosen=(S.favs[uid]||[]).map(function(id){return mine.filter(function(d){return d.uuid===id})[0]}).filter(Boolean).slice(0,3);
  if(chosen.length)return {list:chosen,auto:false};
  var top=mine.slice().sort(function(a,b){
    var x=Object.keys(b.reactions||{}).length-Object.keys(a.reactions||{}).length;
    return x||(a.date<b.date?1:-1);
  }).slice(0,3);
  return {list:top,auto:true};
}
function favNoteHTML(gu,own,mine){
  var fv=favList(gu,mine),ed=own&&S.favEdit;
  var sel=ed?S.favEdit:null;
  var show=ed?sel.map(function(id){return mine.filter(function(d){return d.uuid===id})[0]}).filter(Boolean):fv.list;
  var slots="";
  for(var i=0;i<3;i++){
    var d=show[i];
    slots+=d?('<button type="button" class="ff" data-act="open" data-id="'+esc(d.id)+'" aria-label="'+esc(fmtShort(d.date))+'">'+imgTag(d,fmtShort(d.date))+'<span class="fst">★</span></button>')
      :'<div class="ff em" aria-hidden="true">'+(ed?"+":"")+'</div>';
  }
  var info=streakInfo(gu);
  var btn=own?(ed?'<button type="button" class="fpill" data-act="fav-save">שמירה</button><button type="button" class="fpill ghost" data-act="fav-cancel">ביטול</button>'
    :'<button type="button" class="fpill" data-act="fav-edit">עריכה ✎</button>'):"";
  return '<div class="pnote"><span class="ptape"></span><div class="pn-r"><div><div class="pn-nm">'+marker(gu,18)+'<span>'+esc(own?(S.names[gu]||"אני"):nameOf(gu))+'</span></div>'+
    '<div class="pn-c">'+(own?"ציירת ":"צייר/ה ")+mine.length+' ציורים</div></div>'+
    '<div class="pn-st"><b style="color:'+pColor(gu)+'">'+info.cur+'</b><span>'+(info.cur===1?'יום ברצף':'ימים ברצף')+'</span></div></div>'+
    '<div class="pn-h"><span>★ שלושת האהובים'+(own?' עליי':' עליו/ה')+'</span>'+btn+'</div><div class="ffs">'+slots+'</div>'+
    (ed?'<div class="fhint">בחר/י עד 3 ציורים מהרשימה למטה. לחיצה נוספת מסירה.</div>':"")+
    (S.favMsg?'<div class="fhint err">'+esc(S.favMsg)+'</div>':"")+'</div>';
}
function galHTML(){
  var gu=S.galUid||S.uid,own=gu===S.uid;
  var mine=S.drawings.filter(function(d){return d.uid===gu}).sort(function(a,b){return a.date<b.date?1:-1});
  var ed=own&&S.favEdit;
  var cells=mine.map(function(d){
    var k=ed?S.favEdit.indexOf(d.uuid):-1;
    return '<button class="gcell'+(k>=0?' fsel':'')+'" data-act="'+(ed?'fav-pick':'open')+'" data-id="'+esc(d.id)+'" data-u="'+esc(d.uuid)+'" aria-label="'+esc(fmtShort(d.date))+'">'+imgTag(d,fmtShort(d.date))+
      '<span class="gd">'+esc(fmtShort(d.date))+'</span>'+(k>=0?'<span class="fbadge">'+(k+1)+'</span>':'<span class="gn">יום '+dayNum(gu,d.date)+'</span>')+'</button>';
  }).join("");
  return '<header class="top2"><div class="top-r"><span class="sticker">'+(own?"המחברת שלי":"המחברת של "+esc(nameOf(gu)))+'</span>'+
    '</div>'+
    '<button type="button" class="sticker home" data-act="gal-close" aria-label="חזרה לבית"><svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M5 16 16 5l11 11M8 14v12h16V14" fill="none" stroke="#1d2230" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></header>'+favNoteHTML(gu,own,mine)+(mine.length?'<div class="gall">כל הציורים</div>':'')+
    (mine.length?'<div class="ggrid">'+cells+'</div>':'<div class="note-box">'+(own?"עוד אין ציורים. העלה את הראשון.":"עוד אין ציורים למחברת הזו.")+'</div>');
}
function setupHTML(){
  return '<div class="setup"><h2>עוד לא חיברנו מאגר</h2><p>פתחו את הקובץ <code>config.js</code> ומלאו את <code>SUPABASE_URL</code> ואת <code>SUPABASE_ANON_KEY</code>. ההוראות בקובץ README.</p></div>';
}
function offlineHTML(){
  return '<div class="setup"><h2>אין חיבור</h2><p>לא הצלחנו לטעון את רכיבי האפליקציה. בדקו את החיבור לאינטרנט ופתחו שוב.</p><button class="btn primary" data-act="reload">לנסות שוב</button></div>';
}
function authHTML(){
  var su=S.authMode==="signup";
  if(su&&!S.authShape){S.authShape=rndPick(SHAPES);S.authColor=rndPick(PALETTE)}
  return '<form class="auth" id="auth-form" novalidate><h2>'+(su?"פתיחת חשבון":"כניסה")+'</h2>'+
    (su?'<div class="field"><label for="a-name">איך לקרוא לך?</label><input id="a-name" name="name" type="text" autocomplete="nickname" maxlength="30"></div>'+
      '<div class="field"><label for="a-start">מתי התחלת לצייר בספר?</label><input id="a-start" name="start" type="date" max="'+ymd(new Date())+'" value="'+esc(S.authStart||ymd(new Date()))+'"><span class="hint">אם התחלת לפני היום, אחרי ההרשמה תוכל להעלות את הציורים הקודמים.</span></div>'+
      '<div class="field"><label>בחרו צורה וצבע שיסמנו אותך</label>'+pickerHTML(S.authShape,S.authColor,"auth")+'</div>':'')+
    '<div class="field"><label for="a-email">אימייל</label><input id="a-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" value="'+esc(S.authEmail)+'" dir="ltr"></div>'+
    '<div class="field"><label for="a-pw">סיסמה</label><input id="a-pw" name="password" type="password" autocomplete="'+(su?"new-password":"current-password")+'" dir="ltr"></div>'+
    '<p class="msg" id="auth-msg" role="alert"></p>'+
    '<button class="btn primary" type="submit" id="auth-go">'+(su?"יצירת חשבון":"כניסה")+'</button>'+
    '<button class="linkbtn" type="button" data-act="authmode">'+(su?"כבר יש לי חשבון":"אין לי חשבון עדיין")+'</button></form>';
}

var NFI={
  bell:'<svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="#1d2230" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22V15a8 8 0 0 1 16 0v7l2 2H6z" fill="#fff"/><path d="M13.5 27.5a3 3 0 0 0 5 0"/><circle cx="23.5" cy="8.5" r="2.4" fill="#f7b928" stroke="none"/></svg>',
  set:'<svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="#1d2230" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9h22M5 16h22M5 23h22"/><circle cx="21" cy="9" r="3.2" fill="#fff"/><circle cx="11" cy="16" r="3.2" fill="#f7b928"/><circle cx="19" cy="23" r="3.2" fill="#fff"/></svg>'
};
function headerHTML(){
  var nm=S.uid?nameOf(S.uid):"";
  var dn=S.uid?dayNum(S.uid,ymd(new Date())):"";
  var nu=nfUnread();
  return '<header class="top2"><div class="top-r"><button type="button" class="sticker" data-act="gal-open" aria-label="הציורים שלי">המחברת של '+esc(nm)+' ›</button>'+
    '<div class="hbtns"><button type="button" class="rb" data-act="nf-open" aria-label="התראות'+(nu?', '+nu+' חדשות':'')+'">'+NFI.bell+(nu?'<span class="rbadge">'+(nu>99?'99+':nu)+'</span>':'')+'</button>'+
    '<button type="button" class="rb" data-act="start-open" aria-label="ההגדרות שלי">'+NFI.set+'</button></div></div>'+
    '<div class="stamp2" aria-label="יום '+dn+'"><div><b>'+dn+'</b><span>יום</span></div></div></header>';
}

/* ---------- notifications ---------- */
function nfKey(){return "nf-seen-"+(S.uid||"")}
function nfLoad(){try{var v=localStorage.getItem(nfKey());return v?new Set(JSON.parse(v)):null}catch(e){return null}}
function nfSave(set){try{localStorage.setItem(nfKey(),JSON.stringify(Array.from(set).slice(-3000)))}catch(e){}}
function nfItems(){
  var items=[];
  S.drawings.forEach(function(d){
    if(d.uid!==S.uid)return;
    var rs=[];
    Object.keys(d.reactions||{}).forEach(function(u){if(u!==S.uid&&d.reactions[u])rs.push({u:u,e:d.reactions[u],k:"r:"+d.id+":"+u+":"+d.reactions[u]})});
    if(rs.length)items.push({type:"r",d:d,rs:rs,keys:rs.map(function(r){return r.k}),t:0});
    (d.comments||[]).forEach(function(c){if(c.uid!==S.uid)items.push({type:"c",d:d,c:c,keys:["c:"+c.id],t:Date.parse(c.at)||0})});
  });
  return items;
}
function nfUnread(){
  if(!S.loaded||!S.uid)return 0;
  var seen=nfLoad();
  if(!seen){var all=new Set();nfItems().forEach(function(i){i.keys.forEach(function(k){all.add(k)})});nfSave(all);return 0}
  var n=0;nfItems().forEach(function(i){i.keys.forEach(function(k){if(!seen.has(k))n++})});
  return n;
}
function ago(iso){
  var m=Math.round((Date.now()-Date.parse(iso))/60000);
  if(isNaN(m))return "";
  if(m<1)return "הרגע";if(m<60)return "לפני "+(m===1?"דקה":m+" דקות");
  var h=Math.round(m/60);if(h<24)return "לפני "+(h===1?"שעה":h+" שעות");
  var dd=Math.round(h/24);return dd===1?"אתמול":"לפני "+dd+" ימים";
}
function nfRoot(){
  var r=document.getElementById("nf-root");
  if(!r){r=document.createElement("div");r.id="nf-root";document.body.appendChild(r)}
  return r;
}
function nfSorted(){
  var seen=nfLoad()||new Set(),items=nfItems();
  items.forEach(function(i){i.isNew=i.keys.some(function(k){return !seen.has(k)})});
  items.sort(function(a,b){return (b.isNew-a.isNew)||(b.t-a.t)||(a.d.date<b.d.date?1:-1)});
  return items;
}
function nfRow(i){
  var who,txt,sub;
  if(i.type==="r"){
    var others=i.rs,first=others[0],emo=Array.from(new Set(others.map(function(r){return r.e}))).join("");
    who=first.u;
    txt=others.length===1?'<b>'+esc(nameOf(first.u))+'</b> הגיב/ה '+first.e+' על הציור שלך':'<b>'+esc(nameOf(first.u))+' ועוד '+(others.length-1)+'</b> הגיבו '+emo+' על הציור שלך';
    sub='הציור מ-'+esc(fmtShort(i.d.date));
  }else{
    who=i.c.uid;
    txt='<b>'+esc(nameOf(i.c.uid))+'</b> כתב/ה: <span class="nfq">״'+esc(i.c.body.length>60?i.c.body.slice(0,60)+"…":i.c.body)+'״</span>';
    sub=esc(ago(i.c.at))+' · הציור מ-'+esc(fmtShort(i.d.date));
  }
  return '<button type="button" class="nfrow'+(i.isNew?' new':'')+'" data-act="nf-go" data-id="'+esc(i.d.id)+'" data-c="'+(i.type==="c"?1:0)+'" data-k="'+esc(i.keys.join("|"))+'"><span class="nfav">'+marker(who,18)+'</span><span class="nft">'+txt+'<small>'+sub+'</small></span><span class="nfth">'+imgTag(i.d,"")+'</span>'+(i.isNew?'<span class="nfd" aria-hidden="true"></span>':'')+'</button>';
}
function nfOpen(){
  nfPrevClose();
  var items=nfSorted().slice(0,60);
  var nw=items.filter(function(i){return i.isNew}),old=items.filter(function(i){return !i.isNew});
  var body=items.length?
    (nw.length?'<div class="nfsec"><span>חדש</span></div>'+nw.map(nfRow).join(""):"")+
    (old.length?'<div class="nfsec"><span>'+(nw.length?"קודם":"התראות")+'</span></div>'+old.map(nfRow).join(""):""):
    '<div class="nfempty"><div>'+NFI.bell.replace('width="22" height="22"','width="64" height="64"')+'</div><p><b>הכול שקט</b></p><p>כשמישהו יגיב על הציור שלך, תראה את זה כאן.</p></div>';
  nfRoot().innerHTML='<div class="nfv" role="dialog" aria-modal="true" aria-label="התראות"><div class="nf-top"><span class="sticker">התראות</span><button class="icon" data-act="nf-close" aria-label="סגירה">×</button></div><div class="nf-list">'+body+'</div></div>';
  document.body.style.overflow="hidden";$("#fab").hidden=true;
  var all=nfLoad()||new Set();
  nfItems().forEach(function(i){i.keys.forEach(function(k){all.add(k)})});
  nfSave(all);render();
  S.nfOpen=true;
}
function nfPrevRoot(){
  var r=document.getElementById("nfp-root");
  if(!r){r=document.createElement("div");r.id="nfp-root";document.body.appendChild(r)}
  return r;
}
function nfPrevOpen(btn){
  var items=nfSorted().slice(0,3);
  var nn=items.filter(function(i){return i.isNew}).length;
  var r=btn.getBoundingClientRect(),vw=document.documentElement.clientWidth;
  var w=Math.min(310,vw-32),left=Math.max(16,Math.min(vw-16-w,r.left+r.width/2-w/2)),ax=r.left+r.width/2-left;
  var body=items.length?'<div class="nfsec"><span>'+(nn?'חדש · '+nn:'אחרונות')+'</span></div>'+items.map(nfRow).join(""):'<div class="nfempty small"><p><b>הכול שקט</b></p><p>אין התראות עדיין.</p></div>';
  nfPrevRoot().innerHTML='<div class="nfp-bg" data-act="nfp-bg"><div class="nfp" style="top:'+(r.bottom+10)+'px;left:'+left+'px;width:'+w+'px"><span class="nfp-arrow" style="left:'+(ax-8)+'px"></span>'+body+'<button type="button" class="nfp-all" data-act="nf-open">לכל ההתראות ›</button></div></div>';
  S.nfPrev=true;
}
function nfPrevClose(){if(S.nfPrev){S.nfPrev=false;nfPrevRoot().innerHTML=""}}
(function(){
  var tm=null;
  document.addEventListener("pointerdown",function(e){
    var b=e.target.closest&&e.target.closest('[data-act="nf-open"].rb');
    if(!b)return;
    clearTimeout(tm);
    tm=setTimeout(function(){S.nfLP=true;nfPrevOpen(b)},450);
  });
  var stop=function(){clearTimeout(tm);setTimeout(function(){S.nfLP=false},450)};
  document.addEventListener("pointerup",stop);
  document.addEventListener("pointercancel",function(){clearTimeout(tm)});
  document.addEventListener("pointermove",function(e){if(e.pointerType==="mouse")return;});
  document.addEventListener("contextmenu",function(e){
    var b=e.target.closest&&e.target.closest(".rb");
    if(b){e.preventDefault()}
  });
})();
function nfClose(){
  S.nfOpen=false;nfRoot().innerHTML="";
  document.body.style.overflow=(S.lb||S.sheet)?"hidden":"";
  render();
}

/* ---------- streaks ---------- */
var MILES=[7,14,30,50,100,200,365];
var WD=["א","ב","ג","ד","ה","ו","ש"];
function streakInfo(uid){
  var set=new Set(S.drawings.filter(function(d){return d.uid===uid}).map(function(d){return d.date}));
  var today=ymd(new Date());
  var base=new Date();base.setHours(12,0,0,0);
  var drewToday=set.has(today);
  var c=new Date(base);if(!drewToday)c.setDate(c.getDate()-1);
  var cur=0;
  while(set.has(ymd(c))){cur++;c.setDate(c.getDate()-1)}
  var best=0,run=0,prev=null;
  Array.from(set).sort().forEach(function(s){
    run=(prev&&dayDiff(prev,s)===1)?run+1:1;
    if(run>best)best=run;
    prev=s;
  });
  var week=[];
  for(var i=6;i>=0;i--){
    var x=new Date(base);x.setDate(x.getDate()-i);
    var s2=ymd(x);
    week.push({date:s2,on:set.has(s2),today:i===0,dow:x.getDay()});
  }
  return {cur:cur,best:Math.max(best,cur),week:week,drewToday:drewToday};
}
function weekHTML(uid,info,big){
  var k=kindOf(uid),c=pColor(uid);
  return info.week.map(function(w){
    var inner;
    if(w.on)inner=shape(k,c,big?32:18);
    else inner='<span class="ring'+(w.today?' today':'')+'"></span>';
    if(!big)return inner;
    return '<div class="sk-wd'+(w.today?' is-today':'')+'">'+inner+(w.today?'היום':WD[w.dow])+'</div>';
  }).join("");
}
function bigStreakHTML(uid){
  var me=uid===S.uid;
  var i=streakInfo(uid),c=pColor(uid);
  var next=MILES.filter(function(m){return m>i.cur})[0];
  var badge=(i.cur>=7&&MILES.indexOf(i.cur)>=0)?'<span class="sk-badge">הגעת ל-'+i.cur+'</span>':'';
  var risk="";
  if(!i.drewToday){
    if(me)risk='<div class="sk-risk">'+(i.cur>0?'עוד לא ציירת היום. הרצף בסכנה.':'עוד לא ציירת היום. ציור היום מתחיל רצף חדש.')+'</div>';
    else risk='<div class="sk-risk soft">עוד לא '+esc(nameOf(uid))+' צייר/ה היום.</div>';
  }
  var left=next?next-i.cur:0;
  var bar=next?'<div class="sk-bar"><div class="sk-row"><span>עוד '+(left===1?'יום אחד':left+' ימים')+' ליעד של '+next+'</span><span dir="ltr">'+i.cur+' / '+next+'</span></div><div class="sk-track"><div class="sk-fill" style="width:'+Math.round(i.cur/next*100)+'%;background:'+c+'"></div></div></div>':'';
  return '<section class="sk-card">'+
    '<div class="sk-who">'+marker(uid,16)+'<span>'+esc(nameOf(uid))+'</span>'+(me?'<em class="me-tag">אני</em>':'')+'</div>'+
    '<div class="sk-main"><span class="sk-num" style="color:'+c+'">'+i.cur+'</span><span class="sk-lbl">'+(i.cur===1?'יום ברצף':'ימים ברצף')+'</span>'+badge+'</div>'+
    risk+'<div class="sk-week">'+weekHTML(uid,i,true)+'</div>'+bar+
    '<div class="sk-best">השיא: '+daysWord(i.best)+' · '+count(uid)+' ציורים</div></section>';
}
function rowStreakHTML(uid){
  var i=streakInfo(uid),c=pColor(uid);
  return '<div class="sk-r"><div class="sk-nm">'+marker(uid,14)+'<span>'+esc(nameOf(uid))+'</span></div>'+
    '<div class="sk-n" style="color:'+c+'">'+i.cur+'<small>'+(i.cur===1?'יום':'ימים')+'</small></div>'+
    '<div class="sk-mini">'+weekHTML(uid,i,false)+'</div></div>';
}
function skCard(uid){
  var i=streakInfo(uid),c=pColor(uid),me=uid===S.uid;
  var dots=i.week.map(function(w){return '<i style="background:'+(w.on?c:'var(--surface2)')+'"></i>'}).join("");
  var risk=(!i.drewToday)?'<div class="skc-r">'+(me?'עוד לא ציירת':'עוד לא היום')+'</div>':'<div class="skc-r ok">ציירת היום</div>';
  if(!i.drewToday&&!me)risk='<div class="skc-r">עוד לא היום</div>';
  if(i.drewToday&&!me)risk='<div class="skc-r ok">צייר/ה היום</div>';
  return '<button type="button" class="skc'+(me?' me':'')+'" data-act="gal-user" data-uid="'+esc(uid)+'" aria-label="המחברת של '+esc(nameOf(uid))+'"><div class="skc-n">'+marker(uid,16)+'<span>'+esc(nameOf(uid))+'</span></div>'+
    '<div class="skc-num" style="color:'+c+'">'+i.cur+'</div><div class="skc-l">'+(i.cur===1?'יום ברצף':'ימים ברצף')+'</div>'+
    ''+risk+'</button>';
}
function todayStatusHTML(){
  var t=ymd(new Date()),done=0;
  var rows=S.order.map(function(u){
    var on=S.drawings.some(function(d){return d.uid===u&&d.date===t});
    if(on)done++;
    return '<button type="button" class="tsl" data-act="gal-user" data-uid="'+esc(u)+'">'+marker(u,13)+'<span class="tsn">'+esc(nameOf(u))+'</span>'+
      '<span class="tsk'+(on?' on':'')+'" style="--c:'+pColor(u)+'" aria-label="'+(on?'העלה היום':'עוד לא העלה היום')+'">'+(on?'<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.5 8.5 6.7 11.5 12.5 4.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>':'')+'</span></button>';
  }).join("");
  return '<div class="tstat'+(S.order.length>4?' two':'')+'"><h4><span>מי העלה היום</span><small>'+done+'/'+S.order.length+'</small></h4><div class="tsg">'+rows+'</div></div>';
}
function streaksHTML(){
  if(!S.order.length)return "";
  var arr=S.order.map(function(u){return {u:u,c:streakInfo(u).cur}})
    .sort(function(a,b){return b.c-a.c||S.order.indexOf(a.u)-S.order.indexOf(b.u)});
  return '<div class="tsw">'+todayStatusHTML()+'</div>';
}

function todayHTML(){
  var t=ymd(new Date());
  var mine=S.uid?S.byId[t+"_"+S.uid]:null;
  var all=S.order.filter(function(u){return startOf(u)<=t});
  var done=all.filter(function(u){return !!S.byId[t+"_"+u]});
  var miss=S.uid?missingDays(S.uid):0;
  var chips=all.map(function(u){var sent=!!S.byId[t+"_"+u];return '<span class="fchip'+(sent?' on':'')+'">'+marker(u,14)+esc(nameOf(u))+'</span>'}).join("");
  var thumb=mine?'<button class="thumb" data-act="open" data-id="'+esc(mine.id)+'" aria-label="פתיחת הציור של היום">'+imgTag(mine,"הציור של היום")+'</button>':"";
  return '<section class="note"><span class="tape"></span>'+
    '<div class="p">'+esc(promptFor(t))+'</div>'+
    '<div class="note-acts"><button class="nbtn" data-act="pick">'+(mine?"החלפת הציור":"העלאת ציור")+'</button>'+thumb+'</div>'+
    (miss>0?'<button class="linkbtn dk" data-act="pick">יש '+(miss===1?'יום אחד':miss+' ימים')+' בלי ציור. להוסיף?</button>':'')+'</section>'+
    '';
}

function yearHTML(){
  if(!S.first)return "";
  var t=ymd(new Date());
  var start=parse(S.first);
  var off=start.getDay();
  var n=S.order.length;
  var cells="";
  for(var k=0;k<off;k++)cells+='<i class="yc blank"></i>';
  var done=0;
  for(var i=0;i<365;i++){
    var d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12);
    var s=ymd(d);
    var who=S.order.filter(function(u){return S.byId[s+"_"+u]});
    var part=S.order.filter(function(u){return startOf(u)<=s});
    var cls="yc"+(s>t?" future":"");
    if(who.length){
      done++;
      var col=(part.length>1&&who.length===part.length)?"var(--p2)":pColor(who[0]);
      cells+='<button class="'+cls+'" style="background:'+col+'" data-act="openday" data-date="'+s+'" aria-label="'+esc(fmtShort(s))+'"></button>';
    }else cells+='<i class="'+cls+'"></i>';
  }
  var legend=S.order.map(function(u){return '<span><i style="background:'+pColor(u)+'"></i>'+esc(nameOf(u))+'</span>'}).join("");
  if(n>1)legend+='<span><i style="background:var(--p2)"></i>כולם ציירו</span>';
  return '<section class="year"><div class="year-head"><h3>השנה שלכם</h3><span>'+done+' ימים עם ציור מתוך 365</span></div>'+
    '<div class="yg">'+cells+'</div><div class="legend">'+legend+'</div></section>';
}

function controlsHTML(){
  return '<section class="controls"><div class="seg" role="group" aria-label="מי להציג">'+
    '<button data-act="scope" data-s="following" aria-pressed="'+(S.scope==="following")+'">עוקבים</button>'+
    '<button data-act="scope" data-s="all" aria-pressed="'+(S.scope==="all")+'">כולם</button></div></section>';
}

function emptyHTML(){
  return '<div class="empty-state"><div class="cluster">'+shape("tri",COL.b,44)+shape("circ",COL.y,36)+shape("dia",COL.r,44)+shape("half",COL.p,36)+shape("sq",COL.g,40)+'</div>'+
    '<h2>הדף הראשון מחכה</h2><p>'+esc(emptyText())+'</p>'+
    '<button class="btn primary" data-act="pick">העלאת ציור</button></div>';
}

function qrHTML(d){
  var counts={},mine=(S.uid&&d.reactions)?d.reactions[S.uid]:"";
  Object.keys(d.reactions||{}).forEach(function(k){var e=d.reactions[k];if(e)counts[e]=(counts[e]||0)+1});
  var id=esc(d.id);
  var ks=Object.keys(counts).sort(function(x,y){return counts[y]-counts[x]});
  var total=ks.reduce(function(n,e){return n+counts[e]},0);
  var open=S.pick===d.id;
  var picker=open?'<div class="qpick">'+REACTS.map(function(e){return '<button class="qc'+(mine===e?' me':'')+'" data-act="qreact" data-id="'+id+'" data-e="'+e+'" aria-label="תגובה '+e+'">'+e+'</button>'}).join("")+'</div>':"";
  var nc=(d.comments||[]).length;
  var sum=ks.length?ks.slice(0,2).join("")+'<small>'+total+'</small>':'☺+';
  return '<div class="qr" data-id="'+id+'">'+picker+
    '<div class="qra">'+(canUpload()||ks.length?'<button class="qc add'+(mine?' me':'')+'" data-act="qpick" data-id="'+id+'" aria-label="'+(open?"סגירה":"תגובות אימוג׳י")+'">'+(open?'×':sum)+'</button>':'')+
    '<button class="qc" data-act="open" data-focus="c" data-id="'+id+'" aria-label="תגובות">💬'+(nc?'<small>'+nc+'</small>':'')+'</button></div></div>';
}
function refreshQr(d){
  var el=document.querySelector('.qr[data-id="'+d.id+'"]');
  if(el)el.outerHTML=qrHTML(d);
}

function slotHTML(date,uid){
  var d=S.byId[date+"_"+uid];
  var t=ymd(new Date());
  if(!d){
    if(uid===S.uid&&canUpload()&&date<=t&&date>=startOf(uid))
      return '<button class="slot empty add" data-act="add" data-date="'+date+'"><span class="plus" aria-hidden="true">+</span><span>להוסיף ציור</span></button>';
    return "";
  }
  return '<div class="tile"><div class="slot pol"><div class="pimg"><button class="slot-img" data-act="open" data-id="'+esc(d.id)+'" aria-label="'+esc("ציור של "+nameOf(uid)+", "+fmtShort(date))+'">'+
    imgTag(d,"ציור של "+nameOf(uid))+'</button></div>'+
    '<div class="cap"><span class="capn">'+marker(uid,12)+'<b>'+esc(nameOf(uid))+'</b></span>'+qrHTML(d)+'</div></div></div>';
}

function daysHTML(){
  var vis=visible();
  if(!vis.length)return emptyHTML();
  var dates=Array.from(new Set(vis.map(function(d){return d.date}))).sort().reverse();
  var persons=(S.filter==="all"?S.order:[S.filter]).filter(followed);
  var t=ymd(new Date());
  return '<section class="feed">'+dates.map(function(date){
    var ps=persons.filter(function(u){return startOf(u)<=date});
    var pr=promptShown(date);
    var cells=ps.map(function(u){return slotHTML(date,u)}).filter(Boolean);
    return '<article class="day"><div class="day-head"><h3>'+esc(fmtDot(date))+'</h3>'+(pr?'<span class="dp">· '+esc(pr)+'</span>':'')+'</div>'+
      '<div class="slots" style="--n:'+Math.min(cells.length,3)+'">'+cells.join("")+'</div></article>';
  }).join("")+'</section>';
}

function calHTML(){
  var y=S.month.y,m=S.month.m;
  var first=new Date(y,m,1,12);
  var days=new Date(y,m+1,0).getDate();
  var t=ymd(new Date());
  var persons=S.filter==="all"?S.order:[S.filter];
  var h='<div class="cal-nav"><button class="icon" data-act="month" data-d="-1" aria-label="חודש קודם">›</button><h3>'+esc(fMonth.format(first))+'</h3><button class="icon" data-act="month" data-d="1" aria-label="חודש הבא">‹</button></div><div class="cal">';
  ["א","ב","ג","ד","ה","ו","ש"].forEach(function(x){h+='<div class="dow">'+x+'</div>'});
  for(var i=0;i<first.getDay();i++)h+='<div class="cell blank"></div>';
  for(var d=1;d<=days;d++){
    var s=y+"-"+pad(m+1)+"-"+pad(d);
    var ds=persons.map(function(u){return S.byId[s+"_"+u]}).filter(Boolean);
    var cls="cell"+(s===t?" today-c":"");
    if(ds.length){
      h+='<button class="'+cls+'" data-act="openday" data-date="'+s+'" aria-label="'+esc(fmtShort(s))+'"><span class="th">'+
        ds.map(function(x){return '<i style="background-image:url(&quot;'+esc(thumbUrl(x))+'&quot;)"></i>'}).join("")+'</span><span class="n">'+d+'</span></button>';
    }else if(S.uid&&s<=t&&!S.byId[s+"_"+S.uid]&&s>=startOf(S.uid)){
      h+='<button class="'+cls+' plain addable" data-act="add" data-date="'+s+'" aria-label="הוספת ציור ל-'+esc(fmtShort(s))+'"><span class="n">'+d+'</span></button>';
    }else{
      h+='<div class="'+cls+' plain"><span class="n">'+d+'</span></div>';
    }
  }
  return h+'</div>';
}

/* ---------- lightbox ---------- */
function openLb(id){
  S.lb=id;S.editing=false;S.pendingDel=null;
  document.body.style.overflow="hidden";
  $("#fab").hidden=true;
  renderLb();
  var lbe=$("#lb-root .lb");if(lbe){lbe.classList.add("enter");setTimeout(function(){lbe.classList.remove("enter")},400)}
  if(S.focusC){S.focusC=false;setTimeout(function(){var ci=$("#cm-in");if(ci&&S.lb)ci.scrollIntoView({behavior:"smooth",block:"center"})},320)}else{var c=$("#lb-root .lb-close");if(c)c.focus({preventScroll:true})}
}
function closeLb(){
  S.lb=null;S.editing=false;S.pendingDel=null;
  $("#lb-root").innerHTML="";
  document.body.style.overflow=S.sheet?"hidden":"";
  $("#fab").hidden=!(S.loaded&&canUpload())||S.sheet;
}
function renderLb(){
  if(S.editing)return;
  var list=lbList();
  var i=list.findIndex(function(d){return d.id===S.lb});
  if(i<0){closeLb();return}
  var d=list[i];
  var mine=d.uid===S.uid;
  var cin=$("#cm-in");
  var keep=cin?{v:cin.value,f:document.activeElement===cin}:null;
  var counts={},mineR=S.uid&&d.reactions?d.reactions[S.uid]:"";
  Object.keys(d.reactions||{}).forEach(function(k){var e=d.reactions[k];if(e)counts[e]=(counts[e]||0)+1});
  var n=dayNum(d.uid,d.date);
  var react=REACTS.map(function(e){
    return '<button class="react" data-act="react" data-e="'+e+'" aria-pressed="'+(mineR===e)+'" aria-label="תגובה '+e+'">'+e+(counts[e]?'<small>'+counts[e]+'</small>':'')+'</button>';
  }).join("");
  var cms=(d.comments||[]).map(function(c){
    var can=(c.uid===S.uid||d.uid===S.uid)&&canUpload();
    return '<div class="cm"><div class="cm-h"><span class="cm-n">'+marker(c.uid,11)+esc(nameOf(c.uid))+'</span><span class="cm-t">'+esc(fCm.format(new Date(c.at)))+'</span>'+
      (can?'<button class="cm-x" data-act="cmdel" data-cid="'+esc(c.id)+'" aria-label="מחיקת תגובה">×</button>':'')+'</div><p class="cm-b">'+esc(c.body)+'</p></div>';
  }).join("");
  var form=canUpload()?'<form class="cm-form" id="cm-form"><input id="cm-in" class="note-in" maxlength="200" placeholder="כתבו תגובה…" autocomplete="off" aria-label="תגובה"><button class="btn primary" type="submit">שליחה</button></form>':"";
  var acts="";
  if(mine&&canUpload()){
    acts='<button class="btn" data-act="editnote">'+(d.note?"עריכת הערה":"הוספת הערה")+'</button>'+
      '<button class="btn'+(S.pendingDel===d.id?' danger':'')+'" data-act="delete">'+(S.pendingDel===d.id?"לחצו שוב למחיקה":"מחיקה")+'</button>';
  }
  $("#lb-root").innerHTML='<div class="lb" data-act="lb-bg" role="dialog" aria-modal="true" aria-label="ציור"><div class="lb-box">'+
    '<div class="lb-top"><button class="icon lb-close" data-act="lb-close" aria-label="סגירה">×</button><div class="lb-bars" id="lb-bars">'+barsHTML(list,i)+'</div></div>'+
    '<div class="lb-stage" id="lb-stage"><div class="lb-track" id="lb-track">'+slideHTML(list[i-1],-1)+slideHTML(d,0)+slideHTML(list[i+1],1)+'</div></div>'+
    '<div class="lb-info"><div class="lb-meta"><span class="pill">'+marker(d.uid,14)+esc(nameOf(d.uid))+'</span>'+(promptShown(d.date)?'<span class="lb-prompt">'+esc(promptShown(d.date))+'</span>':'')+'</div>'+
    '<div class="lb-date">'+esc(fmtLong(d.date))+' · יום '+n+'</div>'+
    '<p class="lb-note'+(d.note?"":" none")+'">'+(d.note?esc(d.note):"אין הערה")+'</p>'+
    '<div class="reacts">'+react+'</div>'+
    (cms?'<div class="cms">'+cms+'</div>':'')+form+
    (acts?'<div class="lb-acts">'+acts+'</div>':"")+'</div></div></div>';
  if(keep){var ni=$("#cm-in");if(ni){ni.value=keep.v;if(keep.f)ni.focus()}}
  lbStageEvents();lbUpgrade();
}
var FULLOK={};
function barsHTML(list,i){
  var d=list[i],same=list.filter(function(x){return x.date===d.date});
  var k=same.indexOf(d);
  return same.map(function(x,n){return '<i class="'+(n<=k?'on':'')+'"></i>'}).join("");
}
function slideHTML(d,off){
  if(!d)return '<div class="lb-sl" style="left:'+(off*100)+'%"></div>';
  var f=pub(d.path),th=thumbUrl(d),ok=FULLOK[f];
  return '<div class="lb-sl" style="left:'+(off*100)+'%"><img src="'+esc(ok?f:th)+'" data-full="'+esc(f)+'" alt="'+esc("ציור של "+nameOf(d.uid))+'" draggable="false" decoding="async"></div>';
}
function lbUpgrade(){
  document.querySelectorAll("#lb-track img[data-full]").forEach(function(im){
    var f=im.getAttribute("data-full");if(!f||FULLOK[f]||im.getAttribute("src")===f)return;
    var p=new Image();p.onload=function(){FULLOK[f]=1;if(im.isConnected)im.src=f};p.src=f;
  });
}
var lbDrag=null;
function lbStageEvents(){
  var st=$("#lb-stage"),tk=$("#lb-track");if(!st||!tk||st.__ev)return;st.__ev=1;
  st.addEventListener("pointerdown",function(e){if(S.editing)return;lbDrag={x:e.clientX,y:e.clientY,t:performance.now(),dx:0,on:false,id:e.pointerId}});
  st.addEventListener("pointermove",function(e){
    if(!lbDrag)return;var dx=e.clientX-lbDrag.x,dy=e.clientY-lbDrag.y;
    if(!lbDrag.on){if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){lbDrag.on=true;try{st.setPointerCapture(lbDrag.id)}catch(x){}}else return}
    var list=lbList(),i=list.findIndex(function(d){return d.id===S.lb});
    var edge=(dx>0&&i<=0)||(dx<0&&i>=list.length-1);
    lbDrag.dx=edge?dx/3:dx;tk.style.transition="none";tk.style.transform="translateX("+lbDrag.dx+"px)";
  });
  var end=function(){
    if(!lbDrag)return;var g=lbDrag;lbDrag=null;if(!g.on)return;
    var W=st.clientWidth,v=g.dx/(performance.now()-g.t),list=lbList(),i=list.findIndex(function(d){return d.id===S.lb});
    var dir=0;if(Math.abs(g.dx)>W*.22||Math.abs(v)>.45){dir=g.dx<0?1:-1}
    if(dir&&(i+dir<0||i+dir>=list.length))dir=0;
    tk.style.transition="transform .32s cubic-bezier(.2,.8,.2,1)";
    tk.style.transform="translateX("+(dir?-dir*W:0)+"px)";
    if(dir){setTimeout(function(){if(!S.lb)return;S.lb=list[i+dir].id;S.editing=false;S.pendingDel=null;renderLb()},300)}
  };
  st.addEventListener("pointerup",end);st.addEventListener("pointercancel",end);
}
function lbStep(dir){
  var list=lbList();
  var i=list.findIndex(function(d){return d.id===S.lb});
  var j=i+dir;
  if(j<0||j>=list.length)return;
  S.lb=list[j].id;S.editing=false;S.pendingDel=null;renderLb();
}

/* ---------- toast ---------- */
var toastTimer=null;
function toast(msg){
  var r=$("#toast-root");
  r.innerHTML='<div class="toast" role="status">'+esc(msg)+'</div>';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){r.innerHTML=""},3200);
}

/* ---------- supabase helpers ---------- */
function transient(e){
  var m=((e&&e.message)||"")+" "+((e&&e.status)||"");
  return /fetch|network|timeout|timed out|failed|429|502|503|504/i.test(m);
}
async function run(fn){
  for(var a=0;;a++){
    var r;
    try{r=await fn()}catch(e){r={error:e}}
    if(!r||!r.error)return r?r.data:null;
    if(a<3&&transient(r.error)){await new Promise(function(res){setTimeout(res,2000*(a+1))});continue}
    throw r.error;
  }
}

/* ---------- load + realtime ---------- */
async function loadAll(){
  if(!S.sb||!S.uid)return;
  try{
    var res=await Promise.all([
      run(function(){return S.sb.from("drawings").select("*").order("date",{ascending:false}).limit(2000)}),
      run(function(){return S.sb.from("reactions").select("*").limit(10000)}),
      run(function(){return S.sb.from("profiles").select("id,name,start_date,shape,color,favs")}).catch(function(){return run(function(){return S.sb.from("profiles").select("id,name,start_date,shape,color")}).catch(function(){return run(function(){return S.sb.from("profiles").select("id,name,start_date")})})}),
      run(function(){return S.sb.from("profiles").select("id,unfollow")}).catch(function(){return null}),
      run(function(){return S.sb.from("comments").select("*").order("created_at",{ascending:true}).limit(5000)})
    ]);
    var rx={},cm={};
    (res[4]||[]).forEach(function(c){(cm[c.drawing_id]=cm[c.drawing_id]||[]).push({id:c.id,uid:c.user_id,body:c.body,at:c.created_at})});
    (res[1]||[]).forEach(function(r){(rx[r.drawing_id]=rx[r.drawing_id]||{})[r.user_id]=r.emoji});
    S.drawings=(res[0]||[]).map(function(r){
      return {id:r.date+"_"+r.user_id,uuid:r.id,uid:r.user_id,date:r.date,path:r.image_path,thumb:r.thumb_path,note:r.note||"",reactions:rx[r.id]||{},comments:cm[r.id]||[]};
    });
    S.names={};
    S.starts={};S.looks={};S.favs={};
    (res[2]||[]).forEach(function(p){S.names[p.id]=p.name||"";if(Array.isArray(p.favs))S.favs[p.id]=p.favs.slice(0,3);if(p.start_date)S.starts[p.id]=p.start_date;
      if(p.shape&&p.color&&SHAPES.indexOf(p.shape)>=0&&/^#[0-9a-fA-F]{6}$/.test(p.color))S.looks[p.id]={k:p.shape,c:p.color}});
    /* people removed from the group (no profile) are hidden everywhere; their drawings stay stored */
    if((res[2]||[]).length)S.drawings=S.drawings.filter(function(d){return S.names.hasOwnProperty(d.uid)});
    (function(){var me=(res[3]||[]).filter(function(p){return p.id===S.uid})[0];if(me&&Array.isArray(me.unfollow)){S.unf=new Set(me.unfollow);try{localStorage.setItem(UNF_KEY,JSON.stringify(me.unfollow))}catch(e){}}})();
    S.loaded=true;S.err="";S.lastLoad=Date.now();
    var paths=[];S.drawings.forEach(function(d){if(d.thumb)paths.push(d.thumb);if(d.path)paths.push(d.path)});
    try{await signPaths(paths)}catch(e){}
    publishWidget();
    if(!S.asked&&S.uid&&!hasLook(S.uid)){S.asked=true;setTimeout(function(){openStart(true)},300)}
  }catch(e){
    S.err="load";
  }
  render();
}
async function favSave(){
  var arr=(S.favEdit||[]).slice(0,3);
  try{
    await run(function(){return S.sb.from("profiles").update({favs:arr}).eq("id",S.uid)});
    S.favs[S.uid]=arr;S.favEdit=null;S.favMsg="";
  }catch(e){S.favMsg="לא הצלחנו לשמור. נסה שוב עוד רגע."}
  render();
}
var loadTimer=null;
function schedLoad(){clearTimeout(loadTimer);loadTimer=setTimeout(loadAll,500)}
function startRealtime(){
  stopRealtime();
  try{
    S.ch=S.sb.channel("rt-drawings")
      .on("postgres_changes",{event:"*",schema:"public",table:"drawings"},schedLoad)
      .on("postgres_changes",{event:"*",schema:"public",table:"reactions"},schedLoad)
      .on("postgres_changes",{event:"*",schema:"public",table:"comments"},schedLoad)
      .subscribe();
  }catch(e){}
}
function stopRealtime(){
  try{if(S.ch&&S.sb)S.sb.removeChannel(S.ch)}catch(e){}
  S.ch=null;
}

/* ---------- reactions, notes, delete ---------- */
async function doReact(emoji,id){
  if(!S.sb||!S.uid||S.reacting)return;
  var d=S.byId[id||S.lb];if(!d)return;
  d.reactions=d.reactions||{};
  var cur=d.reactions[S.uid];
  var remove=(cur===emoji);
  var prev=cur;
  if(remove)delete d.reactions[S.uid];else d.reactions[S.uid]=emoji;
  refreshQr(d);if(S.lb)renderLb();
  S.reacting=true;
  try{
    if(remove)await run(function(){return S.sb.from("reactions").delete().eq("drawing_id",d.uuid).eq("user_id",S.uid)});
    else await run(function(){return S.sb.from("reactions").upsert({drawing_id:d.uuid,user_id:S.uid,emoji:emoji},{onConflict:"drawing_id,user_id"})});
  }catch(e){
    if(prev)d.reactions[S.uid]=prev;else delete d.reactions[S.uid];
    refreshQr(d);if(S.lb)renderLb();
    toast("לא הצלחנו לשמור את התגובה");
  }
  S.reacting=false;
}
async function doComment(){
  var d=S.byId[S.lb];var inp=$("#cm-in");
  if(!d||!inp||!S.uid)return;
  var v=inp.value.trim().slice(0,200);
  if(!v)return;
  inp.disabled=true;
  try{
    var row=await run(function(){return S.sb.from("comments").insert({drawing_id:d.uuid,body:v}).select().single()});
    (d.comments=d.comments||[]).push({id:row.id,uid:S.uid,body:v,at:row.created_at});
    inp.value="";
    renderLb();refreshQr(d);
    var ni=$("#cm-in");if(ni)ni.focus();
  }catch(e){
    inp.disabled=false;
    toast("לא הצלחנו לשלוח את התגובה");
  }
}
async function delComment(cid){
  var d=S.byId[S.lb];if(!d)return;
  try{
    await run(function(){return S.sb.from("comments").delete().eq("id",cid)});
    d.comments=(d.comments||[]).filter(function(c){return c.id!==cid});
    renderLb();refreshQr(d);
  }catch(e){toast("המחיקה לא הצליחה")}
}
function startEdit(){
  var d=S.byId[S.lb];if(!d)return;
  S.editing=true;
  var info=$("#lb-root .lb-info");
  var box=document.createElement("div");
  box.innerHTML='<label for="note-edit" class="lb-date">הערה</label><textarea id="note-edit" class="note-in" rows="3" maxlength="140"></textarea><div class="lb-acts" style="margin-top:8px"><button class="btn primary" data-act="savenote">שמירה</button><button class="btn" data-act="cancelnote">ביטול</button></div>';
  info.querySelector(".lb-note").replaceWith(box);
  var ta=box.querySelector("textarea");ta.value=d.note||"";ta.focus();
  var acts=info.querySelector(":scope > .lb-acts");if(acts)acts.hidden=true;
}
async function saveNote(){
  var d=S.byId[S.lb];var ta=$("#note-edit");if(!d||!ta)return;
  var v=ta.value.trim().slice(0,140);
  try{
    await run(function(){return S.sb.from("drawings").update({note:v}).eq("id",d.uuid)});
    d.note=v;toast("ההערה נשמרה");
  }catch(e){toast("לא הצלחנו לשמור את ההערה")}
  S.editing=false;renderLb();
}
var delTimer=null;
async function doDelete(){
  var d=S.byId[S.lb];if(!d||d.uid!==S.uid)return;
  if(S.pendingDel!==d.id){
    S.pendingDel=d.id;renderLb();
    clearTimeout(delTimer);delTimer=setTimeout(function(){S.pendingDel=null;if(S.lb)renderLb()},4000);
    return;
  }
  var list=lbList();var i=list.findIndex(function(x){return x.id===d.id});
  var nextId=(list[i+1]||list[i-1]||{}).id||null;
  try{
    await run(function(){return S.sb.from("drawings").delete().eq("id",d.uuid)});
    var files=[d.path,d.thumb].filter(Boolean);
    if(files.length)S.sb.storage.from(BUCKET).remove(files).catch(function(){});
    S.drawings=S.drawings.filter(function(x){return x.id!==d.id});
    toast("הציור נמחק");
    S.pendingDel=null;
    compute();
    if(nextId){S.lb=nextId;renderLb()}else closeLb();
    render();
  }catch(e){toast("המחיקה לא הצליחה")}
}

/* ---------- upload sheet ---------- */
function openSheetWith(files){
  var arr=Array.from(files).filter(function(f){return /^image\//.test(f.type)||/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name)});
  if(!arr.length){toast("בחרו קובץ תמונה");return}
  var today=ymd(new Date());
  var multi=arr.length>1;
  arr.forEach(function(f){
    var date=today;
    if(S.prefDate&&!multi)date=S.prefDate;
    else if(multi&&f.lastModified){var l=ymd(new Date(f.lastModified));date=l>today?today:l}
    U.items.push({file:f,url:URL.createObjectURL(f),date:date,note:""});
  });
  U.items.sort(function(a,b){return a.date<b.date?-1:(a.date>b.date?1:0)});
  S.prefDate=null;U.msg="";
  S.sheet=true;document.body.style.overflow="hidden";
  $("#fab").hidden=true;
  renderSheet();
}
function closeSheet(){
  U.items.forEach(function(it){try{URL.revokeObjectURL(it.url)}catch(e){}});
  U.items=[];U.msg="";U.msg2="";U.busy=false;S.sheet=false;
  $("#sheet-root").innerHTML="";
  document.body.style.overflow=S.lb?"hidden":"";
  $("#fab").hidden=!(S.loaded&&canUpload())||!!S.lb;
}
function warnText(it){
  return (S.uid&&S.byId[it.date+"_"+S.uid])?"כבר יש ציור שלך בתאריך הזה. הוא יוחלף.":"";
}
function renderSheet(){
  var t=ymd(new Date());
  var items=U.items.map(function(it,i){
    return '<div class="item"><img class="pv" src="'+esc(it.url)+'" alt="תצוגה מקדימה" loading="lazy" decoding="async"><div class="f">'+
      '<div><label for="d'+i+'">תאריך</label><input class="note-in" type="date" id="d'+i+'" data-i="'+i+'" data-k="date" value="'+esc(it.date)+'" max="'+t+'"></div>'+
      '<div><label for="n'+i+'">הערה (לא חובה)</label><input class="note-in" type="text" id="n'+i+'" data-i="'+i+'" data-k="note" maxlength="140" value="'+esc(it.note)+'" placeholder="על מה זה?"></div>'+
      '<span class="warn" id="w'+i+'">'+esc(warnText(it))+'</span>'+
      '<button class="rm" data-act="rmitem" data-i="'+i+'">הסרה</button></div></div>';
  }).join("");
  var body=U.items.length?'<div class="items">'+items+'</div>':'<div class="dropzone"><span>לא נבחרו תמונות</span><button class="btn" data-act="pick">בחירת תמונה</button></div>';
  $("#sheet-root").innerHTML='<div class="sheet" data-act="sheet-bg"><div class="sheet-box" role="dialog" aria-modal="true" aria-label="ציור חדש">'+
    '<div class="sheet-head"><h2>ציור חדש</h2><button class="icon" data-act="sheet-close" aria-label="סגירה">×</button></div>'+
    body+(U.msg?'<p class="msg" role="alert">'+esc(U.msg)+'</p>':"")+
    '<div class="sheet-foot"><button class="btn" data-act="pick"'+(U.busy?" disabled":"")+'>הוספת עוד</button>'+
    '<button class="btn primary" data-act="save"'+((U.busy||!U.items.length)?" disabled":"")+'>'+(U.busy?esc(U.msg2||"מעלה…"):(U.items.length>1?"שמירת "+U.items.length+" ציורים":"שמירה"))+'</button></div></div></div>';
}
async function decode(file){
  try{return await createImageBitmap(file,{imageOrientation:"from-image"})}catch(e){}
  try{return await createImageBitmap(file)}catch(e){}
  return await new Promise(function(res,rej){
    var im=new Image();
    var u=URL.createObjectURL(file);
    im.onload=function(){URL.revokeObjectURL(u);res(im)};
    im.onerror=function(){URL.revokeObjectURL(u);rej(new Error("decode"))};
    im.src=u;
  });
}
function toJpeg(src,max,q){
  var w0=src.width||src.naturalWidth,h0=src.height||src.naturalHeight;
  var sc=Math.min(1,max/Math.max(w0,h0));
  var w=Math.round(w0*sc),h=Math.round(h0*sc);
  var c=document.createElement("canvas");c.width=w;c.height=h;
  var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(src,0,0,w,h);
  return new Promise(function(r){c.toBlob(r,"image/jpeg",q)});
}
function errMsg(e){
  var m=((e&&e.message)||"")+"";
  if(m==="decode")return "לא הצלחנו לקרוא את התמונה. נסו קובץ JPG או PNG.";
  if(/maximum allowed size|too large|413/i.test(m))return "הקובץ גדול מדי.";
  if(/row-level security|violates|not authorized|jwt/i.test(m))return "אין הרשאה לשמור. התנתקו והתחברו שוב.";
  if(/quota|storage limit|exceeded/i.test(m))return "נגמר המקום באחסון.";
  return "ההעלאה לא הצליחה. נסו שוב.";
}
async function saveItems(){
  if(U.busy||!canUpload())return;
  for(var k=0;k<U.items.length;k++){if(!U.items[k].date){U.msg="חסר תאריך באחד הציורים.";renderSheet();return}}
  U.busy=true;U.msg="";
  var total=U.items.length,doneN=0;
  while(U.items.length){
    var it=U.items[0];
    U.msg2="מעלה "+(doneN+1)+" מתוך "+total+"…";
    if(doneN===0)renderSheet();else{var sb=$('#sheet-root [data-act="save"]');if(sb)sb.textContent=U.msg2}
    var uploaded=[];
    try{
      var bmp=await decode(it.file);
      var full=await toJpeg(bmp,1400,0.8);
      var thumb=await toJpeg(bmp,520,0.8);
      if(bmp.close)try{bmp.close()}catch(e){}
      if(!full||!thumb)throw new Error("decode");
      var base=S.uid+"/"+it.date+"-"+Date.now();
      var pPath=base+".jpg",tPath=base+"-t.jpg";
      await run(function(){return S.sb.storage.from(BUCKET).upload(pPath,full,{contentType:"image/jpeg",cacheControl:"31536000",upsert:false})});
      uploaded.push(pPath);
      await run(function(){return S.sb.storage.from(BUCKET).upload(tPath,thumb,{contentType:"image/jpeg",cacheControl:"31536000",upsert:false})});
      uploaded.push(tPath);
      var old=S.byId[it.date+"_"+S.uid];
      await run(function(){return S.sb.from("drawings").upsert({user_id:S.uid,date:it.date,image_path:pPath,thumb_path:tPath,note:it.note.trim().slice(0,140)},{onConflict:"user_id,date"})});
      if(old){
        var gone=[old.path,old.thumb].filter(Boolean);
        if(gone.length)S.sb.storage.from(BUCKET).remove(gone).catch(function(){});
      }
      try{URL.revokeObjectURL(it.url)}catch(e){}
      U.items.shift();doneN++;
      var nd=$("#sheet-root .item");if(nd)nd.remove();
    }catch(e){
      if(uploaded.length)S.sb.storage.from(BUCKET).remove(uploaded).catch(function(){});
      U.busy=false;U.msg=errMsg(e);U.msg2="";renderSheet();
      if(doneN)loadAll();
      return;
    }
  }
  U.busy=false;
  closeSheet();
  S.tab="days";
  await loadAll();
  toast(doneN>1?"הציורים נשמרו":"הציור נשמר");
  window.scrollTo(0,0);
}

/* ---------- chooser + scan ---------- */
var ICO={
  scan:'<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="#1d2230" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="7" width="14" height="18" rx="2.5" fill="#fff"/><path d="M12.5 13h7M12.5 17h4.5"/><path d="M4 11V6.5A2.5 2.5 0 0 1 6.5 4H11M21 4h4.5A2.5 2.5 0 0 1 28 6.5V11M28 21v4.5a2.5 2.5 0 0 1-2.5 2.5H21M11 28H6.5A2.5 2.5 0 0 1 4 25.5V21" stroke="#2aa1f0" stroke-width="3"/></svg>',
  cam:'<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="#1d2230" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11.5A2.5 2.5 0 0 1 7.5 9H11l1.6-2.6A1.5 1.5 0 0 1 13.9 6h4.2a1.5 1.5 0 0 1 1.3.4L21 9h3.5a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 24.5 25h-17A2.5 2.5 0 0 1 5 22.5z" fill="#fff"/><circle cx="16" cy="16.5" r="4.6" fill="#f7b928"/><circle cx="23" cy="12.5" r="1" fill="#f0443c" stroke="none"/></svg>',
  gal:'<svg viewBox="0 0 32 32" width="34" height="34" fill="none" stroke="#1d2230" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="6" width="22" height="20" rx="3" fill="#fff"/><circle cx="21" cy="12.5" r="2.6" fill="#f7b928" stroke="none"/><path d="M5.8 22.5 12.5 14l5 6.2 3-3.2L26.2 23.5" fill="#35b872"/></svg>'
};
function chooserRoot(){
  var r=document.getElementById("chooser-root");
  if(!r){r=document.createElement("div");r.id="chooser-root";document.body.appendChild(r)}
  return r;
}
function chOpt(act,ico,t,sub,main){
  return '<button class="chopt'+(main?' main':'')+'" data-act="'+act+'"><span class="chic">'+ico+'</span><span class="cht"><b>'+t+'</b><small>'+sub+'</small></span>'+(main?'<span class="chtag">מומלץ</span>':'')+'</button>';
}
function openChooser(){
  chooserRoot().innerHTML='<div class="sheet ch" data-act="ch-bg"><div class="sheet-box" role="dialog" aria-modal="true" aria-label="ציור חדש">'+
    '<div class="sheet-head"><h2>ציור חדש</h2><button class="icon" data-act="ch-close" aria-label="סגירה">×</button></div>'+
    chOpt("ch-scan",ICO.scan,"סריקת הציור","צלמו את הדף, והוא יתיישר ויתחדד",true)+
    chOpt("ch-gal",ICO.gal,"בחירה מהגלריה","תמונה מהגלריה, שתעבור סריקה")+'</div></div>';
}
function closeChooser(keepPref){
  chooserRoot().innerHTML="";
  if(!keepPref)S.prefDate=null;
}

var SC=null;
function scanRoot(){
  var r=document.getElementById("scan-root");
  if(!r){r=document.createElement("div");r.id="scan-root";document.body.appendChild(r)}
  return r;
}
function closeScan(){
  SC=null;scanRoot().innerHTML="";
  document.body.style.overflow=(S.lb||S.sheet)?"hidden":"";
  $("#fab").hidden=!(S.loaded&&canUpload())||S.sheet||!!S.lb;
}
function otsu(L,n){
  var h=new Array(256).fill(0),i;
  for(i=0;i<n;i++)h[Math.max(0,Math.min(255,Math.round(L[i])))]++;
  var sum=0;for(i=0;i<256;i++)sum+=i*h[i];
  var wB=0,sB=0,best=-1,T=128;
  for(i=0;i<256;i++){
    wB+=h[i];if(!wB)continue;
    var wF=n-wB;if(!wF)break;
    sB+=i*h[i];
    var mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);
    if(v>best){best=v;T=i}
  }
  return T;
}
function autoQuad(c){
  var W=c.width,H=c.height;
  var def=[[W*.06,H*.06],[W*.94,H*.06],[W*.94,H*.94],[W*.06,H*.94]];
  try{
    var gw=120,gh=Math.max(8,Math.round(120*H/W));
    var t=document.createElement("canvas");t.width=gw;t.height=gh;
    var x=t.getContext("2d");x.drawImage(c,0,0,gw,gh);
    var d=x.getImageData(0,0,gw,gh).data,n=gw*gh,L=new Float32Array(n),i;
    for(i=0;i<n;i++)L[i]=.299*d[4*i]+.587*d[4*i+1]+.114*d[4*i+2];
    var T=otsu(L,n),m=new Uint8Array(n);
    for(i=0;i<n;i++)m[i]=L[i]>T?1:0;
    var seen=new Uint8Array(n),best=null;
    for(i=0;i<n;i++){
      if(!m[i]||seen[i])continue;
      var st=[i],cnt=0,mn=[1e9,1e9,-1e9,-1e9],pts={tl:null,br:null,tr:null,bl:null};
      seen[i]=1;
      var sTL=1e9,sBR=-1e9,sTR=-1e9,sBL=1e9;
      while(st.length){
        var p=st.pop(),px=p%gw,py=(p-px)/gw;cnt++;
        var s1=px+py,s2=px-py;
        if(s1<sTL){sTL=s1;pts.tl=[px,py]}
        if(s1>sBR){sBR=s1;pts.br=[px,py]}
        if(s2>sTR){sTR=s2;pts.tr=[px,py]}
        if(s2<sBL){sBL=s2;pts.bl=[px,py]}
        if(px>0&&m[p-1]&&!seen[p-1]){seen[p-1]=1;st.push(p-1)}
        if(px<gw-1&&m[p+1]&&!seen[p+1]){seen[p+1]=1;st.push(p+1)}
        if(py>0&&m[p-gw]&&!seen[p-gw]){seen[p-gw]=1;st.push(p-gw)}
        if(py<gh-1&&m[p+gw]&&!seen[p+gw]){seen[p+gw]=1;st.push(p+gw)}
      }
      if(!best||cnt>best.cnt)best={cnt:cnt,pts:pts};
    }
    if(!best||best.cnt<.2*n||best.cnt>.97*n)return def;
    var f=function(p){return [(p[0]+.5)*W/gw,(p[1]+.5)*H/gh]};
    var q=[f(best.pts.tl),f(best.pts.tr),f(best.pts.br),f(best.pts.bl)];
    var a=0,k;
    for(k=0;k<4;k++){var u=q[k],v=q[(k+1)%4];a+=u[0]*v[1]-v[0]*u[1]}
    if(Math.abs(a)/2<.15*W*H)return def;
    return q;
  }catch(e){return def}
}
function warpQuad(src,q,maxSide){
  var SW=src.width,SH=src.height;
  var sd=src.getContext("2d").getImageData(0,0,SW,SH).data;
  var dist=function(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])};
  var w=(dist(q[0],q[1])+dist(q[3],q[2]))/2,h=(dist(q[0],q[3])+dist(q[1],q[2]))/2;
  var k=maxSide/Math.max(w,h);
  var ow=Math.max(8,Math.round(w*k)),oh=Math.max(8,Math.round(h*k));
  var x0=q[0][0],y0=q[0][1],x1=q[1][0],y1=q[1][1],x2=q[2][0],y2=q[2][1],x3=q[3][0],y3=q[3][1];
  var dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
  var g=0,hh=0,a,b,d,e;
  var den=dx1*dy2-dy1*dx2;
  if(Math.abs(dx3)>1e-9||Math.abs(dy3)>1e-9){g=(dx3*dy2-dy3*dx2)/den;hh=(dx1*dy3-dy1*dx3)/den}
  a=x1-x0+g*x1;b=x3-x0+hh*x3;d=y1-y0+g*y1;e=y3-y0+hh*y3;
  var out=document.createElement("canvas");out.width=ow;out.height=oh;
  var octx=out.getContext("2d"),od=octx.createImageData(ow,oh),o=od.data;
  var j,i,idx=0;
  for(j=0;j<oh;j++){
    var t=(j+.5)/oh;
    for(i=0;i<ow;i++){
      var s=(i+.5)/ow,dn=g*s+hh*t+1;
      var X=(a*s+b*t+x0)/dn-.5,Y=(d*s+e*t+y0)/dn-.5;
      if(X<0)X=0;else if(X>SW-1.001)X=SW-1.001;
      if(Y<0)Y=0;else if(Y>SH-1.001)Y=SH-1.001;
      var xi=X|0,yi=Y|0,fx=X-xi,fy=Y-yi,p00=(yi*SW+xi)*4,p10=p00+4,p01=p00+SW*4,p11=p01+4;
      var w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
      o[idx]=sd[p00]*w00+sd[p10]*w10+sd[p01]*w01+sd[p11]*w11;
      o[idx+1]=sd[p00+1]*w00+sd[p10+1]*w10+sd[p01+1]*w01+sd[p11+1]*w11;
      o[idx+2]=sd[p00+2]*w00+sd[p10+2]*w10+sd[p01+2]*w01+sd[p11+2]*w11;
      o[idx+3]=255;idx+=4;
    }
  }
  octx.putImageData(od,0,0);
  return out;
}
function maxFilt(L,w,h,r){
  var tmp=new Float32Array(w*h),out=new Float32Array(w*h),x,y,k,m;
  for(y=0;y<h;y++)for(x=0;x<w;x++){m=0;for(k=-r;k<=r;k++){var xx=x+k;if(xx<0||xx>=w)continue;var v=L[y*w+xx];if(v>m)m=v}tmp[y*w+x]=m}
  for(y=0;y<h;y++)for(x=0;x<w;x++){m=0;for(k=-r;k<=r;k++){var yy=y+k;if(yy<0||yy>=h)continue;var v2=tmp[yy*w+x];if(v2>m)m=v2}out[y*w+x]=m}
  return out;
}
function boxBlur(L,w,h,r){
  var tmp=new Float32Array(w*h),out=new Float32Array(w*h),x,y,k;
  for(y=0;y<h;y++)for(x=0;x<w;x++){var s=0,c=0;for(k=-r;k<=r;k++){var xx=x+k;if(xx<0||xx>=w)continue;s+=L[y*w+xx];c++}tmp[y*w+x]=s/c}
  for(y=0;y<h;y++)for(x=0;x<w;x++){var s2=0,c2=0;for(k=-r;k<=r;k++){var yy=y+k;if(yy<0||yy>=h)continue;s2+=tmp[yy*w+x];c2++}out[y*w+x]=s2/c2}
  return out;
}
function enhance(c,mode){
  var w=c.width,h=c.height;
  var gw=96,gh=Math.max(8,Math.round(96*h/w));
  var t=document.createElement("canvas");t.width=gw;t.height=gh;
  var tx=t.getContext("2d");tx.drawImage(c,0,0,gw,gh);
  var td=tx.getImageData(0,0,gw,gh).data,L=new Float32Array(gw*gh),i;
  for(i=0;i<gw*gh;i++)L[i]=.299*td[4*i]+.587*td[4*i+1]+.114*td[4*i+2];
  var M=boxBlur(boxBlur(maxFilt(L,gw,gh,7),gw,gh,4),gw,gh,4);
  var G=new Float32Array(gw*gh);
  for(i=0;i<gw*gh;i++)G[i]=Math.max(.85,Math.min(2.4,247/Math.max(M[i],100)));
  var id=c.getContext("2d").getImageData(0,0,w,h),p=id.data;
  var x,y,idx=0;
  for(y=0;y<h;y++){
    var gy=(y+.5)/h*gh-.5;if(gy<0)gy=0;if(gy>gh-1.001)gy=gh-1.001;
    var yi=gy|0,fy=gy-yi;
    for(x=0;x<w;x++){
      var gx=(x+.5)/w*gw-.5;if(gx<0)gx=0;if(gx>gw-1.001)gx=gw-1.001;
      var xi=gx|0,fx=gx-xi,b0=yi*gw+xi;
      var gain=G[b0]*(1-fx)*(1-fy)+G[b0+1]*fx*(1-fy)+G[b0+gw]*(1-fx)*fy+G[b0+gw+1]*fx*fy;
      var r=p[idx]*gain,g=p[idx+1]*gain,b=p[idx+2]*gain;
      if(mode==="clean"){
        var l=(.299*r+.587*g+.114*b-110)/130;
        l=l<0?0:l>1?1:l;l=Math.pow(l,1.7)*255;
        p[idx]=p[idx+1]=p[idx+2]=l;
      }else{
        r=(r-25)*1.1333;g=(g-25)*1.1333;b=(b-25)*1.1333;
        p[idx]=r<0?0:r>255?255:r;p[idx+1]=g<0?0:g>255?255:g;p[idx+2]=b<0?0:b>255?255:b;
      }
      idx+=4;
    }
  }
  var out=document.createElement("canvas");out.width=w;out.height=h;
  out.getContext("2d").putImageData(id,0,0);
  return out;
}
async function startScan(file){
  var bmp;
  try{bmp=await decode(file)}catch(e){toast("לא הצלחנו לקרוא את התמונה");return}
  var W0=bmp.width||bmp.naturalWidth,H0=bmp.height||bmp.naturalHeight;
  var sc=Math.min(1,2400/Math.max(W0,H0));
  var wc=document.createElement("canvas");wc.width=Math.round(W0*sc);wc.height=Math.round(H0*sc);
  var cx=wc.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,wc.width,wc.height);cx.drawImage(bmp,0,0,wc.width,wc.height);
  if(bmp.close)try{bmp.close()}catch(e){}
  var ps=Math.min(1,900/Math.max(wc.width,wc.height));
  var pv=document.createElement("canvas");pv.width=Math.round(wc.width*ps);pv.height=Math.round(wc.height*ps);
  pv.getContext("2d").drawImage(wc,0,0,pv.width,pv.height);
  var q=autoQuad(wc).map(function(p){return [p[0]*ps,p[1]*ps]});
  SC={file:file,work:wc,pv:pv,pvUrl:pv.toDataURL("image/jpeg",.82),q:q,drag:null,phase:"corners",mode:"natural",res:{},busy:false};
  document.body.style.overflow="hidden";$("#fab").hidden=true;
  renderScan();
}
function scanTop(title){
  return '<div class="sc-top"><span class="sticker">'+title+'</span><button class="icon" data-act="sc-cancel" aria-label="סגירה">×</button></div>';
}
function handlesSvg(){
  var pw=SC.pv.width,ph=SC.pv.height,r=Math.max(pw,ph)*.028;
  var poly='<polygon id="sc-poly" points="'+SC.q.map(function(p){return p[0]+","+p[1]}).join(" ")+'" fill="rgba(42,161,240,.12)" stroke="#2aa1f0" stroke-width="'+(r*.2)+'" stroke-dasharray="'+(r*.7)+' '+(r*.5)+'"/>';
  var hs=SC.q.map(function(p,i){return '<g data-h="'+i+'"><circle class="hh" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(r*2.2)+'" fill="transparent"/><circle class="hv" cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="#2aa1f0" stroke="#fff" stroke-width="'+(r*.28)+'"/></g>'}).join("");
  return '<svg id="sc-svg" viewBox="0 0 '+pw+' '+ph+'">'+poly+hs+'</svg>';
}
function updateHandles(){
  var poly=$("#sc-poly");if(!poly)return;
  poly.setAttribute("points",SC.q.map(function(p){return p[0]+","+p[1]}).join(" "));
  Array.prototype.forEach.call(document.querySelectorAll("#sc-svg [data-h]"),function(g){
    var p=SC.q[Number(g.getAttribute("data-h"))];
    Array.prototype.forEach.call(g.children,function(c){c.setAttribute("cx",p[0]);c.setAttribute("cy",p[1])});
  });
}
function scanModeUrl(m){
  if(m==="orig")return SC.pvUrl;
  if(!SC.res[m+"Url"])SC.res[m+"Url"]=SC.res[m].toDataURL("image/jpeg",.85);
  return SC.res[m+"Url"];
}
function renderScan(){
  if(!SC)return;
  var root=scanRoot(),h;
  if(SC.phase==="corners"){
    h='<div class="scanv">'+scanTop("התאמת הפינות")+
      '<div class="sc-stage"><div class="sc-frame"><div class="sc-in"><img src="'+SC.pvUrl+'" alt="התמונה שצולמה" draggable="false">'+handlesSvg()+'</div></div></div>'+
      '<div class="sc-ctl"><div class="sc-hint">גררו את הנקודות כך שיסמנו את פינות הדף</div>'+
      '<div class="sc-row"><button class="btn" data-act="sc-cancel">ביטול</button><button class="btn dark" data-act="sc-go">סריקה</button></div></div></div>';
  }else{
    var tabs=[["orig","המקור"],["natural","טבעי"],["clean","נקי"]].map(function(t){return '<button class="sc-tab" data-act="sc-mode" data-m="'+t[0]+'" aria-pressed="'+(SC.mode===t[0])+'">'+t[1]+'</button>'}).join("");
    h='<div class="scanv">'+scanTop("סריקה")+
      '<div class="sc-stage"><div class="sc-frame"><div class="sc-in"><img src="'+scanModeUrl(SC.mode)+'" alt="תוצאת הסריקה" draggable="false"></div></div></div>'+
      '<div class="sc-ctl"><div class="sc-tabs">'+tabs+'</div><div class="sc-hint">בכל מצב אפשר לחזור לתמונה המקורית</div>'+
      '<div class="sc-row"><button class="btn" data-act="sc-retake">צילום מחדש</button><button class="btn dark" data-act="sc-use">שימוש בסריקה</button></div></div></div>';
  }
  if(SC.busy)h+='<div class="sc-busy">מעבד את הסריקה…</div>';
  root.innerHTML=h;
}
function scanGo(){
  if(!SC||SC.busy)return;
  SC.busy=true;renderScan();
  setTimeout(function(){
    try{
      var k=SC.work.width/SC.pv.width;
      var q=SC.q.map(function(p){return [p[0]*k,p[1]*k]});
      var warped=warpQuad(SC.work,q,1600);
      SC.res={natural:enhance(warped,"natural"),clean:enhance(warped,"clean")};
      SC.phase="result";SC.mode="natural";
    }catch(e){
      toast("הסריקה לא הצליחה. אפשר לשלוח את התמונה כמו שהיא.");
      SC.phase="result";SC.mode="orig";SC.res={};
    }
    SC.busy=false;renderScan();
  },40);
}
function scanUse(){
  if(!SC||SC.busy)return;
  var m=SC.mode,file=SC.file;
  if(m==="orig"||!SC.res[m]){closeScan();openSheetWith([file]);return}
  var cv=SC.res[m];
  cv.toBlob(function(b){
    if(!b){toast("לא הצלחנו לשמור את הסריקה");return}
    var f=new File([b],"scan.jpg",{type:"image/jpeg",lastModified:Date.now()});
    closeScan();openSheetWith([f]);
  },"image/jpeg",.92);
}
document.addEventListener("pointerdown",function(e){
  var g=e.target.closest&&e.target.closest("#sc-svg [data-h]");
  if(g&&SC&&SC.phase==="corners"){SC.drag=Number(g.getAttribute("data-h"));e.preventDefault()}
});
document.addEventListener("pointermove",function(e){
  if(!SC||SC.drag==null)return;
  var svg=$("#sc-svg");if(!svg)return;
  var r=svg.getBoundingClientRect();
  var x=(e.clientX-r.left)/r.width*SC.pv.width,y=(e.clientY-r.top)/r.height*SC.pv.height;
  x=Math.max(0,Math.min(SC.pv.width,x));y=Math.max(0,Math.min(SC.pv.height,y));
  SC.q[SC.drag]=[x,y];updateHandles();
});
function endDrag(){if(SC)SC.drag=null}
document.addEventListener("pointerup",endDrag);
document.addEventListener("pointercancel",endDrag);

/* ---------- start date ---------- */
function startRoot(){
  var r=document.getElementById("start-root");
  if(!r){r=document.createElement("div");r.id="start-root";document.body.appendChild(r)}
  return r;
}
function openStart(first){
  if(!S.uid)return;
  S.startModal=true;document.body.style.overflow="hidden";
  var t=ymd(new Date());
  var lk=S.looks[S.uid]||{};
  S.setShape=lk.k||rndPick(SHAPES);
  S.setColor=lk.c||rndPick(PALETTE);
  if(first!==true)setTimeout(pnLoad,0);
  startRoot().innerHTML='<div class="sheet" data-act="start-bg"><div class="sheet-box" role="dialog" aria-modal="true" aria-label="ההגדרות שלי">'+
    '<div class="sheet-head"><h2>'+(first===true?"בחרו צורה וצבע":"ההגדרות שלי")+'</h2><button class="icon" data-act="start-close" aria-label="סגירה">×</button></div>'+
    '<p class="hint">הצורה והצבע שלך מסמנים אותך בכל מקום באפליקציה, והם לא ישתנו כשמצטרפים אחרים.</p>'+
    pickerHTML(S.setShape,S.setColor,"set")+
    (first===true?'':followListHTML())+
    '<div><label for="start-in" class="lb-date">תאריך הציור הראשון</label><input id="start-in" class="note-in" type="date" max="'+t+'" value="'+esc(startOf(S.uid))+'"></div>'+
    (first===true?'':pnHTML())+
    '<p class="msg" id="start-msg" role="alert"></p>'+(first===true?'':'<button type="button" class="btn logout" data-act="logout">התנתקות '+PNI.out+'</button>')+
    '<div class="sheet-foot"><button class="btn" data-act="start-close">ביטול</button><button class="btn primary" data-act="start-save">שמירה</button></div></div></div>';
}
function closeStart(){
  S.startModal=false;startRoot().innerHTML="";
  document.body.style.overflow=(S.lb||S.sheet)?"hidden":"";
}
async function saveStart(){
  var inp=$("#start-in"),msg=$("#start-msg");
  var v=inp?inp.value:"";
  if(!v||v>ymd(new Date())){msg.textContent="בחרו תאריך שאינו בעתיד.";return}
  try{
    await run(function(){return S.sb.from("profiles").update({start_date:v,shape:S.setShape,color:S.setColor}).eq("id",S.uid)});
    S.starts[S.uid]=v;S.looks[S.uid]={k:S.setShape,c:S.setColor};
    var pnErr=false;
    try{await pnSave()}catch(e){pnErr=true}
    closeStart();render();
    toast(pnErr?"נשמר, אבל ההתראות לא נשמרו":"נשמר");
  }catch(e){msg.textContent="לא הצלחנו לשמור. ודאו שהרצתם את העדכון ב-Supabase ונסו שוב."}
}
function pkRefresh(g){
  var kind=g==="set"?S.setShape:S.authShape,color=g==="set"?S.setColor:S.authColor;
  var el=document.getElementById("pk-"+g);if(!el)return;
  var tmp=document.createElement("div");tmp.innerHTML=pickerHTML(kind,color,g);
  el.parentNode.replaceChild(tmp.firstChild,el);
}

/* ---------- push notifications ---------- */
var VAPID_KEY=null;
var PNI={out:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c9342b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M19 12H9"/></svg>'};
S.pn={loaded:false,err:false,enabled:false,reminders:[],activity:true,sub:null,hadRow:false,msg:""};
function pnSupport(){
  var ok=("serviceWorker" in navigator)&&("PushManager" in window)&&("Notification" in window);
  if(ok)return "ok";
  var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  return ios?"ios":"none";
}
function mm2s(m){var h=Math.floor(m/60),n=m%60;return (h<10?"0":"")+h+":"+(n<10?"0":"")+n}
function s2mm(v){var p=String(v||"").split(":");var h=Number(p[0]),n=Number(p[1]);return (isNaN(h)||isNaN(n))?null:h*60+n}
function b64u(s){var p="=".repeat((4-s.length%4)%4),b=(s+p).replace(/-/g,"+").replace(/_/g,"/"),r=atob(b),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
async function pnLoad(){
  S.pn.loaded=false;S.pn.err=false;S.pn.msg="";
  try{
    var r=await S.sb.from("push_prefs").select("*").eq("user_id",S.uid).maybeSingle();
    if(r.error)throw r.error;
    var row=r.data;
    S.pn.hadRow=!!row;
    if(row){S.pn.enabled=!!row.enabled;S.pn.reminders=(row.reminders||[]).slice(0,2);S.pn.activity=row.activity!==false;S.pn.sub=row.subscription||null}
    else{S.pn.enabled=false;S.pn.reminders=[];S.pn.activity=true;S.pn.sub=null}
    if(S.pn.enabled&&pnSupport()==="ok"){
      try{
        if(Notification.permission!=="granted"){S.pn.enabled=false}
        else{var reg=await navigator.serviceWorker.ready;var cur=await reg.pushManager.getSubscription();if(cur)S.pn.sub=cur.toJSON();else S.pn.enabled=false}
      }catch(e){}
    }
    S.pn.loaded=true;
  }catch(e){S.pn.err=true;S.pn.loaded=true}
  pnRefresh();
}
function tgHTML(on,act,label,dis){return '<button type="button" role="switch" class="tg'+(on?' on':'')+'" aria-checked="'+on+'" aria-label="'+label+'" data-act="'+act+'"'+(dis?' disabled':'')+'></button>'}
function pnHTML(){
  var sup=pnSupport(),p=S.pn,h='<div class="pn" id="pn-box"><div class="pn-h"><span>התראות לטלפון</span>'+tgHTML(p.enabled,"pn-toggle","התראות לטלפון",p.err||sup!=="ok")+'</div>'+
    '<p class="hint">תזכורות לצייר, ועדכונים כשמישהו מגיב על הציורים שלך.</p>';
  if(p.err){h+='<div class="pn-note">ההתראות עוד לא הופעלו בשרת. אחרי שמריצים את העדכון ב-Supabase הן יעבדו.</div>'}
  else if(sup==="ios"){h+='<div class="pn-note"><b>רוצה התראות באייפון?</b> צריך להוסיף את האפליקציה למסך הבית: בספארי, כפתור השיתוף ← ״הוסף למסך הבית״, ולפתוח משם. נדרש iOS 16.4 ומעלה.</div>'}
  else if(sup==="none"){h+='<div class="pn-note">הדפדפן הזה לא תומך בהתראות.</div>'}
  else if(p.enabled){
    h+='<div class="pn-sub">התזכורות שלי</div>';
    p.reminders.forEach(function(m,i){
      h+='<div class="pn-rem"><b>תזכורת '+(i+1)+'</b><input type="time" class="pn-time" data-i="'+i+'" value="'+mm2s(m)+'" aria-label="שעת תזכורת '+(i+1)+'"><button type="button" class="pn-rm" data-act="pn-rm" data-i="'+i+'">הסרה</button></div>';
    });
    if(p.reminders.length<2)h+='<button type="button" class="pn-add" data-act="pn-add">+ '+(p.reminders.length?'הוספת תזכורת נוספת':'הוספת תזכורת')+'</button>';
    h+='<div class="pn-note y">כל תזכורת נשלחת בשעה שבחרת, רק אם עוד לא העלית ציור היום.</div>'+
      '<div class="pn-line"><span>עדכון על כל תגובה ואימוג׳י</span>'+tgHTML(p.activity,"pn-act","עדכון על תגובות")+'</div>'+
      '<button type="button" class="btn pn-test" data-act="pn-test">שליחת התראת בדיקה</button>';
  }
  if(p.msg)h+='<p class="pn-msg" role="status">'+esc(p.msg)+'</p>';
  return h+'</div>';
}
function pnRefresh(){var el=document.getElementById("pn-box");if(!el)return;var t=document.createElement("div");t.innerHTML=pnHTML();el.parentNode.replaceChild(t.firstChild,el)}
async function pnKey(){
  if(VAPID_KEY)return VAPID_KEY;
  var r=await S.sb.functions.invoke("push",{body:{action:"vapid"}});
  if(r.error||!r.data||!r.data.key)throw new Error("no key");
  VAPID_KEY=r.data.key;return VAPID_KEY;
}
async function pnToggle(){
  var p=S.pn;
  if(p.enabled){p.enabled=false;p.msg="";pnRefresh();return}
  if(pnSupport()!=="ok")return;
  var perm;
  try{perm=await Notification.requestPermission()}catch(e){perm="denied"}
  if(perm!=="granted"){p.msg="ההרשאה לא אושרה. אפשר לאשר בהגדרות האייפון ← התראות ← המחברת.";pnRefresh();return}
  try{
    var reg=await navigator.serviceWorker.ready;
    var sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(await pnKey())});
    p.sub=sub.toJSON();p.enabled=true;
    if(!p.reminders.length)p.reminders=[1200];
    p.msg="";
  }catch(e){p.msg="לא הצלחנו להפעיל התראות. נסו שוב."}
  pnRefresh();
}
async function pnSave(){
  var p=S.pn;
  if(!p.loaded||p.err)return;
  var tz="Asia/Jerusalem";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||tz}catch(e){}
  if(p.enabled&&p.sub){
    var rem=Array.from(new Set(p.reminders.filter(function(m){return m!=null}))).sort(function(a,b){return a-b}).slice(0,2);
    var r=await S.sb.from("push_prefs").upsert({user_id:S.uid,subscription:p.sub,enabled:true,reminders:rem,activity:p.activity,tz:tz,updated_at:new Date().toISOString()});
    if(r&&r.error)throw r.error;
    p.hadRow=true;
  }else if(p.hadRow){
    var r2=await S.sb.from("push_prefs").update({enabled:false,updated_at:new Date().toISOString()}).eq("user_id",S.uid);
    if(r2&&r2.error)throw r2.error;
  }
}
async function pnTest(){
  var p=S.pn;
  p.msg="שולח…";pnRefresh();
  try{
    await pnSave();
    var r=await S.sb.functions.invoke("push",{body:{action:"test"}});
    if(r.error)throw r.error;
    p.msg="נשלחה התראת בדיקה. אם לא הגיעה תוך רגע, בדוק שההתראות מאושרות בהגדרות האייפון.";
  }catch(e){p.msg="לא הצלחנו לשלוח. ודאו שהפונקציה הותקנה ב-Supabase."}
  pnRefresh();
}

/* ---------- auth ---------- */
function authErr(e){
  var m=((e&&e.message)||"")+"";
  if(/invalid login/i.test(m))return "האימייל או הסיסמה שגויים.";
  if(/already registered|already been registered/i.test(m))return "כבר יש חשבון עם האימייל הזה. עברו לכניסה.";
  if(/at least|weak|short/i.test(m))return "הסיסמה קצרה מדי. צריך לפחות 6 תווים.";
  if(/not confirmed/i.test(m))return "צריך לאשר את האימייל. ב-Supabase אפשר לכבות את אישור האימייל.";
  if(/signups? (are )?(not allowed|disabled)/i.test(m))return "ההרשמה סגורה.";
  if(/valid email|invalid email|email address/i.test(m))return "כתובת האימייל לא תקינה.";
  if(/rate limit/i.test(m))return "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.";
  if(transient(e))return "אין חיבור. נסו שוב.";
  return "משהו השתבש. נסו שוב.";
}
async function doAuth(form){
  var msg=$("#auth-msg"),btn=$("#auth-go");
  var email=form.email.value.trim(),pw=form.password.value;
  var name=form.name?form.name.value.trim():"";
  var start=form.start?form.start.value:"";
  S.authEmail=email;
  if(!email||!pw){msg.textContent="צריך אימייל וסיסמה.";return}
  if(S.authMode==="signup"&&!name){msg.textContent="איך לקרוא לך?";return}
  if(S.authMode==="signup"&&(!start||start>ymd(new Date()))){msg.textContent="בחרו תאריך התחלה שאינו בעתיד.";return}
  msg.textContent="";btn.disabled=true;
  try{
    var r;
    if(S.authMode==="signup"){
      r=await S.sb.auth.signUp({email:email,password:pw,options:{data:{name:name,start_date:start,shape:S.authShape,color:S.authColor}}});
      if(!r.error&&!r.data.session){
        msg.textContent="החשבון נוצר, אבל צריך לאשר את האימייל לפני כניסה.";
        btn.disabled=false;return;
      }
    }else{
      r=await S.sb.auth.signInWithPassword({email:email,password:pw});
    }
    if(r.error){msg.textContent=authErr(r.error);btn.disabled=false}
  }catch(e){msg.textContent=authErr(e);btn.disabled=false}
}
function onSession(sess){
  if(sess&&sess.user){
    if(S.uid===sess.user.id&&S.view==="app")return;
    S.uid=sess.user.id;S.view="app";S.loaded=false;S.err="";
    render();loadAll();startRealtime();
  }else{
    S.uid=null;S.view="auth";S.drawings=[];S.names={};S.loaded=false;
    stopRealtime();closeLbSilent();render();
  }
}
function closeLbSilent(){S.lb=null;S.sheet=false;$("#lb-root").innerHTML="";$("#sheet-root").innerHTML="";document.body.style.overflow=""}

/* ---------- events ---------- */
document.addEventListener("error",function(e){if(e.target&&e.target.tagName==="IMG")e.target.classList.add("broken")},true);

document.addEventListener("submit",function(e){
  if(e.target&&e.target.id==="auth-form"){e.preventDefault();doAuth(e.target)}
  if(e.target&&e.target.id==="cm-form"){e.preventDefault();doComment()}
});
document.addEventListener("input",function(e){
  var t=e.target;
  if(t&&t.id==="a-email"){S.authEmail=t.value;return}
  if(t&&t.id==="a-start"){S.authStart=t.value;return}
  if(!t.matches||!t.matches("[data-i][data-k]"))return;
  var i=Number(t.getAttribute("data-i")),k=t.getAttribute("data-k");
  var it=U.items[i];if(!it)return;
  it[k]=t.value;
  if(k==="date"){var w=$("#w"+i);if(w)w.textContent=warnText(it)}
});

var swipe=null;
document.addEventListener("pointerdown",function(e){
  var st=e.target.closest&&e.target.closest("#lb-stage");
  swipe=st?{x:e.clientX,y:e.clientY}:null;
});
document.addEventListener("pointerup",function(e){
  if(!swipe||!S.lb)return;
  var dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)lbStep(dx<0?1:-1);
});
document.addEventListener("pointercancel",function(){swipe=null});
document.addEventListener("click",function(e){
  var pk=e.target.closest&&e.target.closest("[data-act='pk-shape'],[data-act='pk-color']");
  if(pk){
    var g=pk.getAttribute("data-g"),v=pk.getAttribute("data-v"),isS=pk.getAttribute("data-act")==="pk-shape";
    if(g==="set"){if(isS)S.setShape=v;else S.setColor=v}else{if(isS)S.authShape=v;else S.authColor=v}
    pkRefresh(g);return;
  }
  var el=e.target.closest("[data-act]");
  if(!el)return;
  var a=el.getAttribute("data-act");
  if(a==="lb-bg"||a==="sheet-bg"||a==="start-bg"||a==="ch-bg"||a==="nfp-bg"){
    if(e.target!==el)return;
    if(a==="nfp-bg"){nfPrevClose();return}
    if(a==="ch-bg"){closeChooser();return}
    if(a==="lb-bg")closeLb();else if(a==="start-bg")closeStart();else if(!U.busy)closeSheet();
    return;
  }
  switch(a){
    case "reload":location.reload();break;
    case "authmode":S.authMode=S.authMode==="login"?"signup":"login";render();break;
    case "logout":if(S.sb)S.sb.auth.signOut();break;
    case "scope":S.scope=el.getAttribute("data-s");render();break;
    case "follow-toggle":{var fu=el.getAttribute("data-u");if(S.unf.has(fu))S.unf.delete(fu);else S.unf.add(fu);var fb=document.getElementById("fol-box");if(fb){var tmp=document.createElement("div");tmp.innerHTML=followListHTML();fb.parentNode.replaceChild(tmp.firstChild,fb)}render();unfSave();break}
    case "filter":S.filter=el.getAttribute("data-u");render();break;
    case "gal-user":S.favEdit=null;S.favMsg="";S.gal=true;S.galUid=el.getAttribute("data-uid");window.scrollTo(0,0);render();break;
    case "gal-open":S.gal=true;S.galUid=S.uid;window.scrollTo(0,0);render();break;
    case "fav-edit":{var mi=S.drawings.filter(function(d){return d.uid===S.uid});var cur=favList(S.uid,mi.slice().sort(function(a,b){return a.date<b.date?1:-1}));S.favEdit=(S.favs[S.uid]&&S.favs[S.uid].length?cur.list:[]).map(function(d){return d.uuid});S.favMsg="";render();break}
    case "fav-cancel":S.favEdit=null;S.favMsg="";render();break;
    case "fav-pick":{var u=el.getAttribute("data-u"),ix=S.favEdit.indexOf(u);if(ix>=0)S.favEdit.splice(ix,1);else if(S.favEdit.length<3)S.favEdit.push(u);var y=window.scrollY;render();window.scrollTo(0,y);break}
    case "fav-save":favSave();break;
    case "gal-close":S.favEdit=null;S.favMsg="";S.gal=false;S.galUid=null;window.scrollTo(0,0);render();break;
    case "open":S.focusC=el.getAttribute("data-focus")==="c";openLb(el.getAttribute("data-id"));break;
    case "openday":
      var date=el.getAttribute("data-date");
      var f=lbList().filter(function(d){return d.date===date})[0]||S.drawings.filter(function(d){return d.date===date})[0];
      if(f){if(S.filter!=="all"&&f.uid!==S.filter){S.filter="all"}openLb(f.id)}
      break;
    case "add":S.prefDate=el.getAttribute("data-date");openChooser();break;
    case "pick":openChooser();break;
    case "ch-scan":closeChooser(true);$("#scan-input").click();break;
    case "ch-cam":closeChooser(true);$("#cam-input").click();break;
    case "ch-gal":closeChooser(true);$("#scan-gal-input").click();break;
    case "ch-close":closeChooser();break;
    case "sc-cancel":closeScan();break;
    case "sc-go":scanGo();break;
    case "sc-mode":if(SC){SC.mode=el.getAttribute("data-m");renderScan()}break;
    case "sc-retake":closeScan();$("#scan-input").click();break;
    case "sc-use":scanUse();break;
    case "month":
      var m=S.month.m+Number(el.getAttribute("data-d")),y=S.month.y;
      if(m<0){m=11;y--}else if(m>11){m=0;y++}
      S.month={y:y,m:m};render();break;
    case "qreact":S.pick=null;doReact(el.getAttribute("data-e"),el.getAttribute("data-id"));break;
    case "qpick":
      var qid=el.getAttribute("data-id"),prevPick=S.pick;
      S.pick=(prevPick===qid)?null:qid;
      if(prevPick&&prevPick!==qid&&S.byId[prevPick])refreshQr(S.byId[prevPick]);
      if(S.byId[qid])refreshQr(S.byId[qid]);
      break;
    case "cmdel":delComment(el.getAttribute("data-cid"));break;
    case "start-open":openStart();break;
    case "nf-open":if(S.nfLP&&el.classList.contains("rb")){S.nfLP=false;break}nfOpen();break;
    case "nfp-bg":nfPrevClose();break;
    case "nf-close":nfClose();break;
    case "nf-go":var nk=el.getAttribute("data-k");if(nk){var sn=nfLoad()||new Set();nk.split("|").forEach(function(k){sn.add(k)});nfSave(sn)}nfPrevClose();var nid=el.getAttribute("data-id");S.focusC=el.getAttribute("data-c")==="1";nfClose();openLb(nid);break;
    case "start-close":closeStart();break;
    case "start-save":saveStart();break;
    case "pn-toggle":pnToggle();break;
    case "pn-act":S.pn.activity=!S.pn.activity;pnRefresh();break;
    case "pn-add":if(S.pn.reminders.length<2){S.pn.reminders.push(S.pn.reminders.length?1290:1200);pnRefresh()}break;
    case "pn-rm":S.pn.reminders.splice(Number(el.getAttribute("data-i")),1);pnRefresh();break;
    case "pn-test":pnTest();break;
    case "lb-close":closeLb();break;
    case "prev":lbStep(-1);break;
    case "next":lbStep(1);break;
    case "react":doReact(el.getAttribute("data-e"));break;
    case "editnote":startEdit();break;
    case "savenote":saveNote();break;
    case "cancelnote":S.editing=false;renderLb();break;
    case "delete":doDelete();break;
    case "sheet-close":if(!U.busy)closeSheet();break;
    case "rmitem":
      var i=Number(el.getAttribute("data-i"));
      var it=U.items[i];if(it){try{URL.revokeObjectURL(it.url)}catch(x){}U.items.splice(i,1)}
      if(!U.items.length)U.msg="";
      renderSheet();break;
    case "save":saveItems();break;
  }
});

document.addEventListener("change",function(e){
  var t=e.target;
  if(t&&t.classList&&t.classList.contains("pn-time")){var m=s2mm(t.value);if(m!=null)S.pn.reminders[Number(t.getAttribute("data-i"))]=m}
});
$("#file-input").addEventListener("change",function(e){
  var files=e.target.files;
  if(files&&files.length)openSheetWith(files);
  e.target.value="";
});

$("#cam-input").addEventListener("change",function(e){
  var files=e.target.files;
  if(files&&files.length)openSheetWith(files);
  e.target.value="";
});
$("#scan-gal-input").addEventListener("change",function(e){
  var f=e.target.files&&e.target.files[0];
  e.target.value="";
  if(f)startScan(f);
});
$("#scan-input").addEventListener("change",function(e){
  var f=e.target.files&&e.target.files[0];
  e.target.value="";
  if(f)startScan(f);
});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){
    if(document.getElementById("chooser-root")&&document.getElementById("chooser-root").innerHTML){closeChooser();return}
    if(SC&&!SC.busy){closeScan();return}
    if(S.nfPrev){nfPrevClose();return}
    if(S.nfOpen&&!S.lb){nfClose();return}
    if(S.startModal){closeStart();return}
    if(S.sheet&&!U.busy){closeSheet();return}
    if(S.lb){if(S.editing){S.editing=false;renderLb()}else closeLb()}
    return;
  }
  if(S.lb&&!S.editing&&!S.sheet){
    if(e.key==="ArrowLeft")lbStep(1);
    else if(e.key==="ArrowRight")lbStep(-1);
  }
});

document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible"&&S.view==="app"&&!S.sheet&&Date.now()-S.lastLoad>30000)loadAll();
});

/* ---------- boot ---------- */
async function init(){
  render();
  var url=CFG.SUPABASE_URL||"",key=CFG.SUPABASE_ANON_KEY||"";
  if(!url||!key||/YOUR_/.test(url)||/YOUR_/.test(key)){S.view="setup";render();return}
  if(!window.supabase||!window.supabase.createClient){S.view="offline";render();return}
  try{
    S.sb=window.supabase.createClient(url,key);
    S.sb.auth.onAuthStateChange(function(ev,sess){setTimeout(function(){onSession(sess)},0)});
    var r=await S.sb.auth.getSession();
    onSession(r&&r.data?r.data.session:null);
  }catch(e){S.view="offline";render()}
}
if("serviceWorker" in navigator&&location.protocol!=="file:"){
  window.addEventListener("load",function(){navigator.serviceWorker.register("sw.js").catch(function(){})});
}
init();
})();
