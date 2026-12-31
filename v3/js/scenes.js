// Scenes: Title, Map (+ Phone quick menu), Ingame (grocery), Index (shop)
function spineTitle(){ const D=SPINE_DATA.title; return new Spine.SpinePlayer(new Spine.SkeletonData(D.json,D.atlas,G.imgs.__title)); }
function placeAt(spr,x,y){ spr.x=x; spr.y=y; spr.px=x+spr.w/2; spr.py=y+spr.h/2; return spr; }
async function popIn(spr,delay=0,snd=true,i=0){ spr.alpha=0; const bs=spr.bs||1; spr.sx=spr.sy=0.2*bs; await wait(delay*1000); spr.alpha=1; if(snd) Sound.play('tick',i); tween(spr,{sx:bs,sy:bs},0.5,'backOut'); }

// =====================================================================  TITLE
class TitleScene extends Scene{
  constructor(opt={}){ super(); this.bg='#86cdf9'; this.fromBack=!!opt.fromBack;
    this.sky=this.add(new Sprite('tt_sky')); this.sp=spineTitle(); const sk=this.sp.sk; sk.x=1024; sk.y=582; sk.scale=1;
    this.bPlay=new Sprite('tt_button_play'); this.bIndex=new Sprite('tt_button_index'); this.bSet=new Sprite('tt_settings'); this.bFr=new Sprite('tt_button_playwithfriend');
    this.btns=[this.bIndex,this.bPlay,this.bFr,this.bSet];
    this.button(this.bPlay,()=>this.play(),{kind:'primary',sfx:['playPress'],delay:60});
    this.button(this.bIndex,()=>goTo(()=>new IndexScene({back:'title'})),{kind:'ui'});
    this.button(this.bSet,()=>{},{kind:'ui',sfx:['bloop',1.4]});
    this.button(this.bFr,()=>{ if(G.juice){ Sound.play('giggle',1.2); } },{kind:'ui'});
    this.btnsShown=false; this.leaving=false; this.sparkT=0; }
  enter(){ this.sp.onEvent=n=>this.onEv(n); for(const b of this.btns){ b.alpha=0; b.btn.disabled=true; }
    if(this.fromBack){ this.sp.play('idle',true); Sound.music('title'); setTimeout(()=>this.showButtons(),G.juice?200:0); }
    else { this.sp.play('appear',false).then('idle',true); G.onAnyTap=()=>this.skip(); }
    Sound.amb(null); }
  skip(){ if(this.btnsShown) return; if(this.sp.anim==='appear' && this.sp.time<4.9){ this.sp.time=4.9; } }
  onEv(n){ const J=G.juice;
    if(n==='box_sound') Sound.play('knock');
    else if(n==='bang'){ Sound.play('bang'); if(J){ G.shake=7; } }
    else if(n==='explosion'){ Sound.play('explosion'); if(J){ G.shake=12; } setTimeout(()=>this.showButtons(),J?450:1400); }
    else if(n==='music_start') Sound.music('title'); }
  showButtons(){ if(this.btnsShown) return; this.btnsShown=true; G.onAnyTap=null;
    this.btns.forEach((b,i)=>{ b.btn.disabled=false; if(G.juice) popIn(b,0.08*i,true,i); else { b.alpha=1; b.sx=b.sy=1; } }); }
  async play(){ if(this.leaving) return; this.leaving=true; for(const b of this.btns) b.btn.disabled=true;
    this.sp.play('end',false);
    if(G.juice){ Sound.play('whoosh',true,0.5,0.3); this.btns.forEach((b,i)=>{ if(b!==this.bPlay) tween(b,{sx:0,sy:0,alpha:0},0.3,'backIn',0.04*i); }); await wait(150); tween(this.bPlay,{sx:1.5,sy:1.5,alpha:0},0.35,'backIn'); await wait(650); }
    else { for(const b of this.btns) b.alpha=0; await wait(1500); }
    goTo(()=>new MapScene()); }
  update(dt){ this.sp.update(dt);
    if(G.juice && this.btnsShown && !this.leaving){ const b=this.bPlay; if(!this._inv&&G.t-(G.lastInput||0)>6&&!TW.some(t=>t.o===b)){ this._inv=true; tween(b,{sx:1.1,sy:.92},.1,'quadOut').then(()=>tween(b,{sx:1,sy:1},.55,'backOut')); }   /* one invitation, no endless pulse */
 } }
  draw(c){ this.sky.draw(c); this.sp.draw(c); for(const b of this.btns) b.draw(c); }
  idleButtons(){ return this.btnsShown&&!this.leaving?this.btns.filter(b=>b!==this.bPlay):[]; }
  onJuice(){ if(this.btnsShown) for(const b of this.btns){ b.alpha=1; b.sx=b.sy=1; } }
}

