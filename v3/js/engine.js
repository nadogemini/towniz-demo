// Core engine: canvas fit, loader, sprites, tweens, particles, input, transitions, juicy buttons.
const W=2048, H=1153;
const G={ juice:true, t:0, scene:null, imgs:{}, masks:{}, busy:false, shake:0, night:false, snow:true, last:null, duckSkin:'day' };
const canvas=document.getElementById('game'); const ctx=canvas.getContext('2d');
let VIEW={s:1,ox:0,oy:0,dpr:1};
function resize(){ const dpr=Math.min(window.devicePixelRatio||1,2); const cw=window.innerWidth, ch=window.innerHeight;
  canvas.width=Math.round(cw*dpr); canvas.height=Math.round(ch*dpr); canvas.style.width=cw+'px'; canvas.style.height=ch+'px';
  const s=Math.min(cw/W,ch/H); VIEW={s,ox:(cw-W*s)/2,oy:(ch-H*s)/2,dpr}; }
window.addEventListener('resize',resize); resize();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, rnd=(a,b)=>a+Math.random()*(b-a);
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ---------------- easing + tweens
const EASE={ linear:t=>t, quadOut:t=>1-(1-t)*(1-t), quadIn:t=>t*t, cubicOut:t=>1-Math.pow(1-t,3), cubicIn:t=>t*t*t,
  sineInOut:t=>-(Math.cos(Math.PI*t)-1)/2, backOut:t=>{const c=1.9,c3=c+1; return 1+c3*Math.pow(t-1,3)+c*Math.pow(t-1,2);},
  backIn:t=>{const c=1.7; return (c+1)*t*t*t-c*t*t;}, elasticOut:t=>t===0?0:t===1?1:Math.pow(2,-10*t)*Math.sin((t*10-0.75)*(2*Math.PI)/3)+1,
  elasticSoft:t=>t===0?0:t===1?1:Math.pow(2,-9*t)*Math.sin((t*7-0.75)*(2*Math.PI)/3.2)+1,
  bounceOut:t=>{const n=7.5625,d=2.75; if(t<1/d) return n*t*t; if(t<2/d) return n*(t-=1.5/d)*t+0.75; if(t<2.5/d) return n*(t-=2.25/d)*t+0.9375; return n*(t-=2.625/d)*t+0.984375;} };
let TW=[];
function tween(o,props,dur,ease='quadOut',delay=0){ return new Promise(res=>{ TW.push({o,props,dur:Math.max(dur,0.0001),ease:typeof ease==='function'?ease:EASE[ease],t:-delay,from:null,res}); }); }
function kill(o){ TW=TW.filter(t=>{ if(t.o===o){ t.res(); return false; } return true; }); }
function updateTweens(dt){ const done=[]; for(const t of TW){ t.t+=dt; if(t.t<0) continue; if(!t.from){ t.from={}; for(const k in t.props) t.from[k]=t.o[k]; }
    const k=Math.min(1,t.t/t.dur), e=t.ease(k); for(const p in t.props) t.o[p]=t.from[p]+(t.props[p]-t.from[p])*e; if(k>=1) done.push(t); }
  if(done.length){ TW=TW.filter(t=>!done.includes(t)); done.forEach(t=>t.res()); } }

// ---------------- loader
function loadImages(list,onProgress){ let n=0; return Promise.all(list.map(([k,src])=>new Promise(res=>{ const im=new Image(); im.onload=()=>{ G.imgs[k]=im; onProgress(++n/list.length); res(); }; im.onerror=()=>{ console.warn('fail',src); onProgress(++n/list.length); res(); }; im.src=src; }))); }
function decodeMasks(){ for(const k in MASKS){ const [mw,mh,b64]=MASKS[k]; const bin=atob(b64); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); G.masks[k]={mw,mh,u}; } }

