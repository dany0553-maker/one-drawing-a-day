(function(){
"use strict";
var app=document.getElementById("app");
if(!app||!app.animate)return;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var SPRING="cubic-bezier(.3,.9,.4,1)";

var AC=null,muted=false;
try{muted=localStorage.getItem("mute-sfx")==="1"}catch(e){}
function ac(){try{if(!AC){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C()}if(AC.state==="suspended")AC.resume();return AC}catch(e){return null}}
["touchstart","pointerdown","click","keydown"].forEach(function(ev){document.addEventListener(ev,function(){ac()},{passive:true})});
function snd(fn){if(muted)return;var a=ac();if(!a||a.state!=="running")return;try{fn(a,a.currentTime)}catch(e){}}
function nz(a,t,d,f,q,v){var b=a.createBuffer(1,Math.ceil(a.sampleRate*d),a.sampleRate),x=b.getChannelData(0);for(var i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,2);var s=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();fl.type="bandpass";fl.frequency.value=f;fl.Q.value=q;g.gain.value=v;s.buffer=b;s.connect(fl);fl.connect(g);g.connect(a.destination);s.start(t)}
function tn(a,t,f,f2,d,v,type){var o=a.createOscillator(),g=a.createGain();o.type=type||"sine";o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.02)}
var SFX={
 key:function(sp){snd(function(a,t){nz(a,t,.035,2200+Math.random()*900,1.2,sp?.5:.35);tn(a,t,sp?95:130,60,.05,.12)})},
 ding:function(){snd(function(a,t){tn(a,t,2093,2093,.5,.06);tn(a,t,3136,3136,.35,.025)})},
 note:function(){snd(function(a,t){tn(a,t,150,55,.16,.2);nz(a,t,.12,900,.7,.25)})},
 btn:function(){snd(function(a,t){tn(a,t,420,760,.1,.09)})},
 pic:function(){snd(function(a,t){tn(a,t,200,70,.1,.14);nz(a,t,.06,1500,.9,.18)})},
 tick:function(){snd(function(a,t){nz(a,t,.02,3000,1,.15)})},
 pop:function(){snd(function(a,t){tn(a,t,520,980,.09,.12);tn(a,t+.07,1100,1500,.08,.05)})},
 land:function(){snd(function(a,t){tn(a,t,170,60,.13,.18);nz(a,t,.07,1200,.8,.15)})}
};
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
  if(act!=="react"&&act!=="qreact")SFX.tick();
  if(act==="react"||act==="qreact"){SFX.pop();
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
      var img=document.querySelector("#lb-root .lb-sl:nth-child(2) img");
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


function typeNote(note){
  var p=note.querySelector(".p"),btn=note.querySelector(".nbtn"),th=note.querySelector(".thumb");
  if(!p)return;
  var txt=p.textContent,h=p.offsetHeight;
  p.style.minHeight=h+"px";p.textContent="";
  if(btn)btn.style.opacity="0";if(th)th.style.opacity="0";
  var i=0,go=function(){
    if(!p.isConnected)return;
    i++;p.textContent=txt.slice(0,i);
    var c=txt.charAt(i-1);if(c!==" ")SFX.key(false);else SFX.key(true);
    if(i<txt.length){setTimeout(go,38+Math.random()*30)}
    else{SFX.ding();setTimeout(finish,180)}
  };
  var finish=function(){
    p.style.minHeight="";
    if(btn){btn.style.opacity="";SFX.btn();btn.animate([{transform:"translateY(14px) scale(.8)",opacity:0},{transform:"translateY(-3px) scale(1.04)",opacity:1,offset:.7},{transform:"none",opacity:1}],{duration:420,easing:"ease-out"})}
    if(th)setTimeout(function(){th.style.opacity="";SFX.pic();th.animate([{transform:"translateY(-40px) rotate(12deg) scale(1.2)",opacity:0},{transform:"translateY(3px) rotate(-3deg) scale(.97)",opacity:1,offset:.65},{transform:"none",opacity:1}],{duration:560,easing:"ease-out",fill:"backwards"})},220);
  };
  setTimeout(go,640);
}

function muteBtn(){
  var h=app.querySelector(".hbtns");
  if(!h||h.querySelector(".mutebtn"))return;
  var b=document.createElement("button");b.type="button";b.className="rb mutebtn";
  var paint=function(){b.textContent=muted?"🔇":"🔊";b.setAttribute("aria-label",muted?"הפעלת צלילים":"השתקת צלילים")};
  paint();
  b.addEventListener("click",function(e){e.stopPropagation();muted=!muted;try{localStorage.setItem("mute-sfx",muted?"1":"0")}catch(x){}paint();if(!muted)SFX.pop()});
  h.insertBefore(b,h.firstChild);
}

var prevThumb,celebrating=false;
function confetti(cx,cy,box){
  var cols=["#f7b928","#e5484d","#2aa1f0","#7cd36b","#ed93b1","#a78bfa","#ff8a3d"];
  function piece(delay,power){
    var el=document.createElement("span"),k=Math.random(),w=5+Math.random()*7,h=k<.4?w:k<.75?w*2.4:w;
    el.style.cssText="position:absolute;left:"+cx+"px;top:"+cy+"px;width:"+w+"px;height:"+h+"px;border-radius:"+(k<.4?"50%":"1px")+";background:"+cols[Math.floor(Math.random()*cols.length)];
    box.appendChild(el);
    var a=-Math.PI/2+(Math.random()-.5)*Math.PI*1.7,d=(110+Math.random()*190)*power,rx=(Math.random()-.5)*900,dur=1300+Math.random()*900,x=Math.cos(a)*d,y=Math.sin(a)*d;
    el.animate([{transform:"translate(0,0) rotate(0)",opacity:1},{transform:"translate("+x*.8+"px,"+y+"px) rotate("+rx*.5+"deg)",opacity:1,offset:.45},{transform:"translate("+x+"px,"+(y+260+Math.random()*120)+"px) rotate("+rx+"deg)",opacity:0}],{duration:dur,delay:delay,easing:"cubic-bezier(.2,.7,.4,1)",fill:"backwards"}).onfinish=function(){el.remove()};
  }
  var i;for(i=0;i<70;i++)piece(0,1);for(i=0;i<40;i++)piece(160+Math.random()*120,.8);
  var ring=document.createElement("span");ring.style.cssText="position:absolute;left:"+(cx-10)+"px;top:"+(cy-10)+"px;width:20px;height:20px;border-radius:50%;border:3px solid #ffe66d";box.appendChild(ring);
  ring.animate([{transform:"scale(1)",opacity:.9},{transform:"scale(14)",opacity:0}],{duration:700,easing:"ease-out"}).onfinish=function(){ring.remove()};
}
function celebrate(th){
  var img=th.querySelector("img");if(!img||celebrating)return;
  celebrating=true;
  window.scrollTo(0,0);
  th.style.visibility="hidden";
  var vw=window.innerWidth,vh=window.innerHeight;
  var bw=Math.min(vw-60,(vh*.68)*.8),bh=bw*1.25,bx=(vw-bw)/2,by=Math.max(24,(vh-bh)/2-20);
  var box=document.createElement("div");box.style.cssText="position:fixed;inset:0;z-index:95;pointer-events:none;overflow:hidden";
  var pc=document.createElement("div");pc.style.cssText="position:absolute;background:#fff;border-radius:6px;padding:8px;box-sizing:border-box;box-shadow:0 18px 40px rgba(0,0,0,.35);left:"+(vw/2-20)+"px;top:"+(vh/2-25)+"px;width:40px;height:50px";
  var im=document.createElement("img");im.src=img.currentSrc||img.src;im.style.cssText="width:100%;height:100%;object-fit:cover;border-radius:3px;display:block";
  pc.appendChild(im);box.appendChild(pc);document.body.appendChild(box);
  var done=function(){box.remove();th.style.visibility="";celebrating=false};
  var big={left:bx+"px",top:by+"px",width:bw+"px",height:bh+"px"};
  var a=pc.animate([{left:pc.style.left,top:pc.style.top,width:"40px",height:"50px",transform:"rotate(-8deg) scale(.6)"},{left:big.left,top:big.top,width:big.width,height:big.height,transform:"rotate(0) scale(1.04)",offset:.7},{left:big.left,top:big.top,width:big.width,height:big.height,transform:"rotate(0) scale(1)"}],{duration:650,easing:"cubic-bezier(.3,1.1,.4,1)",fill:"forwards"});
  SFX.pop();
  a.onfinish=function(){
    confetti(vw/2,by+bh/2,box);
    setTimeout(function(){
      var t2=app.querySelector(".note .thumb");if(t2&&t2!==th){th=t2;th.style.visibility="hidden"}
      var r=th.getBoundingClientRect();
      var d=pc.animate([{left:big.left,top:big.top,width:big.width,height:big.height,transform:"rotate(0)"},{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",transform:"rotate(3deg)"}],{duration:620,easing:"cubic-bezier(.5,0,.2,1)",fill:"forwards"});
      d.onfinish=function(){SFX.pic();done();th.animate([{transform:"rotate(3deg) scale(1.1)"},{transform:"rotate(3deg) scale(1)"}],{duration:260,easing:"ease-out"})};
    },1500);
  };
  setTimeout(function(){if(celebrating)done()},6000);
}
function onRender(){
  muteBtn();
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
      if(note){
        note.animate([{transform:"translateY(-70px) rotate(-8deg)",opacity:0},{transform:"translateY(6px) rotate(-.6deg)",opacity:1,offset:.7},{transform:cs(note),opacity:1}],{duration:620,easing:SPRING});
        setTimeout(SFX.note,380);
        typeNote(note);
      }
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
        SFX.land();
        fresh.forEach(function(id){
          var b=app.querySelector('.slot-img[data-id="'+id+'"]'),pol=b&&b.closest(".slot");
          if(!pol)return;
          pol.animate([{transform:"translateY(-70px) scale(1.25) rotate(9deg)",opacity:0},{transform:"translateY(4px) scale(.97) rotate(-2deg)",opacity:1,offset:.65},{transform:cs(pol),opacity:1}],{duration:620,easing:SPRING});
        });
      }
    }
  }
  var thN=app.querySelector(".note .thumb"),tid=thN?thN.getAttribute("data-id"):null;
  if(prevThumb!==undefined&&tid&&tid!==prevThumb)celebrate(thN);
  if(first&&(note||tiles.length))prevThumb=tid;
  prevIds=cur;prevTab=tab;
}
new MutationObserver(onRender).observe(app,{childList:true});
onRender();
})();
