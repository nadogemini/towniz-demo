// v2 scenes: Map edit mode (hammer), Character menu, Builder mode inside a house
// ---------------------------------------------------------------- shared helpers
// quick camera-push fade for UI-level scene changes (the duck stays for entering / leaving a house)
async function fadeTo(make,zoom=1.06){ if(G.busy) return; G.busy=true; TR.active=true; const o={a:0,z:1}, col='#58c4ff'; const old=G.scene;
  G.overlayDraw=c=>{ c.save(); c.globalAlpha=o.a; c.fillStyle=col; c.fillRect(-60,-60,W+120,H+120); c.restore(); };
  G.sceneZoom=o; tween(o,{z:zoom},0.24,'quadIn'); await tween(o,{a:1},0.24,'quadIn'); old&&old.exit(); FX.list=[]; const n=make(); G.scene=n; n.enter(); o.z=2-zoom; o.z=1/zoom;
  setTimeout(()=>n.afterIn&&n.afterIn(),120); tween(o,{z:1},0.42,'cubicOut'); await tween(o,{a:0},0.34,'quadOut'); G.overlayDraw=null; G.sceneZoom=null; TR.active=false; G.busy=false; }
const OUTL={};
function outlineOf(key,r=6){ if(OUTL[key]) return OUTL[key]; const a=ASSETS[key], im=G.imgs[key], p=r+4, c=document.createElement('canvas'); c.width=a.w+p*2; c.height=a.h+p*2; const x=c.getContext('2d');
  for(let i=0;i<24;i++){ const t=i/24*Math.PI*2; x.drawImage(im,p+Math.cos(t)*r,p+Math.sin(t)*r,a.w,a.h); } x.globalCompositeOperation='source-in'; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); return OUTL[key]={c,p}; }
function blit(c,key,x,y,o={}){ const im=G.imgs[key], a=ASSETS[key]; if(!im) return; const w=(o.w||a.w), h=(o.h||a.h); c.save(); if(o.a!==undefined) c.globalAlpha*=o.a; c.translate(x,y); if(o.rot) c.rotate(o.rot); c.scale(o.sx===undefined?1:o.sx,o.sy===undefined?1:o.sy); c.drawImage(im,-w*(o.ax===undefined?.5:o.ax),-h*(o.ay===undefined?.5:o.ay),w,h); c.restore(); }
function shadow(c,x,y,rx,ry,a){ c.save(); c.globalAlpha=a; c.fillStyle='#10233a'; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,7); c.fill(); c.restore(); }
const damp=(dt,k)=>1-Math.pow(k,dt);