// ---------------- sprite
class Sprite{
  constructor(key,o={}){ const a=ASSETS[key]; if(!a) console.warn('missing asset',key); this.key=key; this.img=G.imgs[key]; this.x=a.x; this.y=a.y; this.w=a.w; this.h=a.h;
    this.px=o.px!==undefined?o.px:a.x+a.w/2; this.py=o.py!==undefined?o.py:a.y+a.h/2; this.sx=1; this.sy=1; this.rot=0; this.alpha=1; this.ox=0; this.oy=0; this.cox=0; this.coy=0; this.visible=true; this.mask=G.masks[key]; Object.assign(this,o.props||{}); }
  draw(c){ if(!this.visible||this.alpha<=0.001||!this.img) return; c.save(); if(this.alpha<1) c.globalAlpha*=this.alpha; c.translate(this.px+this.ox+this.cox,this.py+this.oy+this.coy); if(this.rot) c.rotate(this.rot); if(this.sx!==1||this.sy!==1) c.scale(this.sx,this.sy); c.drawImage(this.img,this.x-this.px,this.y-this.py,this.w,this.h); c.restore(); }
  hit(x,y,pad=1){ if(!this.visible||this.alpha<0.1) return false; const lx=x-this.ox-this.cox-this.x, ly=y-this.oy-this.coy-this.y; if(lx<-8||ly<-8||lx>=this.w+8||ly>=this.h+8) return false; const m=this.mask; if(!m) return true;
    const cx=Math.floor(lx/4), cy=Math.floor(ly/4); for(let dy=-pad;dy<=pad;dy++) for(let dx=-pad;dx<=pad;dx++){ const X=cx+dx,Y=cy+dy; if(X<0||Y<0||X>=m.mw||Y>=m.mh) continue; const i=Y*m.mw+X; if((m.u[i>>3]>>(7-(i&7)))&1) return true; } return false; }
  get cx(){ return this.x+this.w/2+this.ox+this.cox; } get cy(){ return this.y+this.h/2+this.oy+this.coy; }
}

