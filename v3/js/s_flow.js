// Towniz demo v3 – FLOW & PHONE: title, duck transition, phone, and the small shared helpers every scene uses.
//
// SHARED HELPERS (globals)
//   bubble(scene,x,y,text,{t:1.6})             small speech bubble, tail tip at (x,y). Pops in, leaves by itself, never blocks a tap. One per scene: a new one replaces the old one.
//   toast(scene,text,{action:'Undo',onAction,t:4})  bottom toast; returns a node with .close(). A new toast replaces the old one. Only the toast itself takes taps.
//   backBtn(scene,onTap,{x,y})                 blue arrow, top left (104,104), added to scene.ui, plays ui.back. Returns the Btn.
//   doorBtn(scene,onTap,{x,y})                 blue door (leave a place), same spot; no release sound: the caller plays door.leave and opens the next scene.
//   openPhone(scene,{house:bool,view:'home'|'settings',onReset})  slide-in phone for any Scene3; closePhone(scene). scene.phoneOpen tells if it is up.
//                                              house:true adds "Reset house"; after the confirm popup it calls onReset(), or scene.resetHouse() if there is one, and emits S3 'resetHouse'.
//   SpineIcon(name,{w,k})                      Node playing a skeleton from V3.data (raw spine json + atlas.json format): .play(anim,loop) .to(switchAnim,idleAnim)
//   duckGo(make,{load,feel})                   duck transition (called by core go3): await load, swap under water, reveal.
(function(){
const layerFor=(sc,name)=>{ let l=sc['_l_'+name]; if(!l){ l=sc['_l_'+name]=new Node({}); const r=sc.root; r.add(l); r.kids.splice(r.kids.indexOf(l),1); const i=r.kids.indexOf(sc.pops); r.kids.splice(i<0?r.kids.length:i,0,l); } return l; };
// ---------------------------------------------------------------- bubble
class BubbleNode extends Node{ constructor(o){ super(o); this.noPick=true; this.st={font:'head',size:38,fill:'#2b3a67',align:'center'}; this.k=new Spring(.3,520,20); this.k.to=1; this.t=0; this.lines=String(this.text).split('\n'); }
  tick(dt){ this.t+=dt; this.k.step(dt); if(this.t>this.life&&!this.bye){ this.bye=true; tween(this,{a:0},.16,'quadIn').then(()=>this.del()); } super.tick(dt); }
  paint(c){ const lh=46, n=this.lines.length; if(!this.bw){ this.bw=0; const q=document.createElement('canvas').getContext('2d'); for(const l of this.lines) this.bw=Math.max(this.bw,V3.text(q,l,0,0,this.st)); this.bw+=64; }
    const w=this.bw, h=n*lh+40, up=this.y-h-34>20?-1:1, k=this.k.v, ex=clamp(this.x,40+w/2,W-40-w/2)-this.x;
    c.save(); c.scale(k,k); c.translate(0,up*26); const y0=up<0?-h:0; const path=dy=>{ const x0=ex-w/2, x1=ex+w/2, t=y0+dy, b=y0+h+dy, r=30, q=Math.max(x0+r+20,Math.min(x1-r-20,0)); c.beginPath(); c.moveTo(x0+r,t); if(up>0){ c.lineTo(q-20,t); c.lineTo(0,-26+dy); c.lineTo(q+20,t); } c.arcTo(x1,t,x1,b,r); c.arcTo(x1,b,x0,b,r); if(up<0){ c.lineTo(q+20,b); c.lineTo(0,26+dy); c.lineTo(q-20,b); } c.arcTo(x0,b,x0,t,r); c.arcTo(x0,t,x1,t,r); c.closePath(); };
    c.lineJoin='round'; path(7); c.fillStyle='rgba(12,34,80,.22)'; c.fill(); path(0); c.lineWidth=9; c.strokeStyle='#2f74d8'; c.stroke(); c.fillStyle='#fff'; c.fill(); 
    this.lines.forEach((l,i)=>V3.text(c,l,ex,y0+20+lh/2+i*lh+2,this.st)); c.restore(); } }
window.bubble=function(scene,x,y,text,o={}){ const old=scene._bubble; if(old&&old.par&&!old.bye){ if(old.text===text&&Math.hypot(old.x-x,old.y-y)<60){ old.t=.12; old.k.kick(2.6); return old; } old.bye=true; tween(old,{a:0},.08).then(()=>old.del()); }
  return scene._bubble=scene.top.add(new BubbleNode({x,y,text,life:o.t||1.6})); };
// ---------------------------------------------------------------- toast
window.toast=function(scene,text,o={}){ const L=layerFor(scene,'toast'); for(const k of L.kids.slice()) k.close&&k.close();
  const st={font:'head',size:40,fill:'#ffffff',align:'left'}, q=document.createElement('canvas').getContext('2d'), tw=V3.text(q,text,0,0,st), aw=o.action?V3.text(q,o.action,0,0,{font:'title',size:40})+76:0, w=tw+88+(aw?aw+20:0), h=104;
  const n=new Node({x:W/2,y:H+90,w,h,touch:true}); n.add(new Rect({w,h,r:36,fill:'rgba(16,30,66,.92)'})); n.add(new Label(text,{x:-w/2+44,y:1,style:st}));
  n.close=()=>{ if(n.dead) return; n.dead=true; n.noPick=true; kill(n); tween(n,{y:H+90},.24,'cubicIn').then(()=>n.del()); };
  if(o.action){ const b=n.add(new Btn({x:w/2-aw/2-16,feel:'primary',sfx:o.sfx,face:new Nine('btn_yellow',{w:aw,h:76,b:[40,30,40,30],k:.8}),onTap:()=>{ if(n.dead) return; n.close(); o.onAction&&o.onAction(); }})); b.add(new Label(o.action,{y:1,style:{font:'title',size:38,stroke:'#8a4300',sw:3}})); }
  n.t=0; n.onTick=dt=>{ n.t+=dt; if(n.t>(o.t||4)) n.close(); }; L.add(n); tween(n,{y:H-96},.44,'backOut'); return n; };
// ---------------------------------------------------------------- standard corner buttons (v2 art)
const corner=(key,scene,onTap,o)=>scene.ui.add(imgBtn(key,Object.assign({x:104,y:104,feel:'icon',iw:132,hitPad:24,onTap},o)));
window.backBtn=(scene,onTap,o)=>corner('btn_back',scene,onTap,Object.assign({sfx:'ui.back'},o));
window.doorBtn=(scene,onTap,o)=>corner('ig_back',scene,onTap,Object.assign({sfx:null},o));

// ---------------------------------------------------------------- sound / music switches. Music = a gain put between the v2 music filter and the master; sound = gate on sfx().
const AU=V3.audio={ sound:true, music:true, _g:null,
  setMusic(on){ AU.music=on; S3.musicOn=on; const g=AU._g, x=Sound.ctx; if(g&&x){ const t=x.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value,t); g.gain.linearRampToValueAtTime(on?1:0,t+.22); } S3.emit('music',on); },
  setSound(on){ AU.sound=on; S3.soundOn=on; S3.emit('sound',on); } };
S3.soundOn=S3.musicOn=true;
{ const init0=Sound.init, play0=Sound.play; Sound.init=function(){ if(Sound.ctx) return init0.call(Sound); const P=(window.AudioContext||window.webkitAudioContext).prototype, cg=P.createGain, cf=P.createBiquadFilter; let master=null, lp=null;
    P.createGain=function(){ const n=cg.call(this); if(!master) master=n; return n; }; P.createBiquadFilter=function(){ const n=cf.call(this); if(!lp) lp=n; return n; };
    let r; try{ r=init0.call(Sound); } finally{ P.createGain=cg; P.createBiquadFilter=cf; }
    if(master&&lp){ AU._g=Sound.ctx.createGain(); AU._g.gain.value=AU.music?1:0; lp.disconnect(); lp.connect(AU._g); AU._g.connect(master); } return r; };
  Sound.play=function(...a){ if(AU.sound) return play0.apply(Sound,a); };
  const sfx0=window.sfx; window.sfx=function(n,o){ if(AU.sound) return sfx0(n,o); }; }

// ---------------------------------------------------------------- small spine icon node
class SpineIcon extends Node{ constructor(name,o){ super(o); this.k=this.k||1; const d=V3.data.phone[name]; this.pl=new Spine.SpinePlayer(new Spine.SkeletonData(d.json,d.atlas,V3.img['sp_'+name])); this.old=null; }
  play(a,loop){ this.pl.play(a,loop); this.pl.update(0); return this; }
  // new switch animation starts at once; what was showing fades out over it, so mashing the tile never pops
  to(sw,idle){ const p=this.pl; const q=new Spine.SpinePlayer(p.sk.data); this.old={p,a:1}; this.pl=q; q.speed=this.speed||1; q.play(sw,false).then(idle,true); q.update(0); }
  tick(dt){ this.pl.update(dt); if(this.old&&(this.old.a-=dt/.14)<=0) this.old=null; super.tick(dt); }
  paint(c){ const g=c.globalAlpha; const one=(p,a)=>{ p.sk.scale=this.k; p.sk.alpha=g*a; p.draw(c); }; one(this.pl,1); if(this.old) one(this.old.p,this.old.a); } }
window.SpineIcon=SpineIcon;

// ================================================================= DUCK TRANSITION
// go_in 2 s + pause + go_out 1.5 s of the game, cut to ~1.3 s: only the still frames are gone. Cover and reveal run UNDER the duck's own moves.
const BONEK=['x','y','rotation','scaleX','scaleY','shearX','shearY'];
class DuckRun{ constructor(){ const p=makeDuck(); this.sk=p.sk; this.sk.scale*=1.015; this.sk.setSkin(S3.night?'night':'day'); this.anim='go_in'; this.t=.45; this.phase='in'; this.a=0; this.time=0; this.mix=0; this.from=null; this.hop=0; this.hopV=0; this.sq=new Spring(1,520,15); this.pose(); }
  pose(){ const sk=this.sk; sk.applyAnim(this.anim,this.t,this.anim==='hold'); if(this.mix>0&&this.from){ const k=this.mix*this.mix*(3-2*this.mix); sk.bones.forEach((b,i)=>{ const f=this.from[i]; BONEK.forEach((n,j)=>{ let d=f[j]-b[n]; if(j===2) d=((d+180)%360+360)%360-180; b[n]+=d*k; }); }); }
    const d=sk.boneMap.duck; if(d){ d.y+=this.hop; const s=this.sq.v; d.scaleY*=s; d.scaleX*=1+(1-s)*.7; } sk.updateWorld(); }
  swap(a,t=0){ this.from=this.sk.bones.map(b=>BONEK.map(n=>b[n])); const d=this.sk.boneMap.duck, i=this.sk.bones.indexOf(d); this.from[i][1]-=this.hop; this.mix=1; this.anim=a; this.t=t; }
  update(dt){ this.time+=dt; const T=this.time; this.mix=Math.max(0,this.mix-dt/.12);
    if(this.phase==='in'){ this.a=EASE.quadOut(Math.min(1,T/.2)); this.t=T<.12?.45+T/.12*.23:lerp(.68,1.22,Math.min(1,(T-.12)/.38)); if(T>=.6&&!this.up){ this.up=true; this.onUp(); } if(T>.5){ this.t=1.22+(T-.5)*1.2; if(this.t>=2){ this.phase='hold'; this.swap('hold'); } } }
    else if(this.phase==='hold') this.t+=dt;
    else if(this.phase==='out'){ const q=this.q+=dt; this.t=q<.32?q/.32*.44:.44+(q-.32)*2.1; if(q>.23&&!this.rev){ this.rev=true; this.onReveal(); } this.a=1-EASE.sineInOut(clamp((q-.23)/.37,0,1)); if(q>=.62){ this.onDone(); return; } }
    this.sq.step(dt); if(this.hop>0||this.hopV>0){ this.hopV-=1500*dt; this.hop+=this.hopV*dt; if(this.hop<=0){ this.hop=0; if(this.hopV<-120) this.sq.kick(-3); this.hopV=0; } }
    this.pose(); }
  dive(){ if(this.phase==='out') return; this.phase='out'; this.q=0; this.swap('go_out',0); sfx('duck.down'); }
  tap(x,y){ if(Math.abs(x-1032)>210||Math.abs(y-490-(-this.hop*1.2))>190||this.phase==='out'&&this.q>.16||this.phase==='in'&&this.time<.2) return false; this.sq.v=Math.min(this.sq.v,.8); this.sq.kick(-3.5); this.hopV=250; this.hop=Math.max(this.hop,.1); sfx('duck.quack'); return true; }
  // whole picture is composed first, then blended: the water patch that hides the diving duck never shows as a box
  draw(c){ if(this.a<=.004) return; if(this.a>.996){ this.sk.draw(c); return; } const k=Math.min(1,VIEW.s*VIEW.dpr), cv=DuckRun.cv=DuckRun.cv||document.createElement('canvas'), w=Math.ceil(W*k), h=Math.ceil(H*k); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } const g=cv.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); g.setTransform(k,0,0,k,0,0); this.sk.draw(g); c.save(); c.globalAlpha=this.a; c.drawImage(cv,0,0,W,H); c.restore(); } }
