(function(){
"use strict";
if(!window.history||!history.pushState)return;
function q(s){return document.querySelector(s)}
function openClosers(){
  var l=[],e;
  if((e=q("#scan-root .scanv"))&&(e=q('#scan-root [data-act="sc-cancel"]')))l.push(e);
  if(q("#chooser-root .sheet")&&(e=q('#chooser-root [data-act="ch-close"]')))l.push(e);
  if(q("#sheet-root .sheet")&&(e=q('#sheet-root [data-act="sheet-close"]')))l.push(e);
  if(q("#lb-root .lb")&&(e=q("#lb-root .lb-close")))l.push(e);
  if((e=q(".nfp-bg")))l.push(e);
  if(q(".nfv")&&(e=q('.nfv [data-act="nf-close"]')))l.push(e);
  if(q("#start-root .sheet")&&(e=q('#start-root [data-act="start-close"]')))l.push(e);
  if((e=q('#app [data-act="gal-close"]')))l.push(e);
  return l;
}
var pushed=0,skip=0,raf=0;
function sync(){
  raf=0;
  var n=openClosers().length;
  while(n>pushed){try{history.pushState({ov:pushed+1},"")}catch(e){return}pushed++}
  if(n<pushed){var k=pushed-n;pushed=n;skip++;history.go(-k)}
}
new MutationObserver(function(){if(!raf)raf=requestAnimationFrame(sync)}).observe(document.body,{childList:true,subtree:true});
window.addEventListener("popstate",function(){
  if(skip>0){skip--;return}
  if(pushed>0){
    pushed--;
    var c=openClosers();
    if(c.length)c[0].click();
    if(openClosers().length>pushed){try{history.pushState({ov:1},"");pushed++}catch(e){}}
  }
});
})();
