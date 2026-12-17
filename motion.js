(function(){
"use strict";
var app=document.getElementById("app");
if(!app||!app.animate)return;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var SPRING="cubic-bezier(.3,.9,.4,1)";
var first=false,prevIds=null,prevTab=null,prevSig="";

function cs(el){var t=getComputedStyle(el).transform;return t&&t!=="none"?t:"none"}
function ids(){return Array.prototype.map.call(app.querySelectorAll(".slot-img[data-id]"),function(b){return b.getAttribute("data-id")})}
function tabNow(){var b=app.querySelector('.seg [aria-pressed="true"]');return b?b.getAttribute("data-t"):null}

function burst(t){
  var r=t.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  var cols=["#f7b928","#f0443c","#2aa1f0","#7cd36b"];
  for(var i=0;i<8;i++){
    var s=document.createElement("span");
    s.style.cssText="position:fixed;z-index:90;width:7px;height:7px;border-radius:50%;pointer-events:none;left:"+(cx-3.5)+"px;top:"+(cy-3.5)+"px;background:"+cols[i%4];
    document.body.appendChild(s);
    var a=i/8*Math.PI*2+.3,d=26+Math.random()*10;
    var an=s.animate([{transform:"translate(0,0) scale(1)",opacity:1},{transform:"translate("+Math.cos(a)*d+"px,"+Math.sin(a)*d+"px) scale(.2)",opacity:0}],{duration:520,easing:"ease-out"});
    an.onfinish=(function(x){return function(){x.remove()}})(s);
  }
}

document.addEventListener("click",function(e){
  var t=e.target&&e.target.closest?e.target.closest("[data-act]"):null;
  if(!t)return;
  var act=t.getAttribute("data-act");
  if(act==="react"||act==="qreact"){
    var emo=t.getAttribute("data-e"),id=t.getAttribute("data-id");
    setTimeout(function(){
      var sel=id?'.qr[data-id="'+id+'"] .qc.me':'.react[aria-pressed="true"][data-e="'+emo+'"]';
      var el=document.querySelector(sel);
      if(!el)return;
      el.animate([{transform:"scale(1)"},{transform:"scale(1.55) rotate(-10deg)",offset:.4},{transform:"scale(1)"}],{duration:460,easing:"cubic-bezier(.34,1.56,.64,1)"});
      burst(el);
    },90);
  }else if(act==="open"){
    var im=t.querySelector("img")||t;
    var r1=im.getBoundingClientRect();
    if(!r1.width)return;
    var t0=Date.now();
    setTimeout(function(){
      var img=document.querySelector("#lb-root .lb-stage img");
      if(!img)return;
      function run(){
        if(Date.now()-t0>1800)return;
        var r2=img.getBoundingClientRect();
        if(!r2.width||!r2.height)return;
        var dx=r1.left+r1.width/2-(r2.left+r2.width/2),dy=r1.top+r1.height/2-(r2.top+r2.height/2),s=Math.min(r1.width/r2.width,1.4);
        img.animate([{transform:"translate("+dx+"px,"+dy+"px) scale("+s+")",opacity:.7},{transform:"none",opacity:1}],{duration:380,easing:SPRING});
      }
      if(img.complete&&img.naturalWidth)run();else img.addEventListener("load",run,{once:true});
    },0);
  }
});

function onRender(){
  var loading=app.querySelector(".note-box");
  if(loading&&/טוען/.test(loading.textContent)&&!loading.querySelector(".sk-grid")){
    var g=document.createElement("div");g.className="sk-grid";
    for(var i=0;i<6;i++){var c=document.createElement("div");c.className="sk-c";g.appendChild(c)}
    loading.appendChild(g);
  }
  var note=app.querySelector(".note"),tiles=app.querySelectorAll(".tile");
  var cur=ids(),tab=tabNow();
  if(!first){
    if(note||tiles.length){
      first=true;
      if(note)note.animate([{transform:"translateY(-70px) rotate(-8deg)",opacity:0},{transform:"translateY(6px) rotate(-.6deg)",opacity:1,offset:.7},{transform:cs(note),opacity:1}],{duration:620,easing:SPRING});
      Array.prototype.slice.call(tiles,0,15).forEach(function(el,i){
        el.animate([{opacity:0,transform:"translateY(16px) scale(.95)"},{opacity:1,transform:"none"}],{duration:380,delay:200+i*70,easing:SPRING,fill:"backwards"});
      });
    }
  }else{
    if(tab&&prevTab&&tab!==prevTab){
      var order={days:0,cal:1,year:2},dir=(order[tab]>order[prevTab])?-1:1;
      var kids=Array.prototype.slice.call(app.children),ci=kids.findIndex(function(k){return k.classList&&k.classList.contains("controls")});
      kids.slice(ci+1).forEach(function(k){k.animate([{opacity:0,transform:"translateX("+dir*28+"px)"},{opacity:1,transform:"none"}],{duration:320,easing:"cubic-bezier(.2,.8,.3,1)"})});
    }else if(tab&&tab===prevTab&&prevIds){
      var fresh=cur.filter(function(x){return prevIds.indexOf(x)<0});
      if(fresh.length&&fresh.length<=2){
        fresh.forEach(function(id){
          var b=app.querySelector('.slot-img[data-id="'+id+'"]'),pol=b&&b.closest(".slot");
          if(!pol)return;
          pol.animate([{transform:"translateY(-70px) scale(1.25) rotate(9deg)",opacity:0},{transform:"translateY(4px) scale(.97) rotate(-2deg)",opacity:1,offset:.65},{transform:cs(pol),opacity:1}],{duration:620,easing:SPRING});
        });
      }
    }
  }
  prevIds=cur;prevTab=tab;
}
new MutationObserver(onRender).observe(app,{childList:true});
onRender();
})();