// ---------------- particles
const PCACHE={};
function pcanvas(name,size,draw){ if(PCACHE[name]) return PCACHE[name]; const c=document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d'); draw(x,size); PCACHE[name]=c; return c; }
function starPath(x,s,cx,cy,r,ri,n=5){ x.beginPath(); for(let i=0;i<n*2;i++){ const a=i*Math.PI/n-Math.PI/2, rr=i%2?ri:r; x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr); } x.closePath(); }
function initParticles(){
  pcanvas('star',64,(x,s)=>{ x.fillStyle='#fff6a8'; x.strokeStyle='#ffb300'; x.lineWidth=4; starPath(x,s,32,33,28,12); x.fill(); x.stroke(); });
  pcanvas('spark',64,(x,s)=>{ const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.25,'rgba(255,250,210,0.9)'); g.addColorStop(1,'rgba(255,240,180,0)'); x.fillStyle=g; x.fillRect(0,0,64,64);
    x.fillStyle='#fff'; x.beginPath(); x.moveTo(32,2); x.lineTo(36,28); x.lineTo(62,32); x.lineTo(36,36); x.lineTo(32,62); x.lineTo(28,36); x.lineTo(2,32); x.lineTo(28,28); x.closePath(); x.fill(); });
  pcanvas('dust',64,(x,s)=>{ const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,0.95)'); g.addColorStop(0.6,'rgba(240,245,255,0.6)'); g.addColorStop(1,'rgba(230,235,250,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); });
  pcanvas('snow',32,(x,s)=>{ const g=x.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.5,'rgba(255,255,255,0.8)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,32,32); });
  pcanvas('heart',64,(x,s)=>{ x.fillStyle='#ff5f9e'; x.strokeStyle='#fff'; x.lineWidth=4; x.beginPath(); x.moveTo(32,54); x.bezierCurveTo(4,34,8,8,32,20); x.bezierCurveTo(56,8,60,34,32,54); x.fill(); x.stroke(); });
  pcanvas('note',64,(x,s)=>{ x.fillStyle='#6b4cff'; x.font='bold 52px sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.strokeStyle='#fff'; x.lineWidth=6; x.strokeText('♪',32,34); x.fillText('♪',32,34); });
  pcanvas('coin',64,(x,s)=>{ x.fillStyle='#ffd23f'; x.strokeStyle='#c98a00'; x.lineWidth=5; x.beginPath(); x.arc(32,32,26,0,7); x.fill(); x.stroke(); x.fillStyle='#fff3b0'; x.beginPath(); x.arc(24,24,7,0,7); x.fill(); });
}
const CONF=['#ff4f8b','#ffd23f','#3ed2ff','#7c5cff','#4fe07a','#ff8a3d'];
class Particles{
  constructor(){ this.list=[]; }
  add(p){ this.list.push(Object.assign({t:0,life:1,vx:0,vy:0,g:0,drag:0,rot:0,vr:0,s:1,s1:null,a:1,fade:true,img:'star'},p)); }
  burst(x,y,n=8,o={}){ for(let i=0;i<n;i++){ const a=(o.angle!==undefined?o.angle:0)+(o.spread!==undefined?(Math.random()-0.5)*o.spread:Math.random()*Math.PI*2); const sp=rnd(o.sp0||260,o.sp1||620);
      this.add({img:o.img||'star',x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-(o.up||0),g:o.g!==undefined?o.g:900,drag:o.drag!==undefined?o.drag:2.2,life:rnd(o.l0||0.45,o.l1||0.8),rot:rnd(0,6),vr:rnd(-8,8),s:rnd(o.s0||0.35,o.s1||0.7),s1:o.shrink?0:null}); } }
  ring(x,y,r0=20,r1=110,col='rgba(255,255,255,0.9)',life=0.35,w=10){ this.add({type:'ring',x,y,r0,r1,col,life,w}); }
  dust(x,y,n=6,spread=80){ for(let i=0;i<n;i++){ const dir=i%2?1:-1; this.add({img:'dust',x:x+rnd(-spread*0.3,spread*0.3),y:y+rnd(-6,6),vx:dir*rnd(80,260),vy:rnd(-90,-20),g:-40,drag:3,life:rnd(0.45,0.7),s:rnd(0.6,1.1),s1:rnd(1.4,2.0),rot:0,vr:0}); } }
  confetti(x,y,n=40){ for(let i=0;i<n;i++){ const a=-Math.PI/2+rnd(-1.1,1.1), sp=rnd(500,1100); this.add({type:'conf',col:CONF[i%CONF.length],x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,g:1400,drag:1.6,life:rnd(1.2,2.0),rot:rnd(0,6),vr:rnd(-12,12),w:rnd(12,22),h:rnd(7,12),flip:rnd(6,14)}); } }
  update(dt){ for(const p of this.list){ p.t+=dt; p.vx-=p.vx*p.drag*dt; p.vy-=p.vy*p.drag*dt; p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.rot+=p.vr*dt; } this.list=this.list.filter(p=>p.t<p.life); }
  draw(c){ for(const p of this.list){ const k=p.t/p.life; const a=p.fade?(k<0.7?1:1-(k-0.7)/0.3):1;
      if(p.type==='ring'){ const r=lerp(p.r0,p.r1,EASE.cubicOut(k)); c.save(); c.globalAlpha=(1-k)*0.9; c.strokeStyle=p.col; c.lineWidth=p.w*(1-k)+1; c.beginPath(); c.arc(p.x,p.y,r,0,7); c.stroke(); c.restore(); continue; }
      if(p.type==='conf'){ c.save(); c.globalAlpha=a; c.translate(p.x,p.y); c.rotate(p.rot); c.scale(1,Math.cos(p.t*p.flip)); c.fillStyle=p.col; c.fillRect(-p.w/2,-p.h/2,p.w,p.h); c.restore(); continue; }
      const im=PCACHE[p.img]; const s=p.s1!==null?lerp(p.s,p.s1,k):p.s; c.save(); c.globalAlpha=a*(p.a||1); c.translate(p.x,p.y); c.rotate(p.rot); c.drawImage(im,-im.width*s/2,-im.height*s/2,im.width*s,im.height*s); c.restore(); } }
}
const FX=new Particles();
// ambient snowfall (screen space)
const SNOW=[]; for(let i=0;i<70;i++) SNOW.push({x:rnd(0,W),y:rnd(0,H),s:rnd(0.35,1),v:rnd(40,110),ph:rnd(0,6)});
function drawSnow(c,dt,alpha=1){ for(const f of SNOW){ f.y+=f.v*dt; f.x+=Math.sin(G.t*0.8+f.ph)*20*dt; if(f.y>H+20){ f.y=-20; f.x=rnd(0,W);} c.globalAlpha=alpha*0.85; const im=PCACHE.snow; const s=f.s*(0.8+f.s); c.drawImage(im,f.x-16*s,f.y-16*s,32*s,32*s);} c.globalAlpha=1; }

// ---------------- juicy buttons
// kind: 'ui' | 'primary' | 'card' | 'soft'
const SFXK={ ui:['pop',1], primary:['confirm'], card:['card'], soft:['bloop',1.2], tile:['tile'], more:['bloop',1.5], back:['back'], tab:['tab'] };
function amp(spr){ return clamp(1-(Math.max(spr.w,spr.h)-180)/900,0.35,1); }
function press(spr){ if(G.juice){ kill(spr); const b=spr.bs||1, a=amp(spr); tween(spr,{sx:(1-0.12*a)*b,sy:(1-0.24*a)*b},0.09,'quadOut'); Sound.play('press'); spr._pressed=true; } else { spr.sx=spr.sy=0.96*(spr.bs||1); } }
function unpress(spr){ if(G.juice){ kill(spr); tween(spr,{sx:spr.bs||1,sy:spr.bs||1},0.3,'backOut'); } else spr.sx=spr.sy=spr.bs||1; }
async function release(spr,opts={}){ const bs=spr.bs||1;
  if(!G.juice){ spr.sx=spr.sy=bs; Sound.play('click'); return; }
  kill(spr); const k=opts.kind||'ui'; const snd=opts.sfx||SFXK[k]||SFXK.ui; Sound.play(snd[0],snd[1]);
  if(opts.extraSfx) Sound.play(...opts.extraSfx);
  const a=amp(spr); await tween(spr,{sx:(1+0.3*a)*bs,sy:(1+0.36*a)*bs},0.11,'quadOut'); await tween(spr,{sx:(1-0.07*a)*bs,sy:(1-0.1*a)*bs},0.09,'quadIn'); await tween(spr,{sx:bs,sy:bs},0.6,'elasticSoft'); }

// ---------------- attention pulse (idle nudges)
G.lastInput=0;
function busyTw(o){ return TW.some(t=>t.o===o); }
async function pulse(o,a=1,beats=[0.12,-0.05,0.08,-0.03,0],dur=0.075){ if(busyTw(o)) return; const b=o.bs||1;
  for(const k of beats){ const v=(1+k*a)*b; await tween(o,o.s!==undefined&&o.sx===undefined?{s:v}:{sx:v,sy:v},dur,'sineInOut'); } }
// ---------------- scene base
class Scene{
  constructor(){ this.sprites=[]; this.buttons=[]; this.fx=FX; this.bg='#66c6ff'; this.enabled=true; this.cam={x:0,y:0}; }
  add(s){ this.sprites.push(s); return s; }
  button(spr,onTap,opts={}){ spr.btn={onTap,opts}; this.buttons.push(spr); if(!this.sprites.includes(spr)) this.add(spr); return spr; }
  enter(){} exit(){} afterIn(){}
  idleButtons(){ return []; }
  idleTick(dt){ return; if(!G.juice||TR.active) return; this._idle=(this._idle||0)+dt; const quiet=G.t-G.lastInput;
    if(quiet>2.5 && this._idle>3.6){ this._idle=0; const list=this.idleButtons().filter(b=>b&&b.visible!==false&&b.alpha>0.5&&!(b.btn&&b.btn.disabled)); list.forEach((b,i)=>setTimeout(()=>pulse(b,amp(b)*0.9),i*110)); } }
  update(dt){} draw(c){ for(const s of this.sprites) s.draw(c); }
  // pointer handling with juicy buttons by default
  hitButton(x,y){ for(let i=this.buttons.length-1;i>=0;i--){ const b=this.buttons[i]; if(b.btn&&!b.btn.disabled&&b.visible&&b.hit(...this.toLocal(b,x,y))) return b; } return null; }
  toLocal(b,x,y){ return [x,y]; }
  down(x,y){ const b=this.hitButton(x,y); this.pressed=b; this.downAt=[x,y]; this.moved=false; if(b){ const o=b.btn.opts||{}; if(o.pressFn) o.pressFn(b); else press(b); } return !!b; }
  move(x,y){ if(this.downAt && Math.hypot(x-this.downAt[0],y-this.downAt[1])>18) this.moved=true; }
  up(x,y){ const b=this.pressed; this.pressed=null; if(!b) return false; const inside=b.hit(...this.toLocal(b,x,y),3);
    if(inside&&!this.moved){ const o=b.btn.opts||{}; if(o.custom) o.custom(b); else release(b,o); const d=G.juice?(o.delay!==undefined?o.delay:140):0; setTimeout(()=>b.btn.onTap&&b.btn.onTap(b),d); } else unpress(b); return true; }
}

// ---------------- transitions (duck)
const TR={ active:false, player:null, phase:null };
function makeDuck(){ const D=SPINE_DATA.duck; const data=new Spine.SkeletonData(D.json,D.atlas,G.imgs.__duck); const p=new Spine.SpinePlayer(data,G.duckSkin); const sk=p.sk; sk.x=W/2; sk.y=H/2+10; sk.scale=Math.max(W/1024,H/562)*1.01; return p; }
function animDone(p){ return new Promise(r=>{ p.onComplete=()=>{ p.onComplete=null; r(); }; }); }
async function goTo(make,opts={}){
  if(G.busy) return; G.busy=true; TR.active=true; const juice=G.juice;
  const p=makeDuck(); p.sk.setSkin(G.night?'night':'day'); TR.player=p; p.speed=juice?1.35:1.0;
  if(juice){ Sound.play('duckIn'); Sound.underwater(true); Sound.amb(null); }
  else { Sound.music(null); Sound.amb(null); }
  p.play('go_in',false); await animDone(p);
  // swap scene while covered
  if(G.scene) G.scene.exit(); FX.list=[]; const next=make(); G.scene=next; next.enter();
  p.play('hold',true); await wait(juice?220:1300);
  p.play('go_out',false); if(juice){ Sound.play('duckOut'); Sound.underwater(false); }
  setTimeout(()=>next.afterIn&&next.afterIn(), juice?350:900);
  await animDone(p); TR.active=false; TR.player=null; G.busy=false; }

// ---------------- main loop + input
let lastTS=0;
function frame(ts){ const dt=Math.min(0.05,(ts-lastTS)/1000||0.016); lastTS=ts; G.t+=dt;
  updateTweens(dt); if(G.scene){ G.scene.update(dt); G.scene.idleTick(dt); } FX.update(dt); if(TR.player) TR.player.update(dt);
  const {s,ox,oy,dpr}=VIEW; ctx.setTransform(dpr,0,0,dpr,0,0); ctx.fillStyle=G.scene?G.scene.bg:'#62c9fd'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save(); ctx.translate(ox,oy); ctx.scale(s,s); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
  if(G.shake>0.1){ ctx.translate(rnd(-G.shake,G.shake),rnd(-G.shake,G.shake)); G.shake*=Math.pow(0.0008,dt); } else G.shake=0;
  if(G.sceneZoom){ const z=G.sceneZoom.z; ctx.save(); ctx.translate(W/2,H/2); ctx.scale(z,z); ctx.translate(-W/2,-H/2); if(G.scene) G.scene.draw(ctx,dt); ctx.restore(); }
  else if(G.scene) G.scene.draw(ctx,dt);
  FX.draw(ctx);
  if(TR.player) TR.player.draw(ctx);
  if(G.overlayDraw) G.overlayDraw(ctx,dt);
  ctx.restore();
  if(G.pendingTap&&!TR.active&&!G.busy&&G.scene){ const p=G.pendingTap; G.pendingTap=null; if(p.scene===G.scene){ if(ptrDown) G.scene.down(p.x,p.y); else if(G.t-p.t<.45){ G.scene.down(p.x,p.y); setTimeout(()=>G.scene&&G.scene.up(p.x,p.y),60); } } }
  requestAnimationFrame(frame); }
function toDoc(e){ const r=canvas.getBoundingClientRect(); const {s,ox,oy}=VIEW; return [((e.clientX-r.left)-ox)/s,((e.clientY-r.top)-oy)/s]; }
let ptrDown=false, ptrId=null;   // one finger plays; a second finger or a palm is ignored
canvas.addEventListener('pointerdown',e=>{ Sound.resume(); if(ptrDown&&ptrId!==e.pointerId&&!(e.pointerType==='mouse')) return; ptrId=e.pointerId; try{ canvas.setPointerCapture(e.pointerId); }catch(_){} const [x,y]=toDoc(e); ptrDown=true; G.lastInput=G.t; if(G.scene) G.scene._idle=0;
  if(G.onAnyTap){ const f=G.onAnyTap; G.onAnyTap=null; f(); return; }
  if(TR.active||G.busy&&!G.allowInputBusy){ if(TR.tap&&TR.tap(x,y)) return; { const q=G.lastDown; if(!(q&&Math.hypot(q.x-x,q.y-y)<70&&G.t-q.t<1.2)) G.pendingTap={x,y,t:G.t,scene:G.scene}; } return; } G.lastDown={x,y,t:G.t}; G.scene&&G.scene.down(x,y); });
canvas.addEventListener('pointermove',e=>{ if(!ptrDown||e.pointerId!==ptrId) return; G.lastInput=G.t; const [x,y]=toDoc(e); if(TR.active) return; G.scene&&G.scene.move(x,y); });
const endPtr=e=>{ if(!ptrDown||e.pointerId!==ptrId) return; ptrDown=false; const [x,y]=toDoc(e); if(TR.active) return; G.scene&&G.scene.up(x,y); };
canvas.addEventListener('pointerup',endPtr); canvas.addEventListener('pointercancel',endPtr);
// leaving the tab or locking the screen silences everything, coming back resumes
document.addEventListener('visibilitychange',()=>{ const c=Sound.ctx; if(!c) return; if(document.hidden) c.suspend(); else c.resume(); });
window.addEventListener('wheel',e=>{ G.lastInput=G.t; if(G.scene) G.scene._idle=0; if(G.scene&&G.scene.wheel) G.scene.wheel(e.deltaY,e.deltaX); },{passive:true});

// ---------------- juice toggle (A/B compare)
const JT={x:W/2-150,y:6,w:300,h:52,sx:1};
function drawJuiceToggle(c){ c.save(); c.translate(JT.x+JT.w/2,JT.y+JT.h/2); c.scale(JT.sx,JT.sx); c.globalAlpha=0.92;
  const on=G.juice; c.fillStyle=on?'rgba(255,79,139,0.95)':'rgba(60,70,90,0.85)'; c.strokeStyle='#fff'; c.lineWidth=4; roundRect(c,-JT.w/2,-JT.h/2,JT.w,JT.h,26); c.fill(); c.stroke();
  c.fillStyle='#fff'; c.font='bold 26px "Trebuchet MS",Arial,sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(on?'✨ JUICE: ON':'JUICE: OFF (gốc)',0,2); c.restore(); }
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function hitJuiceToggle(x,y){ return x>JT.x&&x<JT.x+JT.w&&y>JT.y&&y<JT.y+JT.h+6; }
async function toggleJuice(){ G.juice=!G.juice; Sound.setJuice(G.juice); if(G.juice){ Sound.play('sparkle'); Sound.play('pop',1.4); } else Sound.play('click');
  if(G.scene&&G.scene.onJuice) G.scene.onJuice(G.juice);
  kill(JT); JT.sx=0.85; await tween(JT,{sx:1},0.45,'elasticSoft'); }