window.duckGo=async function(make,o={}){ if(G.busy) return; G.busy=true; TR.active=true; G.pendingTap=null; const old=G.scene, run=new DuckRun(), zoom={z:1}; let late=null, live=true;
  TR.player=run; TR.tap=(x,y)=>{ if(run.tap(x,y)) return true; if(run.rev) late={x,y,t:G.t}; return true; };   // a tap counts for the new scene once it can be seen; hammering the old button must not hit whatever comes up in its place
  G.sceneZoom=zoom; tween(zoom,{z:1.05},.24,'quadIn'); sfx('duck.up'); try{ Sound.underwater(true); }catch(e){}
  const free=()=>{ if(!live) return; live=false; TR.active=false; TR.tap=null; G.busy=false; if(late&&G.t-late.t<.6){ const s=G.scene, p=late; s.down(p.x,p.y); if(!ptrDown) setTimeout(()=>{ if(G.scene===s) s.up(p.x,p.y); },50); } late=null; };   // finger still down: the scene simply takes over that touch
  const up=new Promise(r=>run.onUp=r), done=new Promise(r=>run.onDone=()=>{ if(TR.player===run) TR.player=null; if(G.sceneZoom===zoom) G.sceneZoom=null; free(); r(); });
  run.onReveal=()=>{ if(G.sceneZoom===zoom){ kill(zoom); zoom.z=1.05; tween(zoom,{z:1},.36,'cubicOut'); } const s=G.scene; try{ s&&s.afterIn&&s.afterIn(); }catch(e){ console.error(e); } setTimeout(free,110); };
  try{ await Promise.all([up,Promise.resolve(o.load).catch(e=>console.error('load',e))]); const n=make(); if(old&&old.exit) old.exit(); FX.list=[]; G.shake=0; G.scene=n; zoom.z=1; n.enter&&n.enter(); }catch(e){ console.error(e); }
  try{ Sound.underwater(false); }catch(e){} run.dive(); await done; };