// =====================================================================  MAP + PHONE
const HOUSE_NOTES=[72,74,76,79,81,84];
class MapScene extends Scene{
  constructor(){ super(); this.bg='#5cc3f6';
    this.sea=this.add(new Sprite('map_sea')); this.wave=this.add(new Sprite('map_wave')); this.city=this.add(new Sprite('map_city'));
    this.houses=['bld_Bldg_03','bld_Bldg_06_copy','bld_Bldg_01','bld_Bldg_05','bld_Bldg_11','bld_Bldg_15'].map((k,i)=>{ const a=ASSETS[k]; const s=new Sprite(k,{px:a.x+a.w/2,py:a.y+a.h-6}); s.idx=i; s.ph=rnd(0,6);
      this.button(s,()=>this.enterHouse(s),{custom:b=>this.houseJump(b),pressFn:b=>this.housePress(b)}); return s; });
    this.ui=[];
    this.bar=this.add(new Sprite('map_bar')); this.ui.push(this.bar);
    const U=(k,fn,o)=>{ const s=new Sprite(k); this.button(s,fn,o); this.ui.push(s); return s; };
    this.bIndex=U('btn_index',()=>goTo(()=>new IndexScene({back:'map'})),{kind:'ui'});
    this.bChar=U('btn_character',()=>fadeTo(()=>new CharacterScene()),{kind:'ui'});
    this.bFr=U('btn_friends',()=>{},{kind:'ui',extraSfx:['hum']});
    this.bStore=U('btn_store',()=>{},{kind:'ui',sfx:['coin']});
    this.bBack=U('btn_back',()=>goTo(()=>new TitleScene({fromBack:true})),{kind:'ui',sfx:['bloop',0.8]});
    this.bAvatar=U('btn_avatar',()=>this.openPhone(),{kind:'ui',sfx:['slide',true]});
    this.bBuild=U('btn_build',()=>fadeTo(()=>new MapEditScene(),1.12),{kind:'ui',sfx:['modeOpen']});
    // phone
    this.ph={open:false,dim:0,dx:760,anim:false};
    this.pFrame=new Sprite('phone_frame'); this.pClose=new Sprite('phone_close');
    this.tiles=['tile_profile','tile_multiplay','tile_day_night','tile_weather','tile_settings'].map(k=>new Sprite(k));
    this.phoneBtns=[this.pClose,...this.tiles];
    const tf={tile_profile:()=>Sound.play('giggle',1.15), tile_multiplay:()=>Sound.play('hum'), tile_day_night:()=>this.toggleNight(), tile_weather:()=>this.toggleSnow(), tile_settings:()=>{}};
    for(const t of this.tiles){ t.btn={onTap:tf[t.key],opts:{kind:'tile'}}; }
    this.pClose.btn={onTap:()=>this.closePhone(),opts:{kind:'ui',sfx:['slide',false]}};
    this.nightA=G.night?1:0; this.hopT=3; }
  enter(){ Sound.music('map'); Sound.amb(null); }
  idleButtons(){ return this.ph.open?this.tiles:this.ui.filter(u=>u!==this.bar); }
  afterIn(){ if(!G.juice) return; this.houses.forEach((h,i)=>{ setTimeout(()=>{ h.sy=0.75; h.sx=1.12; tween(h,{sx:1,sy:1},0.6,'elasticSoft'); },i*70); });
    this.ui.forEach((u,i)=>{ if(u!==this.bar) popIn(u,0.25+i*0.05,false); }); }
  async houseBounce(h,a=1){ const B=[[1.05,0.91,0.12,'quadOut'],[0.97,1.07,0.15,'sineInOut'],[1.02,0.97,0.13,'sineInOut'],[0.995,1.01,0.11,'sineInOut'],[1,1,0.1,'quadOut']];
    for(const [sx,sy,d,e] of B){ if(this.pressed===h) return; await tween(h,{sx:1+(sx-1)*a,sy:1+(sy-1)*a},d*(0.9+0.2*Math.random()),e); } }
  housePress(b){ if(!G.juice){ b.sx=b.sy=0.97; return; } kill(b); tween(b,{sx:1.14,sy:0.8,oy:0},0.09,'quadOut'); Sound.play('press'); }
  async houseJump(b){ const i=b.idx;
    if(!G.juice){ b.sx=b.sy=1; Sound.play('click'); return; }
    kill(b); Sound.play('boing',0.85+i*0.06); Sound.play('note',HOUSE_NOTES[i]);
    await tween(b,{sx:0.84,sy:1.26,oy:-58},0.15,'quadOut'); await tween(b,{sx:1,sy:1,oy:0},0.12,'quadIn');
    Sound.play('thud',0.8); G.shake=4;
    await tween(b,{sx:1.22,sy:0.78},0.07,'quadOut'); await tween(b,{sx:1,sy:1},0.5,'elasticSoft'); }
  enterHouse(b){ setTimeout(()=>goTo(()=>new IngameScene()),G.juice?380:0); }
  // ---- phone
  async openPhone(){ if(this.ph.open||this.ph.anim) return; this.ph.open=true; this.ph.anim=true; const J=G.juice;
    if(J){ tween(this.ph,{dim:0.5},0.25); this.tiles.forEach(t=>{ t.sx=t.sy=0; t.alpha=1; }); this.pClose.sx=this.pClose.sy=1;
      await tween(this.ph,{dx:0},0.5,'backOut'); this.tiles.forEach((t,i)=>{ setTimeout(()=>{ Sound.play('tick',i); tween(t,{sx:1,sy:1},0.42,'backOut'); },i*55); }); await wait(300); }
    else { Sound.play('click'); this.ph.dim=0.5; this.tiles.forEach(t=>{ t.sx=t.sy=1; }); await tween(this.ph,{dx:0},0.3,'linear'); }
    this.ph.anim=false; }
  async closePhone(){ if(!this.ph.open||this.ph.anim) return; this.ph.anim=true; const J=G.juice;
    if(J){ tween(this.ph,{dim:0},0.3,'quadIn',0.1); await tween(this.ph,{dx:780},0.38,'backIn'); } else { this.ph.dim=0; await tween(this.ph,{dx:780},0.3,'linear'); }
    this.ph.open=false; this.ph.anim=false; }
  toggleNight(){ G.night=!G.night; Sound.play(G.night?'night':'day'); tween(this,{nightA:G.night?1:0},G.juice?0.8:0.01,'sineInOut');
 }
  toggleSnow(){ Sound.play('wind'); }
  // ---- input
  down(x,y){ if(this.ph.open){ if(this.ph.anim) return true; for(let i=this.phoneBtns.length-1;i>=0;i--){ const b=this.phoneBtns[i]; if(b.hit(x,y)){ this.pressed=b; this.downAt=[x,y]; this.moved=false; press(b); return true; } }
      this.pressed=null; this.outside=true; return true; }
    return super.down(x,y); }
  up(x,y){ if(this.ph.open){ if(this.outside){ this.outside=false; if(x<1480) { if(G.juice) Sound.play('slide',false); else Sound.play('click'); this.closePhone(); } return true; } }
    return super.up(x,y); }
  update(dt){ const J=G.juice;
    this.wave.oy=J?Math.sin(G.t*1.3)*6:0; this.wave.sx=J?1+0.004*Math.sin(G.t*1.3):1;
    // idle: every 2-3 s a random group of 1-3 houses bounces, each slightly offset in time and amplitude
    if(J&&!TR.active){ if(this._hb===undefined) this._hb=1.2; this._hb-=dt;
      if(this._hb<=0){ const n=Math.random()<0.15?1:Math.random()<0.55?2:3;
        const pick=this.houses.filter(h=>h!==this.pressed&&!TW.some(t=>t.o===h)).sort(()=>Math.random()-0.5).slice(0,n);
        let d=0; pick.forEach((h,i)=>{ if(i) d+=rnd(0.07,0.28); const amp=rnd(0.8,1.2); setTimeout(()=>{ if(this.pressed!==h&&!TW.some(t=>t.o===h)) this.houseBounce(h,amp); },d*1000); });
        this._hb=d+rnd(2,3); } }
    this.pFrame.cox=this.pClose.cox=this.ph.dx; for(const t of this.tiles) t.cox=this.ph.dx; }
  draw(c,dt){ this.sea.draw(c); this.wave.draw(c); this.city.draw(c); for(const h of this.houses) h.draw(c);
    if(this.nightA>0.01){ c.save(); c.globalAlpha=0.5*this.nightA; c.fillStyle='#1b1f5e'; c.globalCompositeOperation='multiply'; c.fillRect(0,0,W,H); c.restore(); }
    for(const u of this.ui) u.draw(c);
    if(this.ph.dim>0.005||this.ph.open){ c.save(); c.fillStyle='rgba(10,20,40,'+this.ph.dim+')'; c.fillRect(0,0,W,H); c.restore(); this.pFrame.draw(c); for(const t of this.tiles) t.draw(c); this.pClose.draw(c); } }
}