// ================================================================= MAP EDIT MODE (UI_map.psd)
const EZ=1153/945;
const EM_SLOTS=[[742,386],[1379,420],[765,640],[1058,753],[1017,283],[1045,540],[1338,650],[395,515],[1685,535]].map(([x,y])=>({x:x*EZ,y:y*EZ}));
const EM_HOUSES=[['em_h_pink',0],['em_h_rest',1],['em_h_blue',2],['em_h_red',3]];
class MapEditScene extends Scene{
  constructor(opt={}){ super(); this.bg='#54c5ff'; this.camX=opt.cam!==undefined?opt.cam:225; this.vx=0; this.maxCam=2499-W; this.opt=opt;
    const T=G.town||(G.town={}); 
    this.houses=EM_HOUSES.map(([k,home])=>{ const a=ASSETS[k], s0=EM_SLOTS[home]; const h=new Sprite(k); h.offX=a.x-s0.x; h.offY=a.y-s0.y; h.slot=T[k]!==undefined?T[k]:home; h.lift=0; h.glow=0; this.place(h); return h; });
    this.close=new Sprite('em_close'); this.close.btn={onTap:()=>{ this.save(); fadeTo(()=>new MapScene(),0.9); },opts:{kind:'ui',sfx:['modeClose']}}; this.close.alpha=0;
    this.pin=new Sprite('em_pin'); this.pin.btn={onTap:()=>this.openBuilder(),opts:{kind:'ui',sfx:['popupOpen']}}; this.pin.alpha=0; this.pin.s0=0;
    this.trash=new Sprite('em_trash_btn'); this.trash.btn={onTap:()=>this.removeHouse(),opts:{kind:'ui',sfx:['trashOpen']}}; this.base=new Sprite('em_trash_base'); this.sel=null; this.tg={k:0}; this.hl={k:0}; this.drag=null; this.hover=-1; }
  place(h){ const s=EM_SLOTS[h.slot]; h.x=s.x+h.offX; h.y=s.y+h.offY; h.px=s.x; h.py=h.y+h.h-10; h.ox=h.oy=0; }
  save(){ for(const h of this.houses) G.town[h.key]=h.slot; }
  enter(){ Sound.music('map'); }
  afterIn(){ popIn(this.close,0.1,false); 
    this.houses.slice().sort((a,b)=>a.px-b.px).forEach((h,i)=>setTimeout(async()=>{ await tween(h,{sx:1.05,sy:0.92},0.09); await tween(h,{sx:0.98,sy:1.05},0.12); tween(h,{sx:1,sy:1},0.3,'elasticSoft'); },160+i*70));
    if(this.opt.select){ const h=this.houses.find(h=>h.key===this.opt.select); if(h) setTimeout(()=>this.select(h),650); } }
  free(i,not){ return !this.houses.some(h=>h!==not&&!h.gone&&h.slot===i); }
  async select(h){ if(this.sel===h) return; this.deselect(true); this.sel=h; Sound.play('houseSelect'); kill(h); tween(h,{glow:1},0.12); 
    (async()=>{ await tween(h,{sx:1.06,sy:0.92},0.08); await tween(h,{sx:0.97,sy:1.06},0.11); tween(h,{sx:1,sy:1},0.45,'elasticSoft'); })();
    const p=this.pin; kill(p); p.alpha=1; p.oy=-120; p.sx=0.8; p.sy=1.15; tween(p,{oy:0},0.24,'quadIn',0.05).then(async()=>{ if(this.sel!==h) return; Sound.play('pinDrop'); await tween(p,{sx:1.16,sy:0.82},0.06); tween(p,{sx:1,sy:1},0.45,'elasticSoft'); });
    kill(this.tg); this.tg.k=0; tween(this.tg,{k:1},0.34,'backOut',0.16); }
  deselect(quiet){ const h=this.sel; if(!h) return; this.sel=null; if(!quiet) Sound.play('popupClose'); tween(h,{glow:0},0.15); kill(this.tg); tween(this.tg,{k:0},0.14,'quadIn'); kill(this.pin); if(quiet) this.pin.alpha=0; else tween(this.pin,{alpha:0,oy:-30},0.14,'quadIn'); }
  openBuilder(){ this.save(); const cam=this.camX, k=this.sel&&this.sel.key; goTo(()=>new BuilderScene({cam,house:k})); }
  async removeHouse(){ const h=this.sel; if(!h||h.dying) return; h.dying=true; this.sel=null; kill(this.pin); tween(this.pin,{alpha:0,sx:.6,sy:.6},0.14); tween(h,{glow:0},0.1);
    await tween(h,{sx:1.08,sy:0.9},0.1); Sound.play('trashDelete'); const tx=this.trash.cox+this.trash.x+43-h.px+this.camX, ty=this.trash.coy+this.trash.y+30-h.py; await tween(h,{ox:tx,oy:ty,sx:0.08,sy:0.08,rot:0.35},0.3,'quadIn'); h.gone=true; h.alpha=0;
    kill(this.tg); await tween(this.tg,{k:1.16},0.07); await tween(this.tg,{k:0.96},0.07); await tween(this.tg,{k:1},0.1); await wait(120); Sound.play('trashClose'); tween(this.tg,{k:0},0.18,'backIn'); h.dying=false; }
  layout(){ const s=this.sel||this._last; if(this.sel) this._last=this.sel; if(!s) return; const cx=s.px-this.camX, top=s.y; const sl=EM_SLOTS[s.slot]; if(!s.dying&&!s.gone){ this.pin.cox=cx+8-(this.pin.x+this.pin.w/2); this.pin.coy=Math.max(4,top-72)-this.pin.y; this.pin.py=this.pin.y+this.pin.h; const ty=Math.min(1050,sl.y+72); this.trash.cox=cx+10-(this.trash.x+43); this.trash.coy=ty-(this.trash.y+43); this.base.cox=cx+10-(this.base.x+105); this.base.coy=ty-(this.base.y+47); }
    this.trash.bs=1; }
  houseAt(x,y){ const L=this.houses.filter(h=>!h.gone&&!h.dying).sort((a,b)=>b.py-a.py); return L.find(h=>h.hit(x+this.camX,y,1)); }
  down(x,y){ this.downAt=[x,y]; this.moved=false; this.lastP=[x,y,performance.now()]; this.pressed=null; this.cand=null; this.pan=null;
    for(const b of [this.close,...(this.sel?[this.pin,this.trash]:[])]) if(b.hit(x,y,2)){ this.pressed=b; press(b); return true; }
    const h=this.houseAt(x,y); if(h){ this.cand=h; kill(h); tween(h,{sx:1.04,sy:0.94},0.08); Sound.play('press'); return true; }
    this.pan={x,cam:this.camX}; this.vx=0; return true; }
  move(x,y){ if(!this.moved&&Math.hypot(x-this.downAt[0],y-this.downAt[1])>16) this.moved=true; const n=performance.now(), [lx,,lt]=this.lastP; const dtp=Math.max(1,n-lt); this.lastP=[x,y,n];
    if(this.cand&&this.moved&&!this.drag){ const h=this.cand; this.deselect(true); this.drag={h,gx:x+this.camX-h.px,gy:y-h.py,x,y,vx:0}; kill(h); tween(h,{lift:1,sx:1.07,sy:1.07,glow:1},0.18,'backOut'); Sound.play('houseLift'); tween(this.hl,{k:1},0.2); this.hover=h.slot; }
    if(this.drag){ this.drag.x=x; this.drag.y=y; this.drag.vx=lerp(this.drag.vx,(x-lx)/dtp*1000,.4); let b=-1,bd=230; const wx=x+this.camX-this.drag.gx, wy=y-this.drag.gy-60; EM_SLOTS.forEach((s,i)=>{ const d=Math.hypot(s.x-wx,(s.y-wy)*1.35); if(d<bd){ bd=d; b=i; } }); if(b!==this.hover){ this.hover=b; if(b>=0) Sound.play('slotSnap'); } return; }
    if(this.pan){ const c=this.pan.cam-(x-this.pan.x); this.camX=c<0?c*.35:c>this.maxCam?this.maxCam+(c-this.maxCam)*.35:c; this.vx=lerp(this.vx,-(x-lx)/dtp*1000,.5); } }
  up(x,y){ const b=this.pressed; this.pressed=null; if(b){ if(b.hit(x,y,3)&&!this.moved){ release(b,b.btn.opts); setTimeout(()=>b.btn.onTap(b),140); } else unpress(b); return; }
    if(this.drag){ this.drop(); return; }
    if(this.cand){ const h=this.cand; this.cand=null; if(this.sel===h){ kill(h); tween(h,{sx:1,sy:1},.3,'elasticSoft'); this.deselect(); } else this.select(h); return; }
    if(this.pan){ this.pan=null; if(!this.moved){ this.vx=0; this.deselect(); } } }
  async drop(){ const D=this.drag, h=D.h; this.drag=null; this.cand=null; tween(this.hl,{k:0},0.2); const from=h.slot, to=this.hover>=0?this.hover:from; this.hover=-1;
    const other=to!==from?this.houses.find(o=>o!==h&&!o.gone&&o.slot===to):null; const wx=h.px+h.ox, wy=h.py+h.oy; h.slot=to; this.place(h); h.ox=wx-h.px; h.oy=wy-h.py;
    if(other){ const ox=other.px, oy=other.py; other.slot=from; this.place(other); other.ox=ox-other.px; other.oy=oy-other.py; const o={k:0}, sx=other.ox, sy=other.oy; Sound.play('whoosh',true,.3,.2); const id={}; other.hopK=o; tween(o,{k:1},0.36,'sineInOut'); const step=()=>{ other.ox=sx*(1-o.k); other.oy=sy*(1-o.k)-Math.sin(o.k*Math.PI)*90; if(o.k<1) requestAnimationFrame(step); else { other.ox=other.oy=0; this.land(other,.7); } }; step(); }
    kill(h); tween(h,{rot:0,sx:0.97,sy:1.06},0.16); tween(h,{lift:0},0.2,'quadIn'); await tween(h,{ox:0,oy:0},0.2,'quadIn'); this.land(h,1); setTimeout(()=>{ if(!this.drag&&!this.sel&&!this.cand) this.select(h); },420); }
  async land(h,k){ if(k>=1) Sound.play('housePlace'); else Sound.play('thud',.8); G.shake=5*k; tween(h,{glow:0},.2); this.houses.forEach(o=>{ if(o!==h&&!o.gone&&!busyTw(o)){ const d=Math.hypot(o.px-h.px,o.py-h.py); if(d<620) setTimeout(async()=>{ await tween(o,{oy:-9*k},.07,'quadOut'); tween(o,{oy:0},.1,'quadIn'); },d*.12); } });
    await tween(h,{sx:1.1,sy:0.86},0.07,'quadOut'); await tween(h,{sx:0.97,sy:1.05},0.1); tween(h,{sx:1,sy:1},0.45,'elasticSoft'); }
  update(dt){ if(!this.pan){ this.camX+=this.vx*dt; this.vx*=Math.pow(.06,dt); const c=clamp(this.camX,0,this.maxCam); if(c!==this.camX){ this.camX=lerp(this.camX,c,damp(dt,.0005)); this.vx*=.5; } }
    if(this.drag){ const D=this.drag,h=D.h, e=damp(dt,.0001); if(D.x<130) this.camX=clamp(this.camX-520*dt,0,this.maxCam); if(D.x>W-130) this.camX=clamp(this.camX+520*dt,0,this.maxCam); h.ox=lerp(h.ox,D.x+this.camX-D.gx-h.px,e); h.oy=lerp(h.oy,D.y-D.gy-46-h.py,e); h.rot=lerp(h.rot,clamp(D.vx*.00012,-.14,.14),damp(dt,.002)); D.vx*=Math.pow(.05,dt); }
    this.layout(); }
  drawHouse(c,h){ if(h.gone) return; if(h.lift>0.01){ const s=EM_SLOTS[h.slot]; shadow(c,h.px+h.ox,h.py+h.oy-40+46*h.lift+10,h.w*.4,h.w*.15,.22*h.lift); }
    if(h.glow>.01){ const O=outlineOf(h.key,6); c.save(); c.globalAlpha=h.glow; c.translate(h.px+h.ox,h.py+h.oy); c.rotate(h.rot); c.scale(h.sx,h.sy); c.drawImage(O.c,h.x-h.px-O.p,h.y-h.py-O.p); c.restore(); } h.draw(c); }
  draw(c){ c.save(); c.translate(-this.camX,0); if(this.camX<0||this.camX>this.maxCam){ c.fillStyle='#54c5ff'; c.fillRect(-300,0,3200,H); } c.drawImage(G.imgs.em_plate,0,0,2499,1153);
    const k=this.hl.k; if(k>.01) EM_SLOTS.forEach((s,i)=>{ const on=i===this.hover, fr=this.free(i,this.drag&&this.drag.h); const q=(on?1.04:.92+.02*Math.sin(G.t*4+i)); c.save(); c.globalAlpha=k*(on?1:.75); c.translate(s.x,s.y); c.scale(q,q); c.beginPath(); c.moveTo(0,-84); c.lineTo(212,0); c.lineTo(0,84); c.lineTo(-212,0); c.closePath(); c.fillStyle=on?'rgba(255,255,255,.5)':fr?'rgba(255,255,255,.2)':'rgba(255,210,90,.16)'; c.fill(); c.lineWidth=on?7:4; c.lineJoin='round'; c.strokeStyle=on?'#fff':'rgba(255,255,255,.85)'; if(!on) c.setLineDash([18,14]); c.stroke(); c.restore(); });
    const dh=this.drag&&this.drag.h; for(const h of this.houses.slice().sort((a,b)=>EM_SLOTS[a.slot].y-EM_SLOTS[b.slot].y)) if(h!==dh) this.drawHouse(c,h); if(dh) this.drawHouse(c,dh); c.restore();
    if(this.tg.k>.01){ const t=this.tg.k; this.base.sx=t; this.base.sy=Math.min(1.1,t); this.base.alpha=Math.min(1,t); this.base.draw(c); if(!busyTw(this.trash)&&this.pressed!==this.trash) this.trash.sx=this.trash.sy=t; this.trash.draw(c); }
    if(this.pin.alpha>.01){ if(this.sel&&!busyTw(this.pin)&&this.pressed!==this.pin) this.pin.oy=Math.sin(G.t*3)*5; this.pin.draw(c); }
    this.close.draw(c); }
}