// ================================================================= TITLE
class TitleScene3 extends TitleScene{ constructor(o={}){ super({fromBack:o.fromBack===undefined?!!S3._titleSeen:!!o.fromBack}); this.n=new Scene3(); this.ownPtr=false;
    const go=(b,f)=>{ b.btn.onTap=f; }; go(this.bPlay,()=>this.play()); go(this.bIndex,()=>V3.open('index','zoom',{back:'title'})); go(this.bSet,()=>openPhone(this.n,{view:'settings'})); go(this.bFr,()=>bubble(this.n,this.bFr.cx,this.bFr.y+26,'Not in this demo')); this.bFr.btn.opts={kind:'ui'}; }
  enter(){ S3._titleSeen=true; super.enter(); }
  exit(){ G.onAnyTap=null; }
  afterIn(){ this.preload(); }
  preload(){ if(this._pre) return; this._pre=true; setTimeout(()=>{ for(const k of ['map','index']){ const m=V3.scenes[k]; if(m&&m.packs) V3.need(...m.packs); } },600); }
  play(){ if(this.leaving) return; this.leaving=true; for(const b of this.btns) b.btn.disabled=true; this.sp.play('end',false); this.sp.speed=1.3; this.btns.forEach((b,i)=>{ if(b!==this.bPlay) tween(b,{sx:0,sy:0,alpha:0},.24,'backIn',.03*i); }); kill(this.bPlay); tween(this.bPlay,{sx:1.45,sy:1.45,alpha:0},.3,'backIn',.05); sfx('swipe'); setTimeout(()=>V3.open('map','duck'),430); }
  down(x,y){ if(this.leaving) return true; this.ownPtr=this.n.down(x,y); return this.ownPtr||super.down(x,y); }
  move(x,y){ if(this.ownPtr) this.n.move(x,y); else super.move(x,y); }
  up(x,y){ if(this.ownPtr){ this.ownPtr=false; this.n.up(x,y); return; } const b=this.pressed; this.pressed=null; if(!b) return; if(b.hit(x,y,3)&&!this.leaving){ release(b,b.btn.opts); b.btn.onTap(b); } else unpress(b); }   // acts on release, same frame
  update(dt){ if(this.btnsShown) this.preload(); super.update(dt); this.n.update(dt); }
  draw(c){ super.draw(c); this.n.root.draw(c); } }