// =====================================================================  INGAME (grocery)
const ITEM_SND={fruit:['squish'],bag:['rustle'],water:['clink'],milk:['clink'],basket:['rustle']};
class IngameScene extends Scene{
  constructor(){ super(); this.bg='#f3ecf7';
    this.scene=new Sprite('ig_scene'); this.camX=0; this.vx=0; this.minCam=ASSETS.ig_scene.x; this.maxCam=ASSETS.ig_scene.x+ASSETS.ig_scene.w-W;
    this.items=['basket','milk','bag','fruit','water'].map(k=>{ const a=ASSETS['item_'+k]; const s=new Sprite('item_'+k,{px:a.x+a.w/2,py:a.y+a.h}); s.name=k; s.home=a.y+a.h; s.lift=0; return s; });
    this.ui=[]; const U=(k,fn,o)=>{ const s=new Sprite(k); this.button(s,fn,o); this.ui.push(s); return s; };
    this.pill=new Sprite('ig_pill'); this.ui.push(this.pill); this.sprites.push(this.pill);
    U('igb_refresh',()=>this.resetItems(),{kind:'ui',sfx:['bloop',1.3]});
    U('igb_chat',()=>this.chat(),{kind:'ui'});
    U('igb_face',()=>this.hearts(),{kind:'ui',extraSfx:['giggle',1.2]});
    U('igb_pose',()=>this.toggleTray(),{kind:'ui'});
    U('igb_shirt',()=>{},{kind:'ui',extraSfx:['rustle']}); U('igb_cup',()=>{},{kind:'ui',extraSfx:['clink']}); U('igb_glasses',()=>{},{kind:'ui',sfx:['bloop',1.6]});
    U('ig_back',()=>goTo(()=>new MapScene()),{kind:'ui',sfx:['bloop',0.8]});
    U('ig_avatar_tr',()=>{},{kind:'ui',extraSfx:['giggle',1.0]}); U('ig_avatar',()=>{},{kind:'ui',extraSfx:['giggle',0.9]}); U('ig_charbar',()=>{},{kind:'ui'});
    // pose tray
    this.tray={open:false,dy:260}; this.trayBar=new Sprite('tray_bar'); this.poses=[0,1,2].map(i=>{ const s=new Sprite('pose'+i); s.btn={onTap:()=>{},opts:{kind:'soft',extraSfx:['giggle',0.9+i*0.15]}}; return s; });
    this.drag=null; }
  enter(){ if(G.juice){ Sound.music('shop'); Sound.amb('shop'); } else { Sound.music(null); Sound.amb(null); } }
  afterIn(){ if(!G.juice) return; this.items.forEach((it,i)=>{ setTimeout(()=>{ it.oy=-60; it.sx=0.9; it.sy=1.15; tween(it,{oy:0},0.28,'quadIn').then(()=>{ Sound.play('thud',1.4); it.sx=1.2; it.sy=0.8; tween(it,{sx:1,sy:1},0.45,'elasticSoft'); }); },i*90); });
    this.ui.forEach((u,i)=>{ if(u!==this.pill) popIn(u,0.1+i*0.04,false); }); }
  onJuice(v){ this.enter(); }
  idleButtons(){ return this.ui.filter(u=>u!==this.pill); }
  // ---- helpers
  resetItems(){ this.items.forEach((it,i)=>{ kill(it); if(G.juice){ tween(it,{ox:0,oy:0,rot:0,sx:1,sy:1},0.5,'backOut',i*0.05); } else { it.ox=it.oy=it.rot=0; it.sx=it.sy=1; } }); }
  chat(){ if(!G.juice) return; for(let i=0;i<3;i++) setTimeout(()=>Sound.play('tick',6+i*3),i*120); }
  hearts(){}
  async toggleTray(){ const T=this.tray; T.open=!T.open;
    if(G.juice){ Sound.play('slide',T.open); if(T.open){ T.dy=260; tween(T,{dy:0},0.45,'backOut'); this.poses.forEach((p,i)=>{ p.sx=p.sy=0; setTimeout(()=>{ tween(p,{sx:1,sy:1},0.45,'backOut'); Sound.play('tick',i*2); },180+i*70); }); } else await tween(T,{dy:260},0.3,'backIn'); }
    else { T.dy=T.open?0:260; this.poses.forEach(p=>p.sx=p.sy=1); } }
  itemAt(x,y){ for(let i=this.items.length-1;i>=0;i--){ const it=this.items[i]; if(it.hit(x,y,2)) return it; } return null; }
  // ---- input
  down(x,y){ this.downAt=[x,y]; this.moved=false; this.lastP=[x,y,performance.now()];
    if(this.tray.open||this.tray.dy<250){ for(const p of this.poses){ p.coy=this.tray.dy; if(p.hit(x,y)){ this.pressed=p; press(p); return true; } } }
    const b=this.hitButton(x,y); if(b){ this.pressed=b; press(b); return true; }
    const it=this.itemAt(x,y); if(it){ this.drag={it,gx:x-(it.px+it.ox+it.cox),gy:y-(it.py+it.oy),tx:x,ty:y,vx:0,lx:x,picked:false}; kill(it); it.falling=false; return true; }
    this.pan={x,cam:this.camX}; this.vx=0; return true; }
  pickUp(it){ const D=this.drag; D.picked=true; this.items.splice(this.items.indexOf(it),1); this.items.push(it);
    if(G.juice){ Sound.play('lift',{fruit:1.3,bag:1,water:1.5,milk:1.2,basket:0.8}[it.name]); tween(it,{sx:1.2,sy:1.2},0.2,'backOut'); it.lift=1; }
    else Sound.play('click'); }
  move(x,y){ if(this.downAt && Math.hypot(x-this.downAt[0],y-this.downAt[1])>14) this.moved=true;
    const now=performance.now(); const [lx,ly,lt]=this.lastP||[x,y,now]; const dtp=Math.max(1,now-lt); this.lastP=[x,y,now];
    if(this.drag){ const D=this.drag; if(!D.picked&&this.moved) this.pickUp(D.it); D.tx=x; D.ty=y; D.vx=lerp(D.vx,(x-lx)/dtp*1000,0.4); return; }
    if(this.pan){ const nc=this.pan.cam-(x-this.pan.x); this.camX=G.juice?this.rubber(nc):clamp(nc,this.minCam,this.maxCam); this.vx=lerp(this.vx,-(x-lx)/dtp*1000,0.5); } }
  rubber(c){ if(c<this.minCam) return this.minCam-(this.minCam-c)*0.35; if(c>this.maxCam) return this.maxCam+(c-this.maxCam)*0.35; return c; }
  up(x,y){ if(this.pressed){ const b=this.pressed; this.pressed=null; const inside=b.hit(x,y,3); if(inside&&!this.moved){ const o=b.btn.opts||{}; release(b,o); setTimeout(()=>b.btn.onTap&&b.btn.onTap(b),G.juice?(o.delay||140):0); } else unpress(b); return; }
    if(this.drag){ const D=this.drag, it=D.it; this.drag=null;
      if(!D.picked){ this.tapItem(it); return; }
      this.dropItem(it); return; }
    if(this.pan){ this.pan=null; if(!G.juice) this.vx=0; } }
  tapItem(it){ const s=ITEM_SND[it.name];
    if(!G.juice){ Sound.play('click'); return; }
    Sound.play(s[0]); Sound.play('pop',1.2+Math.random()*0.3); kill(it);
    (async()=>{ await tween(it,{sx:1.16,sy:0.8},0.07); await tween(it,{sx:0.86,sy:1.22,oy:it.oy-40},0.11,'quadOut'); await tween(it,{oy:it.oy+40},0.12,'quadIn'); it.sx=1.18; it.sy=0.82; await tween(it,{sx:1,sy:1},0.4,'elasticSoft'); })(); }
  dropItem(it){ const floor=Math.min(1140,Math.max(it.home,it.py+it.oy));
    if(!G.juice){ it.rot=0; it.sx=it.sy=1; it.oy=floor-it.py; Sound.play('click'); return; }
    it.falling=true; it.vy=0; it.floor=floor; it.lift=0; tween(it,{sx:1,sy:1},0.15); }
  update(dt){ const J=G.juice;
    if(!this.pan && Math.abs(this.vx)>5 && J){ this.camX+=this.vx*dt; this.vx*=Math.pow(0.06,dt); }
    if(!this.pan){ const c=clamp(this.camX,this.minCam,this.maxCam); if(c!==this.camX){ this.camX=J?lerp(this.camX,c,1-Math.pow(0.0005,dt)):c; if(Math.abs(this.camX-c)<0.5) this.camX=c; this.vx*=0.5; } }
    this.scene.cox=-this.camX; for(const it of this.items) it.cox=-this.camX;
    if(this.drag&&this.drag.picked){ const D=this.drag, it=D.it; const tx=D.tx-D.gx-(it.px+it.cox), ty=D.ty-D.gy-it.py;
      if(J){ it.ox=lerp(it.ox,tx,1-Math.pow(0.0001,dt)); it.oy=lerp(it.oy,ty-18,1-Math.pow(0.0001,dt)); it.rot=lerp(it.rot,clamp(D.vx*0.00035,-0.45,0.45),1-Math.pow(0.002,dt)); D.vx*=Math.pow(0.05,dt); }
      else { it.ox=tx; it.oy=ty; } }
    for(const it of this.items){ if(!it.falling) continue; it.vy+=4200*dt; it.oy+=it.vy*dt; it.rot=lerp(it.rot,0,1-Math.pow(0.01,dt));
      if(it.py+it.oy>=it.floor){ it.oy=it.floor-it.py; it.falling=false; const v=it.vy; it.rot=0;
        const s=ITEM_SND[it.name]; Sound.play(s[0]); Sound.play('thud',it.name==='basket'?0.7:1.2); 
        const k=clamp(v/2200,0.1,0.32); it.sx=1+k; it.sy=1-k; tween(it,{sx:1,sy:1},0.5,'elasticSoft'); if(v>1500) G.shake=4; } } }
  draw(c){ this.scene.draw(c);
    for(const it of this.items){ if(it.lift>0.01||(this.drag&&this.drag.it===it&&this.drag.picked&&G.juice)){ const gy=Math.max(it.home,it.py); c.save(); c.globalAlpha=0.18; c.fillStyle='#000'; c.beginPath(); c.ellipse(it.px+it.cox+it.ox,gy-2,it.w*0.42,12,0,0,7); c.fill(); c.restore(); } it.draw(c); }
    for(const u of this.ui) u.draw(c);
    if(this.tray.dy<255){ this.trayBar.coy=this.tray.dy; this.trayBar.draw(c); for(const p of this.poses){ p.coy=this.tray.dy; p.draw(c); } } }
}