// ================================================================= CHARACTER MENU (UI_character.psd)
const ST={cx:592,feet:934,k:1153/948};
const CHARS={ girl:{big:'ch_girl',bs:ST.k,slot:'ch_using_girl',x:30,y:30}, boy:{big:'ch_boy_big',bs:ST.k,slot:'ch_boy',x:73,y:17}, cat:{big:'ch_cat_big',bs:1.1,slot:'ch_cat',x:0,y:0,pet:true} };
class CharacterScene extends Scene{
  constructor(){ super(); this.bg='#3f6df0'; this.tab=0; this.scroll=0; this.vy=0; this.panel={dx:940}; this.show={sy:1,sx:1,oy:0,rot:0,a:1}; this.pod={s:1}; this.who='girl'; this.t0=0;
    this.back=new Sprite('ch_back'); this.back.btn={onTap:()=>{ Sound.play('panelClose'); tween(this.panel,{dx:940},.26,'cubicIn'); setTimeout(()=>fadeTo(()=>new MapScene(),.95),120); },opts:{kind:'back'}};
    const tb=(k,i)=>{ const s=new Sprite(k); s.btn={onTap:()=>this.setTab(i),opts:{kind:'tab'}}; return s; }; this.tabs=[tb('ch_tab_char',0),tb('ch_tab_animal',1)]; this.tabSel=[G.imgs.ch_tab_char_sel,G.imgs.ch_tab_animal_sel];
    const S=o=>Object.assign({s:1,a:1,on:0},o); this.lists=[[S({t:'char',who:'girl',on:1}),S({t:'char',who:'boy'}),S({t:'empty'}),S({t:'buy'})],[S({t:'char',who:'cat'}),S({t:'pet'}),S({t:'pet'}),S({t:'pet'})]];
    this.tag={x:0,y:0,s:1,a:1}; this.hearts={s:1}; this.price={s:1}; }
  get list(){ return this.lists[this.tab]; }
  pos(i){ return [1320+(i%2)*358,189+((i/2)|0)*405]; }
  maxS(){ return Math.max(0,Math.ceil(this.list.length/2)*405-810+10); }
  enter(){ Sound.music('map'); const i=this.list.findIndex(s=>s.on); [this.tag.x,this.tag.y]=this.pos(i); for(const s of this.list) s.s=0; this.tag.s=0; }
  afterIn(){ Sound.play('panelOpen'); tween(this.panel,{dx:0},.46,'backOut'); popIn(this.back,.05,false); this.tabs.forEach((t,i)=>popIn(t,.3+i*.07,false)); this.reveal(.18); this.show.a=0; tween(this.show,{a:1},.3,'quadOut',.05); }
  reveal(d=0){ this.list.forEach(s=>{ kill(s); s.s=1; s.a=0; tween(s,{a:1},.2,'quadOut',d); }); kill(this.tag); this.tag.s=1; this.tag.a=0; tween(this.tag,{a:1},.2,'quadOut',d); }
  // selecting a slot only cross-fades the character on the podium: nothing jumps