V3.scenes.title=o=>new TitleScene3(o||{});

// ================================================================= PHONE
V3.need('phone');
const PX=1398, PW=650, IX=1440, IW=608, CX=IX+IW/2, HOME=(()=>{ const a=[]; for(let i=0;i<6;i++) a.push([IX+168+(i%2)*272,250+(i/2|0)*270]); return a; })();
const LAB={font:'head',size:36,fill:'#ffffff',stroke:'#2d63b8',sw:3};
const PH_WEATHER=['sunny','rainy','snowy'], CAP=s=>s[0].toUpperCase()+s.slice(1);
class PTile extends Btn{ constructor(o){ super(Object.assign({feel:'tile',w:200,h:200,hitPad:10},o)); this.add(new Img(this.img||'ph_tile',{w:206,h:206})); this.lab=new Label(this.label,{y:128,style:LAB}); this.ls=new Spring(1,520,17); this.add(this.lab); }
  setLabel(t){ if(this.lab.text!==t){ this.lab.text=t; this.ls.v=.82; } } tick(dt){ this.lab.s=this.ls.step(dt); super.tick(dt); } }
class Switch extends Btn{ constructor(o){ super(Object.assign({feel:'soft',w:172,h:82,hitPad:26,sfx:null},o)); this.p=new Spring(this.on?1:0,560,19); this.onTap=()=>{ this.on=!this.on; this.p.to=this.on?1:0; if(this.on) this.change(true); sfx(this.on?'ui.toggle.on':'ui.toggle.off'); if(!this.on) this.change(false); }; }
  tick(dt){ this.p.step(dt); super.tick(dt); }
  paint(c){ const v=clamp(this.p.v,0,1), x=-45+this.p.v*90, st=Math.min(.32,Math.abs(this.p.vel)*.022), d=(k,w,h,a=1)=>{ const im=V3.img[k]; if(!im||a<.01) return; const g=c.globalAlpha; c.globalAlpha=g*a; c.drawImage(im,-w/2,-h/2,w,h); c.globalAlpha=g; }; d('ph_sw_off',172,82); d('ph_sw_on',172,82,v); c.save(); c.translate(x,0); const pr=this.held?.1:0; c.scale(1+st+pr,1-st*.55); d('ph_knob',66,66); c.restore(); } }