// =====================================================================  INDEX (shop)
const PAGE_H=6824;
const CHR_CARDS=[61,951,1845,2731,3616,4502,5392,6347];
class IndexScene extends Scene{
  constructor(opt={}){ super(); this.bg='#5ed0ff'; this.backTo=opt.back||'map';
    this.scroll=0; this.vy=0; this.maxScroll=PAGE_H-H;
    this.bgImg=G.imgs.idx_bg; this.stImg=G.imgs.idx_static;
    // rows
    const mk=(keys,band,attach=[])=>{ const items=keys.map(k=>{ const s=new Sprite(k); return s; });
      for(const ak of attach){ const a=new Sprite(ak); const cx=a.x+a.w/2; const host=items.find(s=>cx>=s.x&&cx<=s.x+s.w)||items[0]; (host.kids=host.kids||[]).push(a); }
      const minX=Math.min(...items.map(s=>s.x)), maxX=Math.max(...items.map(s=>s.x+s.w));
      return {items,band,sx:0,min:Math.min(0,W-30-maxX),max:Math.max(0,30-minX>0?0:0),vx:0,shown:false}; };
    this.rows=[ mk(ROWS.top10,[880,1400]), mk(ROWS.newest,[2270,2745],['newb_0','newb_1','newb_2']), {chr:true,strip:new Sprite('chr_0'),band:[2870,3580],sx:0,vx:0,cards:CHR_CARDS.map(x=>({x,s:1,a:1})),shown:false},
      mk(ROWS.popular,[3730,4190]), mk(ROWS.mydesign,[5220,5660],['mydb_0','mydb_1']) ];
    const ch=this.rows[2]; ch.min=Math.min(0,W-30-(ch.strip.x+ch.strip.w)); ch.max=0;
    for(const r of this.rows) if(!r.chr) for(const s of r.items){ s.btn={onTap:()=>{},opts:{kind:'card'}}; }
    this.rows[0].items[0].btn.opts={kind:'card',sfx:['coin'],extraSfx:['sparkle']};
    // static buttons
    this.statics=['feat_0','feat_1','pack_0','pack_1','btn_discord','btn_creator','search','more_0','more_1','more_2','more_3','more_4','more_5','more_6'].map(k=>{ const s=new Sprite(k); const kind=k.startsWith('more')?'more':(k.startsWith('feat')||k.startsWith('pack')?'card':'ui'); s.btn={onTap:()=>{},opts:{kind,extraSfx:k.startsWith('pack')?['coin']:null}}; return s; });
    this.back=placeAt(new Sprite('btn_back'),28,70); this.back.btn={onTap:()=>goTo(()=>this.backTo==='title'?new TitleScene({fromBack:true}):new MapScene()),opts:{kind:'ui',sfx:['bloop',0.8]}};
    this.drag=null; this.lastTick=0; }
  enter(){ Sound.music('index'); Sound.amb(null); if(!G.juice) for(const r of this.rows) r.shown=true; }
  afterIn(){ this.checkRows(true); }
  onJuice(v){ if(!v) for(const r of this.rows){ r.shown=true; } }
  checkRows(first){ if(!G.juice) return; let k=0; for(const r of this.rows){ if(r.shown) continue; if(r.band[0]-this.scroll<H-120 && r.band[1]-this.scroll>0){ r.shown=true; this.revealRow(r,first?k*0.12:0); k++; } } }
  revealRow(r,delay){ r.sx=380; tween(r,{sx:0},0.7,'backOut',delay);
    if(r.chr){ r.cards.forEach((cd,i)=>{ setTimeout(()=>{ Sound.play('tick',i); cd.s=1.1; tween(cd,{s:1},0.45,'elasticSoft'); },(delay+0.15+i*0.07)*1000); }); return; }
    r.items.forEach((o,i)=>{ o.alpha=0; o.sx=o.sy=0.6;
      setTimeout(()=>{ Sound.play('tick',i); tween(o,{alpha:1,sx:1,sy:1},0.45,'backOut'); },(delay+0.08+i*0.07)*1000); }); }
  rowAt(y){ const dy=y+this.scroll; return this.rows.find(r=>dy>=r.band[0]&&dy<=r.band[1]); }
  layout(){ const sy=-this.scroll; for(const r of this.rows){ if(r.chr){ r.strip.cox=r.sx; r.strip.coy=sy; continue; } for(const s of r.items){ s.cox=r.sx; s.coy=sy; if(s.kids) for(const k of s.kids){ k.cox=r.sx; k.coy=sy; k.sx=s.sx; k.sy=s.sy; k.alpha=s.alpha; k.ox=s.ox; k.oy=s.oy; k.px=s.px; k.py=s.py; } } }
    for(const s of this.statics){ s.coy=sy; } }
  findBtn(x,y){ if(this.back.hit(x,y)) return this.back; const r=this.rowAt(y);
    if(r){ if(r.chr){ const lx=x-r.sx-r.strip.x; const i=r.cards.findIndex(c=>lx>=c.x&&lx<=c.x+830); if(i>=0&&r.strip.hit(x,y)) return {chrCard:r.cards[i],row:r,i}; }
      else for(let i=r.items.length-1;i>=0;i--) if(r.items[i].hit(x,y,2)) return r.items[i]; }
    for(let i=this.statics.length-1;i>=0;i--) if(this.statics[i].hit(x,y,2)) return this.statics[i]; return null; }
  down(x,y){ this.layout(); this.downAt=[x,y]; this.moved=false; this.axis=null; this.vy=0; this.lastP=[x,y,performance.now()]; this.start={scroll:this.scroll,row:this.rowAt(y)}; if(this.start.row){ this.start.rsx=this.start.row.sx; this.start.row.vx=0; }
    const b=this.findBtn(x,y); this.pressed=b; if(b){ if(b.chrCard){ if(G.juice){ kill(b.chrCard); tween(b.chrCard,{s:1.05},0.1); Sound.play('press'); } } else press(b); } return true; }
  move(x,y){ const dx=x-this.downAt[0], dy=y-this.downAt[1]; const now=performance.now(); const [lx,ly,lt]=this.lastP; const dtp=Math.max(1,now-lt); this.lastP=[x,y,now];
    if(!this.moved && Math.hypot(dx,dy)>12){ this.moved=true; this.axis=(Math.abs(dx)>Math.abs(dy)&&this.start.row)?'x':'y'; if(this.pressed){ const b=this.pressed; if(b.chrCard){ kill(b.chrCard); tween(b.chrCard,{s:1},0.2);} else unpress(b); this.pressed=null; } }
    if(!this.moved) return;
    if(this.axis==='y'){ const ns=this.start.scroll-dy; this.scroll=G.juice?this.rubberY(ns):clamp(ns,0,this.maxScroll); this.vy=lerp(this.vy,-(y-ly)/dtp*1000,0.5); }
    else { const r=this.start.row; const n=this.start.rsx+dx; r.sx=G.juice?this.rubberX(r,n):clamp(n,r.min,r.max); r.vx=lerp(r.vx,(x-lx)/dtp*1000,0.5); }
    this.checkRows(); }
  rubberY(s){ if(s<0) return s*0.35; if(s>this.maxScroll) return this.maxScroll+(s-this.maxScroll)*0.35; return s; }
  rubberX(r,v){ if(v>r.max) return r.max+(v-r.max)*0.35; if(v<r.min) return r.min+(v-r.min)*0.35; return v; }
  up(x,y){ const b=this.pressed; this.pressed=null;
    if(b&&!this.moved){ if(b.chrCard){ if(G.juice){ const c=b.chrCard; Sound.play('card'); Sound.play('coin');
          (async()=>{ kill(c); await tween(c,{s:1.16},0.09); await tween(c,{s:1},0.6,'elasticSoft'); })(); } else Sound.play('click'); return; }
      const o=b.btn.opts||{}; release(b,o); setTimeout(()=>b.btn.onTap&&b.btn.onTap(b),G.juice?140:0); if(G.juice&&b.key&&b.key.startsWith('more')) this.wiggle(b); return; }
    if(!G.juice){ this.vy=0; for(const r of this.rows) r.vx=0; } }
  // groups that can "call" the player: a row (or card pair) only pulses when it is fully on screen, near the middle
  pulseGroups(){ const g=this.rows.map(r=>({band:r.band,row:r}));
    const span=keys=>{ const a=keys.map(k=>ASSETS[k]); return [Math.min(...a.map(x=>x.y)),Math.max(...a.map(x=>x.y+x.h))]; };
    g.push({band:span(['feat_0','feat_1']),items:this.statics.filter(s=>s.key.startsWith('feat'))});
    g.push({band:span(['pack_0','pack_1']),items:this.statics.filter(s=>s.key.startsWith('pack'))}); return g; }
  centerGroup(){ const s=this.scroll; let best=null, bd=1e9;
    for(const gr of this.pulseGroups()){ const y0=gr.band[0]-s, y1=gr.band[1]-s; if(y0<70||y1>H-30) continue; const d=Math.abs((y0+y1)/2-H/2); if(d<bd){ bd=d; best=gr; } }
    if(!best) return []; const r=best.row;
    if(!r) return best.items.slice();
    if(r.chr){ const st=r.strip; return r.cards.filter(cd=>{ const x=st.x+cd.x+r.sx; return x>=-10&&x+830<=W+10; }); }
    return r.items.filter(it=>{ const x=it.x+r.sx; return x>=-10&&x+it.w<=W+10; }).sort((a,b)=>a.x-b.x); }
  idleTick(dt){ if(!G.juice||TR.active) return; const moving=ptrDown||Math.abs(this.vy)>8||this.rows.some(r=>Math.abs(r.vx)>8)||this.scroll<0||this.scroll>this.maxScroll;
    if(moving){ this._settle=0; this._next=1.2; return; } this._settle=(this._settle||0)+dt; if(this._next===undefined) this._next=1.2;
    if(this._settle>=this._next){ this._next=this._settle+rnd(2.8,3.3); const its=this.centerGroup();
      its.forEach((it,i)=>setTimeout(()=>{ if(ptrDown) return; Sound.play('tick',i%8); const a=it.w?amp(it):0.5; pulse(it,a*0.75+0.15,[0.085,-0.035,0.055,-0.015,0],0.16); },i*150)); } }
  async wiggle(b){ for(let i=0;i<3;i++){ await tween(b,{ox:14},0.06); await tween(b,{ox:0},0.08); } }
  wheel(dy,dx){ if(TR.active) return; if(Math.abs(dx)>Math.abs(dy)){ return; } this.scroll=clamp(this.scroll+dy,0,this.maxScroll); this.checkRows(); }
  update(dt){ const J=G.juice;
    if(!this.moved||this.axis!=='y'){ if(J&&Math.abs(this.vy)>5&&!(this.pressed===null&&ptrDown&&this.axis==='y')){ this.scroll+=this.vy*dt; this.vy*=Math.pow(0.08,dt); this.checkRows(); }
      const c=clamp(this.scroll,0,this.maxScroll); if(c!==this.scroll&&!(ptrDown&&this.axis==='y')){ this.scroll=J?lerp(this.scroll,c,1-Math.pow(0.0005,dt)):c; if(Math.abs(this.scroll-c)<0.5) this.scroll=c; this.vy*=0.6; } }
    for(const r of this.rows){ if(ptrDown&&this.axis==='x'&&this.start&&this.start.row===r) continue; const mn=r.min,mx=r.max;
      if(J&&Math.abs(r.vx)>5){ r.sx+=r.vx*dt; r.vx*=Math.pow(0.08,dt); }
      const c=clamp(r.sx,mn,mx); if(c!==r.sx && !TW.some(t=>t.o===r)){ r.sx=J?lerp(r.sx,c,1-Math.pow(0.0005,dt)):c; if(Math.abs(r.sx-c)<0.5) r.sx=c; r.vx*=0.6; } }
    if(J){ const step=Math.floor(this.scroll/260); if(step!==this.lastTick){ this.lastTick=step; if(ptrDown||Math.abs(this.vy)>200) Sound.play('scrollTick'); } }
    this.layout(); }
  draw(c){ const s=this.scroll; const y0=clamp(s,0,PAGE_H-H), off=y0-s;
    c.drawImage(this.bgImg,0,y0,W,H,0,off,W,H); c.drawImage(this.stImg,0,y0,W,H,0,off,W,H);
    if(s<0){ c.drawImage(this.bgImg,0,0,W,1,0,0,W,-s+1); } if(s>this.maxScroll){ c.drawImage(this.bgImg,0,PAGE_H-1,W,1,0,H-(s-this.maxScroll)-1,W,(s-this.maxScroll)+1); }
    for(const st of this.statics) if(st.y+st.h-s>0&&st.y-s<H) st.draw(c);
    for(const r of this.rows){ if(r.band[1]-s<-60||r.band[0]-s>H+60) continue;
      if(r.chr){ const st=r.strip; const bx=st.x+r.sx, by=st.y-s; c.drawImage(st.img,bx,by,st.w,st.h);
        for(const cd of r.cards){ if(Math.abs(cd.s-1)<0.002) continue; const cw=Math.min(830,st.w-cd.x), cx=bx+cd.x+cw/2, cy=by+st.h/2; const k=Math.max(1,cd.s); c.save(); c.translate(cx,cy); c.scale(k,k);
          c.drawImage(st.img,cd.x,0,cw,st.h,-cw/2,-st.h/2,cw,st.h); c.restore(); }
        continue; }
      for(const it of r.items){ it.draw(c); if(it.kids) for(const k of it.kids) k.draw(c); } }
    this.back.draw(c); }
}