  swap(who){ if(this.who===who) return; Sound.play('charSwap'); this.prev={who:this.who,a:this.show.a}; tween(this.prev,{a:0},.16,'quadOut'); this.who=who; const h=this.show; kill(h); h.a=0; h.oy=0; h.rot=0; h.sx=h.sy=.985; tween(h,{a:1,sx:1,sy:1},.26,'quadOut',.05); }
  setTab(i){ if(this.tab===i) return; const old=this.list; this.tab=i; this.scroll=0; this.vy=0; this.reveal(0); Sound.play('listSoft'); const j=this.list.findIndex(s=>s.on); this.tag.hide=j<0; if(j>=0) [this.tag.x,this.tag.y]=this.pos(j); }
  tapSlot(i){ const s=this.list[i]; if(!s) return; kill(s); tween(s,{s:1},.18,'quadOut');
    if(s.t==='char'){ if(s.on){ Sound.play('charTap'); this.poke(); return; } for(const l of this.lists) for(const o of l) if(o.on===1||o._t){ o._t=0; tween(o,{on:0},.16); } s._t=1; tween(s,{on:1},.2); this.tag.hide=false; const [x,y]=this.pos(i); const T=this.tag; kill(T); T.s=1; tween(T,{a:0},.09).then(()=>{ T.x=x; T.y=y; tween(T,{a:1},.16,'quadOut'); }); this.swap(s.who); }
    else if(s.t==='empty'){ Sound.play('slotEmpty'); this.preview('sil'); } else if(s.t==='pet'){ Sound.play('slotEmpty'); }
    else if(s.t==='buy') this.buy(i); }
  preview(){ if(this.who==='sil') return; CHARS.sil={big:'ch_sil_big',bs:ST.k}; this.swap('sil'); }
  async buy(i){ if(this.buying) return; this.buying=true; Sound.play('purchase'); this.price.s=.86; tween(this.price,{s:1},.5,'elasticSoft'); this.hearts.s=.8; tween(this.hearts,{s:1},.6,'elasticSoft'); await wait(420);
    const L=this.list, b=L.splice(i,1)[0]; const n0=L.length; for(let k=0;k<10;k++) L.push({t:'empty',s:.5,a:0,on:0}); L.push(b); b.s=.6; b.a=0; for(let k=0;k<11;k++){ const s=L[n0+k]; s.s=1; tween(s,{a:1},.24,'quadOut',k*.03); }
    this.vy=0; this.auto=true; tween(this,{scroll:Math.min(405,this.maxS())},.7,'cubicOut',.12).then(()=>{ this.auto=false; }); this.buying=false; }
  async poke(){ const h=this.show; if(busyTw(h)) return; await tween(h,{sx:1.015,sy:.982},.1,'sineInOut'); tween(h,{sx:1,sy:1},.26,'sineInOut'); }
  slotAt(x,y){ if(x<1275||y<140||y>1015) return -1; return this.list.findIndex((s,i)=>{ const [a,b]=this.pos(i); return x>=a&&x<=a+302&&y+this.scroll>=b&&y+this.scroll<=b+364; }); }
  down(x,y){ this.downAt=[x,y]; this.moved=false; this.lastP=[x,y,performance.now()]; this.pressed=null; this.ps=-1; this.vy=0; this.sc=null; this.onChar=false; for(const b of [this.back,...this.tabs]) if(b.hit(x,y,2)){ this.pressed=b; press(b); return true; }
    if(x>1262){ this.sc={y,s:this.scroll}; this.ps=this.slotAt(x,y); const s=this.list[this.ps]; if(s){ kill(s); s.a=1; tween(s,{s:.97},.08); } return true; }
    if(Math.abs(x-ST.cx)<300&&y>190&&y<960) this.onChar=true; return true; }
  move(x,y){ const n=performance.now(),[,ly,lt]=this.lastP; this.lastP=[x,y,n]; if(!this.moved&&Math.hypot(x-this.downAt[0],y-this.downAt[1])>14){ this.moved=true; const s=this.list[this.ps]; if(s) tween(s,{s:1},.2); this.ps=-1; }
    if(this.sc&&this.moved){ const v=this.sc.s-(y-this.sc.y), m=this.maxS(); this.scroll=v<0?v*.3:v>m?m+(v-m)*.3:v; this.vy=lerp(this.vy,-(y-ly)/Math.max(1,n-lt)*1000,.5); } }
  up(x,y){ const b=this.pressed; this.pressed=null; if(b){ if(b.hit(x,y,3)&&!this.moved){ release(b,b.btn.opts); setTimeout(()=>b.btn.onTap(b),b===this.back?120:60); } else unpress(b); return; } this.sc=null; if(this.ps>=0){ this.tapSlot(this.ps); this.ps=-1; } else if(this.onChar&&!this.moved){ Sound.play('charTap'); this.poke(); } }
  wheel(dy){ this.scroll=clamp(this.scroll+dy,0,this.maxS()); }
  update(dt){ if(!this.sc&&!this.auto){ this.scroll+=this.vy*dt; this.vy*=Math.pow(.06,dt); const m=this.maxS(), c=clamp(this.scroll,0,m); if(c!==this.scroll){ this.scroll=lerp(this.scroll,c,damp(dt,.0005)); this.vy*=.6; } } const st=Math.floor(this.scroll/135); if(st!==this._st){ if(this._st!==undefined&&(this.sc||Math.abs(this.vy)>150)) Sound.play('scrollTick'); this._st=st; } }
  drawSlot(c,s,i){ const [x,y]=this.pos(i); if(y-this.scroll>1080||y-this.scroll<-420) return; c.save(); c.translate(x+151,y+182); c.scale(s.s,s.s); c.globalAlpha*=clamp(s.a,0,1); c.translate(-151,-182); const d=(k,dx,dy,o)=>{ const a=ASSETS[k]; c.save(); if(o) c.globalAlpha*=o; c.drawImage(G.imgs[k],dx,dy,a.w,a.h); c.restore(); };
    if(s.t==='char'||s.t==='pet'){ d('ch_normal_bg',-5,-5); if(s.on>.01) d('ch_using_bg',-129,-134,s.on); if(s.t==='char'){ const h=CHARS[s.who]; if(h.pet){ const a=ASSETS.ch_cat; d('ch_cat',151-a.w/2,192-a.h/2); } else d(h.slot,h.x,h.y); } else { const a=ASSETS.ch_cat; d('ch_cat',151-a.w/2,192-a.h/2,.22); } }
    else if(s.t==='empty') d('ch_empty',-5,-5);
    else { d('ch_buy_bg',-1,-7); blit(c,'ch_buy_hearts',15+148,11+142,{sx:this.hearts.s,sy:this.hearts.s}); d('ch_buy_x10',93,208); blit(c,'ch_buy_price',68+94,287+33,{sx:this.price.s,sy:this.price.s}); }
    c.restore(); }
  draw(c){ c.drawImage(G.imgs.ch_bg,0,0,W,H); const k=ST.k; { const a=ASSETS.ch_rays; blit(c,'ch_rays',ST.cx-46,640,{w:a.w*1.45,h:a.h*1.45,ax:.43,ay:.583,rot:Math.sin(G.t*.22)*.09,a:.85+.15*Math.sin(G.t*.9)}); }
    { const a=ASSETS.ch_podium, p=this.pod.s; c.save(); c.translate(ST.cx,1153); c.scale(1,p); c.drawImage(G.imgs.ch_podium,(a.x-580)*k-12,-(1052-a.y)*k,a.w*k,a.h*k); c.fillStyle='#79e4f6'; c.fillRect(1400-ST.cx,-157,W-1400,160); c.restore(); }
    const h=this.show, ch=CHARS[this.who]; if(this.prev&&this.prev.a>.01){ const o=CHARS[this.prev.who]; blit(c,o.big,ST.cx,ST.feet,{ay:1,sx:o.bs,sy:o.bs,a:this.prev.a}); } if(ch&&h.a>.01){ const br=Math.sin(G.t*2.1); shadow(c,ST.cx,ST.feet-6,120*(1+h.oy/600),17*(1+h.oy/600),.2*h.a); blit(c,ch.big,ST.cx,ST.feet+h.oy,{ay:1,sx:ch.bs*h.sx*(1-.004*br),sy:ch.bs*h.sy*(1+.008*br),a:h.a}); }
    this.back.draw(c);
    const dx=this.panel.dx; c.save(); c.translate(dx,0); this.tabs.forEach((t,i)=>{ const im=t.img; if(i===this.tab) t.img=this.tabSel[i]; t.draw(c); t.img=im; });
    c.drawImage(G.imgs.ch_panel,ASSETS.ch_panel.x,ASSETS.ch_panel.y,ASSETS.ch_panel.w,ASSETS.ch_panel.h);
    c.save(); c.beginPath(); roundRect(c,1262,134,1100,887,28); c.clip(); c.translate(0,-this.scroll); this.list.forEach((s,i)=>this.drawSlot(c,s,i));
    const T=this.tag; if(!T.hide&&T.s>.01) { const a=ASSETS.ch_using_tag; c.save(); c.globalAlpha*=clamp(T.a,0,1); c.translate(T.x-4+44,T.y-31+45); c.scale(T.s,T.s); c.drawImage(G.imgs.ch_using_tag,-44,-45,a.w,a.h); c.restore(); }
    c.restore(); c.restore(); }
}