class Phone extends Node{ constructor(scene,o){ super({touch:true,w:W*3,h:H*3}); this.scene=scene; this.o=o; this.dx=PW+120; this.v=0; this.view='home'; this.root0=o.view||'home'; this.body=this.add(new Node({})); { const dr=this.body.draw; this.body.draw=c=>{ if(!this.ovr) return dr.call(this.body,c); c.save(); edgeStretch(c,this.ovr,PW+38); dr.call(this.body,c); c.restore(); }; } 
    const sheet=this.sheet=this.body.add(new Node({x:PX+500,y:H/2,w:1000,h:1118,touch:true})); sheet.onPaint=c=>this.paintFrame(c); this.grab(sheet);
    this.tab=this.body.add(imgBtn('phone_close',{x:PX-38,y:990,feel:'icon',iw:98,hitPad:28,sfx:null,onTap:()=>this.close()})); this.grab(this.tab);
    this.views=this.body.add(new Node({})); this.views.clip=c=>{ c.beginPath(); c.rect(IX-4,44,IW+200,H-88); c.clip(); }; this.home=this.views.add(new Node({})); this.sub=this.views.add(new Node({})); this.k=0;
    if(V3.data.phone&&V3.img.ph_tile) this.build(); else V3.need('phone').then(()=>this.build()); }
  // any press inside the phone can turn into a sideways drag that follows the finger
  grab(n){ n.slop=26; n.dragMe=(x,y,dx,dy,p)=>{ if(!p.moved||p.drag===0) return; if(!p.drag){ const ax=Math.abs(x-p.x0), ay=Math.abs(y-p.y0); if(ax<=ay) return; if(ax<24) return; if(n.up&&n!==this.sheet) n.up(false); p.drag=1; p.n=this.dragger; kill(this); this.closing=false; this.vx=0; this.g0=x-this.dx; } }; return n; }
  get dragger(){ return this._d=this._d||{ vis:true, dragMe:(x,y)=>{ const d=x-this.g0; const t=G.t; this.vx=lerp(this.vx,(d-(this.ld??d))/Math.max(.008,t-(this.lt||t-.016)),.5); this.ld=d; this.lt=t; this.dx=d<0?d*.18:d; }, up:()=>{ this.ld=undefined; if(this.dx>PW*.3||this.vx>700&&this.dx>20) this.close(); else this.settle(.3); } }; }
  settle(t=.5){ kill(this); return tween(this,{dx:0},t,'backOut'); }
  build(){ if(this.built) return; this.built=true; const T=this.tiles=[]; const tile=(i,o)=>{ const t=new PTile(Object.assign({x:HOME[i][0],y:HOME[i][1]},o)); this.grab(t); this.home.add(t); T.push(t); return t; };
    this.logo=this.home.add(new Img('ph_logo',{x:HOME[5][0],y:HOME[5][1]+8,w:236}));
    tile(0,{img:'tile_profile',label:'Profile',onTap:()=>this.go('profile')}); const fr=tile(1,{img:'tile_multiplay',label:'Friends',onTap:()=>{ const [x,y]=fr.world(0,-86); bubble(this.scene,x,y,'Not in this demo'); }});
    const dn=tile(2,{label:S3.night?'Night':'Day',sfx:null}), di=dn.add(new SpineIcon('daynight',{k:1,y:4})); di.speed=1.5; di.play(S3.night?'idle_night':'idle_day',true); dn.onTap=()=>{ S3.night=!S3.night; G.night=S3.night; const n=S3.night; sfx(n?'sky.night':'sky.day'); di.to(n?'day_night_switch':'night_day_switch',n?'idle_night':'idle_day'); dn.setLabel(n?'Night':'Day'); S3.emit('night',n); };
    const wt=tile(3,{label:CAP(S3.weather),sfx:null}), wi=wt.add(new SpineIcon('weather',{k:.92,y:3})); wi.play('idle_'+S3.weather,true); wt.onTap=()=>{ const a=S3.weather, b=PH_WEATHER[(PH_WEATHER.indexOf(a)+1)%3]; S3.weather=b; sfx('weather.'+b); wi.to(a+'_'+b,'idle_'+b); wt.setLabel(CAP(b)); S3.emit('weather',b); };
    tile(4,{img:'tile_settings',label:'Settings',onTap:()=>this.go('settings')});
    if(this.o.house){ const ln=this.home.add(new Rect({x:CX,y:982,w:IW-80,h:4,r:2,fill:'rgba(255,255,255,.45)'})); const r=this.home.add(new Btn({x:CX,y:1046,feel:'primary',sfx:'ui.tap',w:380,h:88,onTap:()=>this.askReset()})); r.add(new Rect({w:380,h:88,r:30,fill:'#ffeef0',line:'#f2788a',lw:5})); r.add(new Img('ph_ic_reset',{x:-128,w:50,tint:'#ff5d75'})); r.add(new Label('Reset house',{x:28,y:1,style:{font:'head',size:38,fill:'#c23a50'}})); this.grab(r); T.push(r); }
    if(this.wantWave){ popIn3(T,{delay:.2}); this.wantWave=false; } if(this.pend){ const v=this.pend; this.pend=null; this.go(v,true); } }
  // sub pages are rebuilt on entry, live in the same screen and slide over from the right
  page(v){ const S=this.sub; S.clear(); const add=(n,i)=>{ n._bx=n.x; n._i=i; S.add(n); return n; }; const title=v==='settings'?'Settings':'Profile'; const head=add(new Node({x:CX,y:176}),0);
    if(v==='settings'){ head.add(new Img('ph_ic_gear',{x:-118,y:0,w:66})); } head.add(new Label(title,{x:v==='settings'?34:0,style:{font:'title',size:56,fill:'#ffffff',stroke:'#1d3b78',sw:5}}));
    if(this.root0==='home'){ const b=add(imgBtn('btn_back',{x:IX+78,y:176,iw:96,hitPad:24,sfx:'ui.back',onTap:()=>this.go('home')}),0); this.grab(b); }
    if(v==='settings'){ const card=add(new Node({x:CX,y:400}),1); card.add(new Rect({w:540,h:300,r:34,fill:'#ffffff',line:'#8fc0f2',lw:5})); card.add(new Rect({w:470,h:4,r:2,fill:'#dcebfb'}));
      const row=(y,ic,name,on,change)=>{ card.add(new Img(ic,{x:-206,y,h:82})); card.add(new Label(name,{x:-140,y:y+1,style:{font:'head',size:46,fill:'#22366b',align:'left'}})); const s=card.add(new Switch({x:158,y,on,change})); this.grab(s); s.dragMe=null; }; row(-74,'ph_ic_sound','Sound',AU.sound,AU.setSound); row(74,'ph_ic_music','Music',AU.music,AU.setMusic);
      const big=(y,i,ic,t)=>{ const b=add(new Btn({x:CX,y,feel:'primary',sfx:'ui.tap',face:new Nine('btn_blue',{w:400,h:124,b:[40,40,40,40]})}),i); b.onTap=()=>bubble(this.scene,CX,y-60,'Not in this demo'); b.add(new Img(ic,{x:-134,y:-2,h:78})); t.split('\n').forEach((l,j,a)=>b.add(new Label(l,{x:36,y:(j-(a.length-1)/2)*38-3,style:{font:'title',size:a.length>1?32:38,stroke:'#0b5fa8',sw:2.5}}))); this.grab(b); }; big(660,2,'ph_ic_head','Sign Up'); big(810,3,'ph_ic_cart','Restore\nPurchases');
      add(new Label('Towniz demo v3',{x:CX,y:1062,style:{font:'head',size:28,fill:'#e3f1ff'}}),4); }
    else { const card=add(new Node({x:CX,y:590}),1); card.add(new Rect({w:520,h:690,r:40,fill:'#ffffff',line:'#8fc0f2',lw:5})); const pic=card.add(new Node({y:-104})); pic.onPaint=c=>{ const g=c.createLinearGradient(0,-210,0,210); g.addColorStop(0,'#8fd6ff'); g.addColorStop(1,'#d8f3ff'); c.fillStyle=g; roundRect(c,-220,-205,440,410,30); c.fill(); };
      const in_=pic.add(new Node({})); in_.clip=c=>{ roundRect(c,-220,-205,440,410,30); c.clip(); }; const ghost=in_.add(new Img('ph_ic_head',{y:30,h:300}));
      if(window.Doll) V3.need('char','charitems').then(()=>{ try{ if(!in_.par) return; const ch=new Doll(S3.char||Doll.preset('Teen_Girl')); ch.noPick=true; ch.a=0; ch.s=1.5; ch.x=0; ch.y=-120+1.5*({adult:480,teen:400,kid:330}[ch.body]||440);   // crown of the head at a fixed height, room above for hair and hats
        in_.add(ch); ch.idle?ch.idle():ch.play('IDLE',{loop:true}); ch.play('WAVE_HI'); tween(ch,{a:1},.18,'quadOut',.05); tween(ghost,{a:0},.18); }catch(e){ console.warn('portrait',e.message); } });
      card.add(new Label('You',{y:150,style:{font:'title',size:58,fill:'#2b6fe0'}})); const st=(x,ic,n,t)=>{ card.add(new Label(String(n),{x,y:232,style:{font:'title',size:46,fill:'#22366b'}})); card.add(new Label(t,{x,y:282,style:{font:'head',size:30,fill:'#7a8bb5'}})); }; st(-120,0,S3.coins,'Coins'); st(120,0,S3.built.length,'Houses built'); this.grab(card); } }
  go(v,instant){ hush(this.scene); if(!this.built){ this.pend=v; return; } if(v===this.view) return; this.view=v; if(v!=='home') this.page(v); const o=this.kk=this.kk||{k:0}; kill(o); if(instant) o.k=v==='home'?0:1; else tween(o,{k:v==='home'?0:1},.36,E3.glide); }
  askReset(){ const p=new Popup({w:880,h:640}); p.box.add(new Nine('pop_white',{w:880,h:640,b:[40,40,40,40]})); p.box.add(new Img('ph_reset',{y:-172,w:330})); p.box.add(new Label('Reset this house?',{y:-32,style:{font:'title',size:60,fill:'#2f6fe0'}})); p.box.add(new Label(V3.RoomScene&&G.scene instanceof V3.RoomScene?'Your room will be emptied. You can undo it.':'Everything goes back to where it was.',{y:46,style:{font:'body',size:36,fill:'#46507a'}}));
    const b=(x,key,t,sc,f)=>{ const q=p.box.add(new Btn({x,y:196,feel:'primary',face:new Nine(key,{w:340,h:128,b:[40,40,40,40]}),sfx:sc,onTap:f})); q.add(new Label(t,{y:-3,style:{font:'title',size:46}})); }; b(-196,'btn_blue','Keep it','ui.back',()=>p.close()); b(196,'btn_red','Reset','ui.primary',()=>{ if(p.dead) return; p.close(); this.close(); const f=this.o.onReset; if(f) f(); else if(this.scene.resetHouse) this.scene.resetHouse(); S3.emit('resetHouse'); }); this.scene.popup(p); }
  open(){ const again=this.closing||this.dx>PW; this.closing=false; this.noPick=false; this.scene.phoneOpen=true; sfx('phone.open'); this.settle(.5); if(this.fresh!==false){ this.fresh=false; if(this.built) popIn3(this.tiles,{delay:.2}); else this.wantWave=true; } }
  async close(){ if(this.closing) return; hush(this.scene); this.closing=true; this.noPick=true; this.scene.phoneOpen=false; sfx('phone.close'); kill(this); const d=PW+120-this.dx; await tween(this,{dx:PW+120},clamp(.36*d/(PW+120),.14,.36),'backIn'); if(this.closing){ this.del(); if(this.scene._phone===this) this.scene._phone=null; } }
  // dimmed area
  down(){} up(fire){ if(fire) this.close(); } inside(){ return true; }
  tick(dt){ const ov=this.ovr=Math.max(0,-this.dx); this.body.x=Math.max(0,this.dx); const k=this.kk?this.kk.k:0; this.home.x=-460*k; this.home.a=clamp(1-k*1.5,0,1); this.home.noPick=this.view!=='home'; this.sub.noPick=this.view==='home'; this.sub.vis=k>.002; this.sub.a=clamp(k*1.6-.2,0,1); for(const n of this.sub.kids) n.x=n._bx+(1-k)*(420+n._i*110); super.tick(dt); }
  paint(c){ const a=.42*clamp(1-this.dx/(PW+60),0,1); if(a>.003){ c.fillStyle='rgba(8,20,52,'+a+')'; c.fillRect(0,0,W,H); } }
  paintFrame(c){ c.save(); c.translate(-PX-500,-H/2); const y0=42, y1=H-42; c.save(); roundRect(c,IX-14,y0,IW+260,y1-y0,44); c.clip(); const g=c.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'#72bdff'); g.addColorStop(1,'#5aa5ff'); c.fillStyle=g; c.fillRect(IX-30,y0,IW+300,y1-y0); c.lineCap='round'; for(const [x,y,l,w,a] of [[1650,430,330,90,.2],[1560,860,560,120,.16],[1880,900,360,80,.2]]){ const q=c.createLinearGradient(x,y,x+l*.7,y-l*.72); q.addColorStop(0,'rgba(255,255,255,0)'); q.addColorStop(1,'rgba(255,255,255,'+a*1.6+')'); c.strokeStyle=q; c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(x+l*.7,y-l*.72); c.stroke(); } c.restore();
    this.nine=this.nine||new Nine('ph_nine',{w:PW+300,h:H-34,b:[64,68,6,68],k:1}); c.save(); c.translate(PX+(PW+300)/2,H/2); this.nine.paint(c); c.restore();
    const d=new Date(), hh=d.getHours(), t=(hh%12||12)+':'+String(d.getMinutes()).padStart(2,'0')+(hh<12?' AM':' PM'); V3.text(c,t,IX+44,88,{font:'head',size:34,align:'left'}); c.strokeStyle='#fff'; c.fillStyle='#fff'; c.lineWidth=6; c.lineCap='round'; for(const r of [16,29]){ c.beginPath(); c.arc(W-74,100,r,-Math.PI*.76,-Math.PI*.24); c.stroke(); } c.beginPath(); c.arc(W-74,99,5,0,7); c.fill(); c.restore(); } }
const hush=sc=>{ const b=sc._bubble; if(b&&b.par&&!b.bye) b.t=b.life; };
window.openPhone=function(scene,o={}){ hush(scene); let p=scene._phone; if(p&&p.par){ if(p.closing||!scene.phoneOpen) p.open(); return p; } p=scene._phone=new Phone(scene,o); scene.pops.add(p); if(o.view&&o.view!=='home') p.go(o.view,true); p.open(); return p; };
window.closePhone=scene=>{ if(scene._phone) return scene._phone.close(); };
V3.flow={layerFor};
})();