// ================================================================= BUILDER MODE INSIDE A HOUSE (UI_builder_update.psd)
const RW=7069, CAT_Y=[144,292,443,591,734,882], CAT_K=['window_paint','bed_sofa','table','shelf','wardrobe','bathroom'];
const WALLS=['#ffffff','#9fdcc8','#a9cdf5','#f7b8c6','#ffd98a','#cdb8f2','#b9d98f','#f2b48c','#9aa7bd'], FLOORS=['#ffffff','#c99a7a','#a77f6e','#f0c9a0','#9fb0c8','#c6a6d8','#8fb79b','#7b6a66'];
const P=(id,kind,mat)=>({id,key:'it_'+id,kind,mat});
const CATALOG=[ [ [0,1,2,3,4,5,6,7].map(i=>P('win'+i,'wall','placeGlass')), WALLS.map(c=>({paint:'wall',col:c})), FLOORS.map(c=>({paint:'floor',col:c})) ],
  [ [...['blue','red','yellow','green','pink'].map(c=>P('sofa_'+c,'floor','placeSoft')),P('bed_pink','floor','placeSoft'),...['blue','pink','mint'].map(c=>P('chair_'+c,'floor','placeWood'))] ],
  [ ['white','mint','rose','sun'].map(c=>P('table_'+c,'floor','placeWood')) ], [ ['oak','walnut','white'].map(c=>P('shelf_'+c,'wall','placeWood')) ], [ ['cream','mint','lilac'].map(c=>P('ward_'+c,'floor','placeWood')) ], [ ['white','pink','mint'].map(c=>P('bath_'+c,'floor','placeCeramic')) ] ];
const GLIDE=t=>{ const c=.9; return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2); }, SPRING=t=>{ const c=2.6; return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2); };
class BuilderScene extends Scene{
  constructor(opt={}){ super(); this.bg='#f3e3d3'; this.opt=opt; this.camX=3960; this.vx=0; this.pn={dx:940}; this.open=true; this.cat=0; this.sub=0; this.catA=[1,0,0,0,0,0].map(a=>({a,s:1})); this.subA=[{a:1},{a:0},{a:0}]; this.subB=[0,1,2].map(i=>({sub:i,sx:1,sy:1})); this.ghost=null; this.ck={s:1}; this.scroll=0; this.vs=0; this.tr={k:0,open:0}; this.sel=null; this.drag=null;
    this.items=(G.roomItems||[{key:'it_chair_blue',kind:'floor',mat:'placeWood',x:4773,y:905}]).map(o=>this.mk(o)); this.paint=G.roomPaint||{wall:{col:null},floor:{col:null}}; G.roomPaint=this.paint; for(const k in this.paint) this.paint[k].k=1;
    const B=(k,fn,o)=>{ const s=new Sprite(k); s.btn={onTap:fn,opts:o}; return s; };
    this.ok=B('bd_ok',()=>this.finish(),{kind:'ui',sfx:['done']}); this.side=[B('bd_furniture',()=>{ if(!this.open) this.toggle(); },{kind:'ui'}),B('bd_clothes',()=>{},{kind:'ui',extraSfx:['rustle']}),B('bd_world',()=>{},{kind:'ui',extraSfx:['hum']})]; this.tog=B('bd_toggle_bg',()=>this.toggle(),{kind:'ui',sfx:['press']}); this.arrow={r:0};
    this.cats=CAT_K.map((k,i)=>{ const s=B('bd_cat_'+k,()=>this.setCat(i),{kind:'tile'}); s.hx=[1200,CAT_Y[i],138,132]; return s; }); this.cells=[]; this.build(); }
  mk(o){ const a=ASSETS[o.key]; return Object.assign({ox:0,oy:0,sx:1,sy:1,rot:0,glow:0,lift:0,w:a.w,h:a.h},o); }
  enter(){ Sound.music('shop'); }
  exit(){ G.roomItems=this.items.map(({key,kind,mat,x,y})=>({key,kind,mat,x,y})); }
  afterIn(){ Sound.play('panelOpen'); tween(this.pn,{dx:0},.48,'backOut'); [this.ok,...this.side].forEach((b,i)=>popIn(b,.22+i*.06,false)); this.reveal(.28); }
  finish(){ goTo(()=>new MapEditScene({cam:this.opt.cam,select:this.opt.house})); }
  // ---- panel
  toggle(){ this.open=!this.open; Sound.play(this.open?'drawerOut':'drawerIn'); kill(this.pn); tween(this.pn,{dx:this.open?0:893},this.open?.42:.32,this.open?'backOut':'cubicOut'); tween(this.arrow,{r:this.open?0:Math.PI},.3,'backOut'); }
  // the selected state fades in on the tapped button itself; nothing travels between buttons
  setCat(i){ Sound.play('listSoft'); if(this.cat===i) return; tween(this.catA[this.cat],{a:0},.14,'quadOut'); this.cat=i; this.sub=0; tween(this.catA[i],{a:1},.14,'quadOut'); this.subA.forEach((o,k)=>{ kill(o); o.a=k?0:1; }); this.swapList();
    this.subB.forEach((b,k)=>{ kill(b); b.sx=b.sy=.72; tween(b,{sx:1,sy:1},.42,SPRING,.04+k*.035); }); }
  setSub(i){ Sound.play('listSoft'); if(this.sub===i) return; tween(this.subA[this.sub],{a:0},.12,'quadOut'); this.sub=i; tween(this.subA[i],{a:1},.12,'quadOut'); this.swapList(); }
  // icon feedback: squash on touch, spring on release (same feel as the round buttons); the white plate stays still
  iconDown(o){ kill(o); tween(o,{sx:.9,sy:.82},.08,'quadOut'); }
  async iconUp(o,k=1){ kill(o); await tween(o,{sx:1+.2*k,sy:1+.25*k},.1,'quadOut'); await tween(o,{sx:1-.05*k,sy:1-.07*k},.09,'sineInOut'); tween(o,{sx:1,sy:1},.55,'elasticSoft'); }
  swapList(){ const g={cells:this.cells,scroll:this.scroll,a:1}; this.ghost=g; tween(g,{a:0},.1,'quadOut').then(()=>{ if(this.ghost===g) this.ghost=null; }); this.build(); this.reveal(.05); }
  subX(i){ return [1439,1602,1774][i]; }
  build(){ this.scroll=0; this.vs=0; this.cells=CATALOG[this.cat][this.sub].map((d,i)=>({d,cx:1487+(i%3)*216,cy:392+((i/3)|0)*192,s:1,a:1,dy:0})); }
  maxS(){ return Math.max(0,Math.ceil(this.cells.length/3)*192-700); }
  // list: a soft wave from the top-left, each item glides up 18 px and settles with a hint of overshoot; silent
  reveal(d){ this.cells.forEach((s,i)=>{ kill(s); s.a=0; s.dy=18; s.s=.92; const t=d+((i%3)+((i/3)|0))*.032; tween(s,{a:1},.16,'quadOut',t); tween(s,{dy:0,s:1},.4,GLIDE,t); }); }
  // ---- painting
  applyPaint(d){ const p=this.paint[d.paint]; if((p.col||'#ffffff')===d.col) { Sound.play('blocked'); return; } Sound.play(d.paint==='wall'?'paint':'floorLay'); if(this.camX<3000||this.camX>5300) { this.glide=3960; } p.old=p.col; p.col=d.col; kill(this.ck); this.ck.s=0; tween(this.ck,{s:1},.36,'backOut',.04); p.k=0; p.cv=null; kill(p); tween(p,{k:1},d.paint==='wall'?.75:.5,'sineInOut'); }
  tinted(kind,col){ const key=kind+col; this.tc=this.tc||{}; if(this.tc[key]) return this.tc[key]; const a=ASSETS['bd_mask_'+kind], c=document.createElement('canvas'); c.width=a.w/2; c.height=a.h/2; const x=c.getContext('2d'); x.drawImage(G.imgs['bd_mask_'+kind],0,0,c.width,c.height); x.globalCompositeOperation='source-in'; x.fillStyle=col; x.fillRect(0,0,c.width,c.height); return this.tc[key]=c; }
  drawPaint(c,kind){ const p=this.paint[kind], a=ASSETS['bd_mask_'+kind]; const one=(col,x0,x1)=>{ if(!col||col==='#ffffff'||x1<=x0) return; const v0=Math.max(x0,this.camX), v1=Math.min(x1,this.camX+W); if(v1<=v0) return; const im=this.tinted(kind,col); c.globalCompositeOperation='multiply'; c.drawImage(im,(v0-a.x)/2,0,(v1-v0)/2,im.height,v0-this.camX,a.y,v1-v0,a.h); c.globalCompositeOperation='source-over'; };
    const L=a.x,R=a.x+a.w; if(p.k>=1) one(p.col,L,R); else { const s=Math.max(L,this.camX), e=Math.min(R,this.camX+W), m=s+(e-s)*p.k; one(p.col,L,m); one(p.old,m,R); } }
  // ---- items
  hitItem(it,x,y){ const lx=x+this.camX-it.x-it.ox+it.w/2, ly=y-it.y-it.oy+it.h; if(lx<-6||ly<-6||lx>it.w+6||ly>it.h+6) return false; const m=G.masks[it.key]; if(!m) return true; for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++){ const X=(lx/4|0)+dx,Y=(ly/4|0)+dy; if(X<0||Y<0||X>=m.mw||Y>=m.mh) continue; const i=Y*m.mw+X; if((m.u[i>>3]>>(7-(i&7)))&1) return true; } return false; }
  sorted(){ return this.items.slice().sort((a,b)=>(a.kind==='wall'?0:1)-(b.kind==='wall'?0:1)||a.y-b.y); }
  itemAt(x,y){ const L=this.sorted(); for(let i=L.length-1;i>=0;i--) if(!L[i].dying&&this.hitItem(L[i],x,y)) return L[i]; return null; }
  select(it){ if(this.sel&&this.sel!==it) tween(this.sel,{glow:0},.12); this.sel=it; if(it) tween(it,{glow:1},.12); }
  startDrag(it,x,y,fresh){ this.drag={it,gx:fresh?0:x+this.camX-it.x,gy:fresh?-it.h*.45:y-it.y,x,y,vx:0,fresh}; this.select(it); kill(it); it.glow=1; tween(it,{lift:1,sx:1.08,sy:1.08},.18,'backOut'); Sound.play('lift'); if(!fresh||true) tween(this.tr,{k:1},.28,'backOut'); this.items.splice(this.items.indexOf(it),1); this.items.push(it); }
  spawn(d,x,y,scale){ const it=this.mk({key:d.key,kind:d.kind,mat:d.mat,x:x+this.camX,y:y+ASSETS[d.key].h*.45}); it.sx=it.sy=scale; this.items.push(it); return it; }
  settle(it){ const wy=it.y+it.oy, wx=clamp(it.x+it.ox,it.w*.4,RW-it.w*.4); const ty=it.kind==='floor'?clamp(wy,800,1128):clamp(wy,it.h+24,660); it.x=wx; it.ox=0; it.oy=wy-ty; it.y=ty; return ty; }
  async drop(it){ this.settle(it); kill(it); tween(it,{rot:0,lift:0},.14); if(it.kind==='floor'){ const h=Math.abs(it.oy), t=clamp(Math.sqrt(h/2600),.07,.3); tween(it,{sx:.96,sy:1.06},t); await tween(it,{oy:0},t,'quadIn'); Sound.play(it.mat); const k=clamp(.07+h/2600,.07,.17); await tween(it,{sx:1+k,sy:1-k},.07,'quadOut'); await tween(it,{sx:1-k*.35,sy:1+k*.4},.1); tween(it,{sx:1,sy:1},.4,'elasticSoft'); }
    else { tween(it,{oy:0},.1); await tween(it,{sx:.94,sy:.94},.09,'quadIn'); Sound.play(it.mat); tween(it,{sx:1,sy:1},.42,'elasticSoft'); }
    setTimeout(()=>{ if(this.sel===it&&!this.drag) this.select(null); },1400); }
  async remove(it){ it.dying=true; if(this.sel===it) this.sel=null; kill(it); await tween(it,{ox:94+this.camX-it.x,oy:235-it.y,sx:.06,sy:.06,rot:.5,glow:0},.2,'quadIn'); this.items.splice(this.items.indexOf(it),1); Sound.play('trashDelete'); kill(this.tr); this.tr.b=1; await tween(this.tr,{k:1.14},.07); await tween(this.tr,{k:1},.12); await wait(150); this.tr.open=0; Sound.play('trashClose'); await tween(this.tr,{k:1.05},.05); await tween(this.tr,{k:1},.08); tween(this.tr,{k:0},.2,'backIn',.12); }
  overTrash(x,y){ return Math.hypot(x-95,y-215)<150; }
  // ---- input
  down(x,y){ this.downAt=[x,y]; this.moved=false; this.lastP=[x,y,performance.now()]; this.pressed=null; this.pc=null; this.cand=null; this.pan=null; this.bs=null; this.vx=0; this.vs=0; this.glide=null; const px=x-this.pn.dx;
    for(const b of [this.ok,...this.side,this.tog]) if(b.hit(px,y,2)){ this.pressed=b; press(b); return true; }
    if(px>1160){ if(px>1366&&y>285){ this.bs={y,s:this.scroll}; const c=this.cells.find(c=>Math.abs(px-c.cx)<104&&Math.abs(y+this.scroll-c.cy)<92); if(c){ this.pc=c; kill(c); c.a=1; c.dy=0; tween(c,{s:.92},.09,'quadOut'); } return true; }
      if(px>1366&&y>140&&this.cat===0){ for(let i=0;i<3;i++) if(Math.abs(px-this.subX(i))<76){ this.pressed=this.subB[i]; this.iconDown(this.subB[i]); return true; } }
      for(const s of this.cats){ const [a,b,w,h]=s.hx; if(px>=a&&px<=a+w&&y>=b&&y<=b+h){ this.pressed=s; this.iconDown(s); return true; } } return true; }
    const it=this.itemAt(x,y); if(it){ this.cand=it; kill(it); it.oy=0; it.rot=0; tween(it,{sx:1.03,sy:.95},.08); Sound.play('press'); return true; }
    this.pan={x,cam:this.camX}; return true; }
  move(x,y){ const n=performance.now(),[lx,ly,lt]=this.lastP, dtp=Math.max(1,n-lt); this.lastP=[x,y,n]; const dx=x-this.downAt[0], dy=y-this.downAt[1];
    if(!this.moved&&Math.hypot(dx,dy)>14){ this.moved=true; if(this.cand){ this.startDrag(this.cand,x,y); this.cand=null; }
      else if(this.pc){ const c=this.pc; this.pc=null; tween(c,{s:1},.25,'backOut'); if(!c.d.paint&&(Math.abs(dx)>Math.abs(dy)*.8||this.maxS()<=0)){ this.bs=null; const it=this.spawn(c.d,x,y,.5); this.startDrag(it,x,y,true); } } }
    if(this.drag){ const D=this.drag; D.x=x; D.y=y; D.vx=lerp(D.vx,(x-lx)/dtp*1000,.4); if(this.open&&x<1150&&!D.hid){ D.hid=true; tween(this.pn,{dx:893},.3,'cubicOut'); } const o=this.overTrash(x,y); if(o!==!!D.o){ D.o=o; this.tr.open=o?1:0; Sound.play(o?'trashOpen':'trashClose'); tween(D.it,{sx:o?.5:1.08,sy:o?.5:1.08},.16,'backOut'); } return; }
    if(this.bs&&this.moved){ const v=this.bs.s-(y-this.bs.y), m=this.maxS(); this.scroll=v<0?v*.3:v>m?m+(v-m)*.3:v; this.vs=lerp(this.vs,-(y-ly)/dtp*1000,.5); }
    if(this.pan){ const c=this.pan.cam-dx, m=RW-W; this.camX=c<0?c*.35:c>m?m+(c-m)*.35:c; this.vx=lerp(this.vx,-(x-lx)/dtp*1000,.5); } }
  up(x,y){ const px=x-this.pn.dx, b=this.pressed; this.pressed=null; this.bs=null; if(b&&(b.hx||b.sub!==undefined)){ if(this.moved){ kill(b); tween(b,{sx:1,sy:1},.2,'quadOut'); return; } if(b.hx) b.btn.onTap(b); else this.setSub(b.sub); this.iconUp(b,b.hx?1:.85); return; } if(b){ const cat=false; if(!this.moved){ release(b,b.btn.opts); setTimeout(()=>b.btn.onTap(b),cat?30:130); } else unpress(b); return; }
    if(this.drag){ const D=this.drag; this.drag=null; if(D.hid&&this.open) tween(this.pn,{dx:0},.42,'backOut',.25); if(D.o){ this.remove(D.it); return; } if(this.open&&!D.hid&&px>1160){ const it=D.it; it.dying=true; this.sel=null; Sound.play('popupClose'); tween(this.tr,{k:0},.2,'backIn'); tween(it,{sx:0,sy:0,glow:0},.16,'quadIn').then(()=>this.items.splice(this.items.indexOf(it),1)); return; } tween(this.tr,{k:0},.22,'backIn',.1); this.drop(D.it); return; }
    if(this.pc){ const c=this.pc; this.pc=null; kill(c); tween(c,{s:1.06},.09,'quadOut').then(()=>tween(c,{s:1},.45,'elasticSoft')); if(c.d.paint) this.applyPaint(c.d); else { Sound.play('lift'); const it=this.spawn(c.d,c.cx+this.pn.dx,c.cy-this.scroll,.4); it.lift=1; const tx=this.camX+rnd(420,760)-it.x, ty=(it.kind==='floor'?760:460)-it.y; tween(it,{sx:1.05,sy:1.05},.3,'quadOut'); tween(it,{ox:tx},.34,'sineInOut'); tween(it,{oy:ty},.34,'quadOut').then(()=>this.drop(it)); } return; }
    if(this.cand){ const it=this.cand; this.cand=null; kill(it); (async()=>{ await tween(it,{sx:.97,sy:1.05},.09); tween(it,{sx:1,sy:1},.42,'elasticSoft'); })(); if(this.sel===it) this.select(null); else { this.select(it); Sound.play('pop'); } return; }
    if(this.pan){ this.pan=null; if(!this.moved) this.select(null); } }
  wheel(dy,dx){ this.camX=clamp(this.camX+(Math.abs(dx)>Math.abs(dy)?dx:dy),0,RW-W); }
  update(dt){ if(this.glide!=null){ this.camX=lerp(this.camX,this.glide,damp(dt,.003)); if(Math.abs(this.camX-this.glide)<2) this.glide=null; }
    if(!this.pan){ this.camX+=this.vx*dt; this.vx*=Math.pow(.06,dt); const c=clamp(this.camX,0,RW-W); if(c!==this.camX){ this.camX=lerp(this.camX,c,damp(dt,.0005)); this.vx*=.5; } }
    if(!this.bs){ this.scroll+=this.vs*dt; this.vs*=Math.pow(.06,dt); const c=clamp(this.scroll,0,this.maxS()); if(c!==this.scroll) this.scroll=lerp(this.scroll,c,damp(dt,.0005)); }
    if(this.drag){ const D=this.drag,it=D.it,e=damp(dt,.00005); if(D.hid||!D.fresh){ if(D.x<70&&!D.o) this.camX=clamp(this.camX-600*dt,0,RW-W); if(D.x>W-60&&D.hid) this.camX=clamp(this.camX+600*dt,0,RW-W); } it.ox=lerp(it.ox,D.x+this.camX-D.gx-it.x,e); it.oy=lerp(it.oy,D.y-D.gy-20-it.y,e); it.rot=lerp(it.rot,clamp(D.vx*.0002,-.2,.2),damp(dt,.002)); D.vx*=Math.pow(.05,dt); } }
  drawItem(c,it){ const x=it.x+it.ox-this.camX, y=it.y+it.oy; if(x<-700||x>W+700) return; if(it.kind==='floor'){ const g=it.lift>.02?clamp(it.y+it.oy+20*it.lift,800,1128):it.y; const f=clamp(1-(g-y)/700,.35,1); shadow(c,x,Math.max(g,it.y>g?g:g)-3,it.w*.44*f*Math.min(1,it.sx),13*f,.17*f); }
    c.save(); c.translate(x,y); c.rotate(it.rot); c.translate(0,-it.h*(it.kind==='wall'?.5:0)); c.scale(it.sx,it.sy); c.translate(0,it.h*(it.kind==='wall'?.5:0)); if(it.glow>.01){ const O=outlineOf(it.key,6); c.save(); c.globalAlpha=it.glow; c.drawImage(O.c,-it.w/2-O.p,-it.h-O.p); c.restore(); } c.drawImage(G.imgs[it.key],-it.w/2,-it.h,it.w,it.h); c.restore(); }
  drawCell(c,s){ const y=s.cy-this.scroll; if(y<160||y>1130) return; c.save(); c.translate(s.cx,y+s.dy); c.scale(s.s,s.s); c.globalAlpha*=clamp(s.a,0,1); const d=s.d;
    if(d.paint){ const cur=(this.paint[d.paint].col||'#ffffff')===d.col; c.lineWidth=cur?9:5; c.strokeStyle=cur?'#3fc52f':'#22344a'; c.fillStyle=d.col; roundRect(c,-82,-64,164,128,22);
      if(d.paint==='floor'){ c.save(); c.fillStyle='#dc9a68'; c.fill(); c.clip(); c.strokeStyle='rgba(120,62,30,.55)'; c.lineWidth=3; for(let i=-1;i<3;i++){ const yy=-64+43*(i+1); c.beginPath(); c.moveTo(-82,yy); c.lineTo(82,yy); c.stroke(); c.beginPath(); const xx=-40+((i+1)%2)*70; c.moveTo(xx,yy); c.lineTo(xx,yy+43); c.stroke(); } c.globalCompositeOperation='multiply'; c.fillStyle=d.col; c.fillRect(-82,-64,164,128); c.restore(); } else c.fill();
      roundRect(c,-82,-64,164,128,22); c.stroke(); if(cur){ c.translate(70,-54); c.scale(this.ck.s,this.ck.s); c.translate(-70,54); c.fillStyle='#3fc52f'; c.beginPath(); c.arc(70,-54,20,0,7); c.fill(); c.strokeStyle='#fff'; c.lineWidth=6; c.lineCap='round'; c.beginPath(); c.moveTo(61,-54); c.lineTo(68,-46); c.lineTo(80,-61); c.stroke(); } }
    else { const a=ASSETS[d.key], k=Math.min(178/a.w,150/a.h,1); c.drawImage(G.imgs[d.key],-a.w*k/2,-a.h*k/2,a.w*k,a.h*k); } c.restore(); }
  draw(c){ const v=clamp(this.camX,0,RW-W); c.fillStyle='#e9d6c6'; c.fillRect(0,0,W,H); c.drawImage(G.imgs.bd_room,v,0,W,1153,v-this.camX,0,W,1153); this.drawPaint(c,'wall'); this.drawPaint(c,'floor');
    const dg=this.drag&&this.drag.it; for(const it of this.sorted()) if(it!==dg) this.drawItem(c,it);
    if(this.tr.k>.01){ const k=this.tr.k; blit(c,this.tr.open?'bd_trash_open':'bd_trash_closed',95,292,{ay:1,sx:k*(this.tr.open?1.15:1),sy:k*(this.tr.open?1.15:1)}); }
    const fly=this.drag&&this.drag.fresh&&!this.drag.hid; if(dg&&!fly) this.drawItem(c,dg);
    c.save(); c.translate(this.pn.dx,0); const D=(k)=>{ const a=ASSETS[k]; c.drawImage(G.imgs[k],a.x,a.y,a.w,a.h); };
    this.tog.draw(c); { const a=ASSETS.bd_toggle_icon; blit(c,'bd_toggle_icon',a.x+a.w/2,a.y+a.h/2,{rot:this.arrow.r,sx:this.tog.sx,sy:this.tog.sy}); }
    D('bd_panel'); { const a=ASSETS.bd_cat_btn; for(const y of CAT_Y) c.drawImage(G.imgs.bd_cat_btn,a.x,y-4,a.w,a.h); CAT_Y.forEach((y,i)=>{ const q=this.catA[i].a; if(q>.01){ c.save(); c.globalAlpha=q; c.drawImage(G.imgs.bd_cat_sel,ASSETS.bd_cat_sel.x,y-3); c.restore(); } }); } for(const s of this.cats) s.draw(c);
    D('bd_board'); { const a=ASSETS.bd_board_tab; this.subA.forEach((o,i)=>{ if(o.a>.01){ c.save(); c.globalAlpha=o.a; c.beginPath(); c.rect(1300,130,900,146); if(i===0) c.rect(1300,275,130,44); c.clip(); c.drawImage(G.imgs.bd_board_tab,this.subX(i)-75,a.y,a.w,a.h); c.restore(); } }); }
    if(this.cat===0) for(let i=0;i<3;i++){ const a=ASSETS['bd_tab_'+i], b=this.subB[i]; blit(c,'bd_tab_'+i,a.x+a.w/2,a.y+a.h/2,{sx:b.sx,sy:b.sy}); } else { const k='bd_cat_'+CAT_K[this.cat], a=ASSETS[k], q=Math.min(100/a.w,88/a.h), b=this.subB[0]; blit(c,k,1439,210,{w:a.w*q,h:a.h*q,sx:b.sx,sy:b.sy}); }
    c.save(); c.beginPath(); c.rect(1371,284,800,722); c.clip(); if(this.ghost){ const z=this.scroll; this.scroll=this.ghost.scroll; c.save(); c.globalAlpha*=this.ghost.a; for(const s of this.ghost.cells) this.drawCell(c,s); c.restore(); this.scroll=z; } for(const s of this.cells) this.drawCell(c,s); c.restore();
    this.ok.draw(c); for(const b of this.side) b.draw(c); c.restore(); if(dg&&fly) this.drawItem(c,dg); }
}
