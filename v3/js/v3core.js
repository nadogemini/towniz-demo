// Towniz demo v3 – shared core: state, on-demand packs, game font, node tree, juicy widgets, rewards, scene flow.
// Everything a scene needs to feel the same lives here. Scenes must not re-implement buttons, panels, popups or lists.
(function(){
// scene registry: V3.scenes.map=()=>new MapScene3(); V3.scenes.map.packs=['map']. Open with V3.open('map',style,opts)
// ---------------------------------------------------------------- shared state (what the player did survives scene changes)
const S3=window.S3={ night:false, weather:'sunny', coins:0, claimed:{}, owned:{}, island:0, built:[], pendingBuild:null, char:null, room:null, tried:{}, on(e,f){ (S3._l[e]=S3._l[e]||[]).push(f); return ()=>{ S3._l[e]=S3._l[e].filter(x=>x!==f); }; }, emit(e,...a){ (S3._l[e]||[]).slice().forEach(f=>f(...a)); }, _l:{} };
// ---------------------------------------------------------------- sound events: dotted names, see SFX.md. Never call Sound.play directly in v3 scenes.
const FALL={ 'ui.press':['press'], 'ui.tap':['pop'], 'ui.primary':['confirm'], 'ui.back':['back'], 'ui.close':['popupClose'], 'ui.tab':['tab'], 'ui.tile':['tile'], 'ui.toggle.on':['tab'], 'ui.toggle.off':['back'], 'ui.blocked':['blocked'], 'panel.open':['panelOpen'], 'panel.close':['panelClose'], 'popup.open':['popupOpen'], 'popup.close':['popupClose'], 'list.wave':['listSoft'], 'coin.tick':['coin'], 'coin.land':['purchase'], 'swipe':['whoosh',true,0,.2] };
window.sfx=function(name,o){ if(window.V3SFX&&V3SFX.play(name,o||{})) return; const f=FALL[name]; if(f) Sound.play(...f); };
// ---------------------------------------------------------------- packs: V3.need('map','ui') -> loads packs/<name>.js once, then its images. key -> V3.img[key]
const V3=window.V3={ img:{}, data:{}, _p:{}, ver:window.V3VER||'1',
  define(name,p){ V3._d=V3._d||{}; V3._d[name]=p; },
  lazy:{},
  need(...names){ return Promise.all(names.map(n=>V3._p[n]=V3._p[n]||(V3.lazy[n]?V3.lazy[n]():0)||new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='packs/'+n+'.js?v='+V3.ver; s.onerror=()=>{ console.error('pack missing',n); ok(); };
      s.onload=async()=>{ const p=V3._d[n]||{}; V3.data[n]=p.data||{}; await Promise.all(Object.entries(p.img||{}).map(([k,v])=>new Promise(r=>{ const im=new Image(); im.onload=()=>{ V3.img[k]=im; r(); }; im.onerror=()=>{ console.error('img missing',n,k); r(); }; im.src=(v.startsWith('data:')?v:v+'?v='+V3.ver); }))); ok(); }; document.head.appendChild(s); }))); } };
// ---------------------------------------------------------------- game font (SDF) -> cached canvases. style:{font:'title'|'head'|'body',size,fill,stroke,sw,shadow}
const FI={}; const TC=new Map();
V3.fonts=()=>Promise.all(Object.keys(V3FONT).map(k=>new Promise(r=>{ const im=new Image(); im.onload=()=>{ const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); const d=x.getImageData(0,0,im.width,im.height).data, a=new Uint8Array(im.width*im.height); for(let i=0;i<a.length;i++) a[i]=d[i*4]; FI[k]={a,w:im.width,h:im.height}; r(); }; im.src=V3FONT[k].src; })));
const rgb=h=>{ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; };
function textCanvas(str,o){ { const F=V3FONT[o.font]; if(o.sw&&F) o.sw=Math.min(o.sw,Math.max(0,F.pad*o.size/F.pt-.6)); } const key=[str,o.font,o.size,o.fill,o.stroke,o.sw,o.shadow].join('|'); let r=TC.get(key); if(r) return r;
  const F=V3FONT[o.font], I=FI[o.font], Q=2, k=o.size/F.pt*Q, sw=(o.sw||0)*Q, pad=Math.ceil(sw+3*Q+(o.shadow||0)*Q); let w=0; const gs=[]; for(const c of String(str)){ const g=F.ch[c.codePointAt(0)]||F.ch[63]; gs.push([g,w]); w+=g[6]*k; }
  const W2=Math.ceil(w+pad*2), H2=Math.ceil((F.asc-F.desc)*k+pad*2), c=document.createElement('canvas'); c.width=Math.max(1,W2); c.height=H2; const x=c.getContext('2d'), im=x.createImageData(c.width,H2), D=im.data, dist=new Float32Array(c.width*H2).fill(-1e3), base=pad+F.asc*k, sp=2*F.pad*k/255;
  for(const [g,gx] of gs){ if(!g[2]) continue; const x0=gx+pad+g[4]*k, y0=base-g[5]*k, x1=Math.ceil(x0+g[2]*k), y1=Math.ceil(y0+g[3]*k); for(let yy=Math.max(0,Math.floor(y0));yy<Math.min(H2,y1);yy++) for(let xx=Math.max(0,Math.floor(x0));xx<Math.min(c.width,x1);xx++){
      const u=(xx+.5-x0)/k-.5, v=(yy+.5-y0)/k-.5; if(u<0||v<0||u>g[2]-1.01||v>g[3]-1.01) continue; const ui=u|0, vi=v|0, fu=u-ui, fv=v-vi, p=(g[1]+vi)*I.w+g[0]+ui, s=(I.a[p]*(1-fu)+I.a[p+1]*fu)*(1-fv)+(I.a[p+I.w]*(1-fu)+I.a[p+I.w+1]*fu)*fv, d=(s-127.5)*sp, q=yy*c.width+xx; if(d>dist[q]) dist[q]=d; } }
  const f=rgb(o.fill||'#ffffff'), st=o.stroke?rgb(o.stroke):null; for(let i=0;i<dist.length;i++){ const d=dist[i]; if(d<-900) continue; const a=Math.max(0,Math.min(1,d+.5)), b=st?Math.max(0,Math.min(1,d+sw+.5)):a; if(b<=0) continue; const m=st?a:1; D[i*4]=st?st[0]+(f[0]-st[0])*m:f[0]; D[i*4+1]=st?st[1]+(f[1]-st[1])*m:f[1]; D[i*4+2]=st?st[2]+(f[2]-st[2])*m:f[2]; D[i*4+3]=b*255; }
  x.putImageData(im,0,0); r={c,w:w/Q,cw:c.width/Q,ch:H2/Q,pad:pad/Q,asc:F.asc*k/Q,h:(F.asc-F.desc)*k/Q}; if(TC.size>600) TC.clear(); TC.set(key,r); return r; }
V3.text=function(c,str,x,y,o){ o=Object.assign({font:'head',size:40,fill:'#ffffff',align:'center'},o); let t=textCanvas(str,o), k=1; if(o.max&&t.w>o.max) k=o.max/t.w; const ax=o.align==='center'?t.w/2:o.align==='right'?t.w:0; c.drawImage(t.c,x-(ax+t.pad)*k,y-(t.h/2+t.pad)*k,t.cw*k,t.ch*k); return t.w*k; };
// ---------------------------------------------------------------- node tree. x,y = position of the anchor (centre) in parent space
class Node{ constructor(o){ this.x=0; this.y=0; this.sx=1; this.sy=1; this.rot=0; this.a=1; this.w=0; this.h=0; this.vis=true; this.kids=[]; this.par=null; this.hitPad=0; Object.assign(this,o); }
  add(...n){ for(const k of n){ k.par=this; this.kids.push(k); } return n[0]; } del(n){ n=n||this; if(n===this) return this.par&&this.par.del(n); const i=this.kids.indexOf(n); if(i>=0) this.kids.splice(i,1); } clear(){ this.kids=[]; }
  set s(v){ this.sx=this.sy=v; } get s(){ return this.sx; }
  draw(c){ if(!this.vis||this.a<=.003) return; c.save(); c.translate(this.x,this.y); if(this.rot) c.rotate(this.rot); if(this.sx!==1||this.sy!==1) c.scale(this.sx||1e-4,this.sy||1e-4); if(this.a<1) c.globalAlpha*=this.a; if(this.clip){ this.clip(c); } this.paint(c); for(const k of this.kids) k.draw(c); this.over&&this.over(c); c.restore(); }
  paint(c){ this.onPaint&&this.onPaint(c); }
  local(x,y){ x-=this.x; y-=this.y; if(this.rot){ const k=Math.cos(-this.rot), n=Math.sin(-this.rot); [x,y]=[x*k-y*n,x*n+y*k]; } return [x/(this.sx||1e-4),y/(this.sy||1e-4)]; }
  inside(x,y){ const p=this.hitPad; return Math.abs(x)<=this.w/2+p&&Math.abs(y)<=this.h/2+p; }
  world(x=0,y=0){ let n=this; while(n){ x*=n.sx; y*=n.sy; if(n.rot){ const k=Math.cos(n.rot), q=Math.sin(n.rot); [x,y]=[x*k-y*q,x*q+y*k]; } x+=n.x; y+=n.y; n=n.par; } return [x,y]; }
  pick(x,y){ if(!this.vis||this.a<.05||this.noPick) return null; const [lx,ly]=this.local(x,y); if(this.clipHit&&!this.clipHit(lx,ly)) return null; for(let i=this.kids.length-1;i>=0;i--){ const h=this.kids[i].pick(lx,ly); if(h) return h; } return this.touch&&this.inside(lx,ly)?this:null; }
  tick(dt){ this.onTick&&this.onTick(dt); for(const k of this.kids.slice()) k.tick(dt); } }
// image: key in V3.img (or G.imgs); w/h default to natural size; tint = '#rrggbb' multiplies
class Img extends Node{ constructor(key,o){ super(o); this.key=key; const im=this.im; if(im){ if(!this.w&&!this.h){ this.w=im.width; this.h=im.height; } else if(!this.w) this.w=this.h*im.width/im.height; else if(!this.h) this.h=this.w*im.height/im.width; } }
  get im(){ return V3.img[this.key]||G.imgs[this.key]; } paint(c){ let im=this.im; if(!im) return; if(this.tint) im=tinted(this.key,im,this.tint); c.drawImage(im,-this.w/2,-this.h/2,this.w,this.h); } }
const TT={}; function tinted(k,im,col){ const id=k+col; if(TT[id]) return TT[id]; const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); x.globalCompositeOperation='multiply'; x.fillStyle=col; x.fillRect(0,0,c.width,c.height); x.globalCompositeOperation='destination-in'; x.drawImage(im,0,0); return TT[id]=c; } V3.tinted=tinted;
const NC=new Map();
// 9-slice: b=[l,b,r,t] Unity border order, k = corner scale
class Nine extends Node{ constructor(key,o){ super(o); this.key=key; this.k=this.k||1; } get im(){ return V3.img[this.key]||G.imgs[this.key]; }
  paint(c){ let im=this.im; if(!im||this.w<1||this.h<1) return; if(this.tint) im=tinted(this.key,im,this.tint); const id=[this.key,this.tint||'',this.w|0,this.h|0,this.k,this.b].join(); let q=NC.get(id); if(!q){ q=document.createElement('canvas'); const Z=1.5; q.width=Math.ceil(this.w*Z); q.height=Math.ceil(this.h*Z); const g=q.getContext('2d'); g.scale(q.width/this.w,q.height/this.h); this.slice(g,im); if(NC.size>300) NC.clear(); NC.set(id,q); } c.drawImage(q,-this.w/2,-this.h/2,this.w,this.h); }
  slice(c,im){ const [l,b,r,t]=this.b, k=this.k, W2=this.w, H2=this.h, iw=im.width, ih=im.height, sx=[0,l,iw-r], sw=[l,iw-l-r,r], sy=[0,t,ih-b], sh=[t,ih-t-b,b], dx=[0,l*k,W2-r*k], dw=[l*k,W2-(l+r)*k,r*k], dy=[0,t*k,H2-b*k], dh=[t*k,H2-(t+b)*k,b*k];
    for(let j=0;j<3;j++) for(let i=0;i<3;i++) if(sw[i]>0&&sh[j]>0&&dw[i]>0&&dh[j]>0) c.drawImage(im,sx[i]+(i==1?.5:0),sy[j]+(j==1?.5:0),sw[i]-(i==1?1:0),sh[j]-(j==1?1:0),dx[i]-(i==1?.4:0),dy[j]-(j==1?.4:0),dw[i]+(i==1?.8:0),dh[j]+(j==1?.8:0)); } }
class Label extends Node{ constructor(text,o){ super(o); this.text=text; this.style=Object.assign({font:'head',size:40,fill:'#ffffff',align:'center'},this.style); } paint(c){ V3.text(c,this.text,0,0,this.style); } }
class Rect extends Node{ paint(c){ c.fillStyle=this.fill||'#fff'; if(this.r){ roundRect(c,-this.w/2,-this.h/2,this.w,this.h,this.r); c.fill(); } else c.fillRect(-this.w/2,-this.h/2,this.w,this.h); if(this.line){ c.lineWidth=this.lw||4; c.strokeStyle=this.line; c.stroke(); } } }
// ---------------------------------------------------------------- springs: velocity-aware, interruptible. This is what makes repeated taps feel alive.
class Spring{ constructor(v=0,k=420,d=22){ this.v=v; this.to=v; this.vel=0; this.k=k; this.d=d; } step(dt){ const n=Math.max(1,Math.ceil(dt/.006)), h=dt/n; for(let i=0;i<n;i++){ this.vel+=(-(this.v-this.to)*this.k-this.vel*this.d)*h; this.v+=this.vel*h; } if(Math.abs(this.v-this.to)<.0004&&Math.abs(this.vel)<.004){ this.v=this.to; this.vel=0; } return this.v; } kick(v){ this.vel+=v; } }
// feel profiles: squash on press [x,y], release kick, stiffness, damping
const FEEL={ primary:{p:[.9,.8],kick:5.2,k:430,d:15}, icon:{p:[.86,.8],kick:5.6,k:460,d:15}, tile:{p:[.93,.9],kick:3.4,k:480,d:18}, card:{p:[.965,.95],kick:1.9,k:420,d:19}, tab:{p:[.9,.84],kick:4.6,k:480,d:17}, soft:{p:[.96,.94],kick:2.2,k:420,d:20} };
class Btn extends Node{ constructor(o){ super(o); this.touch=true; this.feel=this.feel||'icon'; this.face=this.face||null; if(this.face){ this.add(this.face); if(!this.w){ this.w=this.face.w; this.h=this.face.h; } } const f=FEEL[this.feel]; this._x=new Spring(1,f.k,f.d); this._y=new Spring(1,f.k*1.12,f.d); if(this.hitPad===0) this.hitPad=14; }
  get target(){ return this.squash||this; }
  down(){ const f=FEEL[this.feel]; this._x.to=this._y.to=1; this.held=true; v2press(this); sfx(this.sfxPress||'ui.press',{soft:this.feel==='card'||this.feel==='soft'}); }
  up(fire){ const f=FEEL[this.feel]; this.held=false; this._x.to=this._y.to=1; this._x.k=f.k; this._y.k=f.k*1.12; this._x.d=this._y.d=f.d; if(!fire||this.disabled) v2unpress(this); if(fire){ if(this.disabled){ this.deny(); return; } v2release(this); if(this.sfx!==null) sfx(this.sfx||(this.feel==='primary'?'ui.primary':this.feel==='tab'?'ui.tab':this.feel==='tile'||this.feel==='card'?'ui.tile':'ui.tap'),this.sfxOpt); this.onTap&&this.onTap(this); } }
  deny(){ sfx('ui.blocked'); this._shake=.32; }
  tick(dt){ const z=PZ(this); this._kx=this._x.step(dt)*z.x; this._ky=this._y.step(dt)*z.y; if(this._shake>0) this._shake-=dt; super.tick(dt); }
  draw(c){ if(!this.vis||this.a<=.003) return; const kx=this._kx??1, ky=this._ky??1, sx=this.sx, sy=this.sy, x=this.x; this.sx*=kx; this.sy*=ky; if(this._shake>0) this.x+=Math.sin(this._shake*52)*14*this._shake/.32; super.draw(c); this.sx=sx; this.sy=sy; this.x=x; } }
// ---- v2 motion, approved: press squashes, release shoots over ~30 % , dips, then settles elastically (0.8 s). Small things bounce more than big ones.
const JUICE={ primary:1, icon:1, soft:.9, card:.9, tile:.55, tab:.68 };
const bamp=b=>clamp(1-(Math.max(b.w||180,b.h||180)-180)/900,.35,1)*(b.juice??JUICE[b.feel]??1);
const PZ=b=>b.pz=b.pz||{x:1,y:1};
function v2press(b){ const p=PZ(b), a=Math.max(.45,bamp(b)); b.pzn=(b.pzn||0)+1; kill(p); tween(p,{x:1-.12*a,y:1-.24*a},.09,'quadOut'); }
function v2unpress(b){ const p=PZ(b); b.pzn=(b.pzn||0)+1; kill(p); tween(p,{x:1,y:1},.3,'backOut'); }
async function v2release(b,k=1){ const p=PZ(b), a=bamp(b)*k, n=b.pzn=(b.pzn||0)+1; kill(p); await tween(p,{x:1+.3*a,y:1+.36*a},.11,'quadOut'); if(b.pzn!==n) return; await tween(p,{x:1-.07*a,y:1-.1*a},.09,'quadIn'); if(b.pzn===n) tween(p,{x:1,y:1},.6,'elasticSoft'); }
// v2 pop-in: from 20 % to full with overshoot, one after the other. Used for HUD buttons, phone tiles, popup buttons.
function popIn3(nodes,o={}){ nodes.forEach((n,i)=>{ if(!n) return; kill(n); const x=n._px=n._px??(n.sx||1), y=n._py=n._py??(n.sy||1), t=(o.delay||0)+i*(o.step??.055); n.vis=true; n.a=0; n.sx=x*.2; n.sy=y*.2; tween(n,{a:1},.07,'linear',t); tween(n,{sx:x,sy:y},o.t||.48,'backOut',t); }); }
// ---- v2 "call to play": when the screen is quiet, the visible cards give a small double bounce. Never while a finger is down, a list moves or a window is open.
async function pulse3(b,k=1,beats=[.085,-.035,.055,-.015,0],dur=.16){ const p=PZ(b); if(b.held||TW.some(t=>t.o===p)) return; const a=(clamp(1-(Math.max(b.w||180,b.h||180)-180)/900,.35,1)*.75+.15)*k, n=b.pzn=(b.pzn||0)+1; for(const q of beats){ if(b.pzn!==n) return; await tween(p,{x:1+q*a,y:1+q*a},dur,'sineInOut'); } }
const onScreen=n=>{ const [x,y]=n.world(), w=n.w/2, h=n.h/2; return x-w>=-14&&x+w<=W+14&&y-h>=-14&&y+h<=H+24; };
// mode 'row': one after another, 0.15 s apart (as the v2 index) · mode 'random': 2-3 random ones, slightly out of step (as the v2 map houses)
class Attract{ constructor(o){ Object.assign(this,{mode:'random',first:1.2,gap:[2.8,3.3],k:1},o); this.wait=this.first; this.last=[]; }
  tick(dt,busy){ if(busy||ptrDown||TR.active||G.busy){ this.wait=this.first; return; } this.wait-=dt; if(this.wait>0) return; let L=this.list().filter(n=>n&&n.vis!==false&&!n.held); let d=0;
    if(this.mode==='random'){ const n=Math.random()<.2?1:Math.random()<.6?2:3; let q=L.filter(x=>!this.last.includes(x)); if(q.length<n) q=L; L=q.sort(()=>Math.random()-.5).slice(0,n); this.last=L; }
    L.forEach((n,i)=>{ if(i) d+=this.mode==='random'?rnd(.09,.3):.15; const k=this.k*(this.mode==='random'?rnd(.85,1.25):1); setTimeout(()=>{ if(ptrDown||TR.active||G.scene!==this.scene||n.held) return; sfx('list.tick',{i:i%8}); pulse3(n,k); },d*1000); }); this.wait=d+rnd(...this.gap); } }
// v2 row entrance: the row slides in, its cards pop from 60 % one by one
function revealCards(nodes,o={}){ nodes.forEach((n,i)=>{ kill(n); if(n._hy!==undefined) n.y=n._hy; const s=n._hs=n._hs||1, t=(o.delay||0)+.08+i*(o.step??.07); n.a=0; n.sx=n.sy=s*.6; tween(n,{a:1,sx:s,sy:s},.45,'backOut',t); if(!o.silent&&i<8) setTimeout(()=>sfx('list.tick',{i}),t*1000); }); }
// a side panel that overshoots stretches from the screen edge, so no gap opens behind it
function edgeStretch(c,over,w){ if(over>0){ c.translate(W,0); c.scale((w+over)/w,1); c.translate(-W,0); } }
const imgBtn=(key,o)=>new Btn(Object.assign({face:new Img(key,{w:o&&o.iw,h:o&&o.ih})},o));
// ---------------------------------------------------------------- scroll area: finger-locked, inertia, rubber band, soft detents. Children live in .body (origin = top/left of content)
class Scroll extends Node{ constructor(o){ super(o); this.touch=true; this.axis=this.axis||'y'; this.off=0; this.v=0; this.body=this.add(new Node({})); this.len=this.len||0; this.scroller=true; }
  get view(){ return this.axis==='y'?this.h:this.w; } get max(){ return Math.max(0,this.len-this.view); }
  clip(c){ c.beginPath(); if(this.r) roundRect(c,-this.w/2,-this.h/2,this.w,this.h,this.r); else c.rect(-this.w/2,-this.h/2,this.w,this.h); c.clip(); } clipHit(x,y){ return Math.abs(x)<=this.w/2&&Math.abs(y)<=this.h/2; }
  grab(){ this.v=0; this.drag=true; } pull(d){ const o=this.off-d, m=this.max; this.off=(o<0||o>m)?this.off-d*.38:o; this.v=this.v*.55-d*60*.45; this._moved=true; } letGo(){ this.drag=false; if(Math.abs(this.v)>900) sfx('list.fling',{v:Math.min(1,Math.abs(this.v)/4000)}); }
  tick(dt){ if(!this.drag){ this.off+=this.v*dt; this.v*=Math.exp(-3.4*dt); const m=this.max; if(this.off<0){ this.off+=(0-this.off)*(1-Math.exp(-14*dt)); this.v*=Math.exp(-16*dt); } else if(this.off>m){ this.off+=(m-this.off)*(1-Math.exp(-14*dt)); this.v*=Math.exp(-16*dt); } if(Math.abs(this.v)<4) this.v=0; } else this.v*=Math.exp(-8*dt);
    if(this.axis==='y'){ this.body.x=-this.w/2; this.body.y=-this.h/2-this.off; } else { this.body.y=-this.h/2; this.body.x=-this.w/2-this.off; } super.tick(dt); } }
// ---------------------------------------------------------------- motion helpers
const E3={ glide:t=>1-Math.pow(1-t,4), settle:t=>{ const c=1.15; return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2); }, spring:t=>t<=0?0:t>=1?1:1-Math.exp(-6.2*t)*Math.cos(t*9.2), dip:t=>t*t*(2.2*t-1.2) };
// list wave: items rise a little and fade in, 28ms apart, one quiet sound for the whole group. Interruptible: call again any time.
function wave(nodes,o={}){ const dy=o.dy??26, st=o.step??.028; nodes.forEach((n,i)=>{ if(n._hy!==undefined){ kill(n); n.y=n._hy; } n._hy=n.y; n.a=.3; n.y=n._hy+dy; const s=n._hs=n._hs||n.sx; n.s=s*.92; tween(n,{a:1},.16,'quadOut',Math.min(i,o.cap||14)*st+(o.delay||0)); tween(n,{y:n._hy,sx:s,sy:s},.38,E3.settle,Math.min(i,o.cap||14)*st+(o.delay||0)); }); if(!o.silent) sfx('list.wave',{n:nodes.length}); }
// side panel: slides with the finger-friendly settle curve, contents wave in. p.show() / p.hide()
class Panel extends Node{ constructor(o){ super(o); this.touch=true; this.side=this.side||'right'; this.xOpen=this.x; this.xShut=this.side==='right'?W+this.w/2+80:-this.w/2-80; this.x=this.xShut; this.vis=false; }
  show(o={}){ kill(this); this.vis=true; if(!o.silent) sfx('panel.open'); this.open=true; return tween(this,{x:this.xOpen},.48,'backOut'); }
  draw(c){ const o=this.side==='right'?this.xOpen-this.x:0; if(o<=0) return super.draw(c); const x=this.x; c.save(); edgeStretch(c,o,W-this.xOpen+this.w/2); this.x=this.xOpen; super.draw(c); this.x=x; c.restore(); }
  async hide(o={}){ kill(this); this.open=false; if(!o.silent) sfx('panel.close'); await tween(this,{x:this.xShut},.34,'backIn'); if(!this.open) this.vis=false; } }
// popup: dim + pop. new Popup({w,h}) ; build into .box ; scene.popup(p) ; p.close()
class Popup extends Node{ constructor(o){ super(o); this.dim=this.dim??.55; this.k=0; this.box=this.add(new Node({x:W/2,y:H/2,w:this.w,h:this.h,touch:true})); this.touch=true; this.w=W*3; this.h=H*3; }
  onPaint(c){ c.fillStyle='rgba(6,20,52,'+this.dim*this.k+')'; c.fillRect(-W,-H,W*3,H*3); }
  show(){ sfx(this.sfxOpen||'popup.open'); this.box.sx=this.box.sy=.2; this.box.a=0; tween(this,{k:1},.22); tween(this.box,{a:1},.08); popIn3(this.box.kids.filter(k=>k instanceof Btn),{delay:.13,step:.07}); return tween(this.box,{sx:1,sy:1},.5,'backOut'); }
  async close(o={}){ if(this.dead) return; this.dead=true; this.noPick=true; if(!o.silent) sfx('popup.close'); kill(this.box); kill(this); tween(this,{k:0},.22,'quadIn'); tween(this.box,{a:0},.09,'quadIn',.15); await tween(this.box,{sx:.15,sy:.15},.24,'backIn'); this.del(); this.onClosed&&this.onClosed(); }
  up(fire){ if(fire&&this.tapOut!==false) this.close(); } }
// ---------------------------------------------------------------- rewards
class CoinHud extends Node{ constructor(o){ super(o); this.w=this.w||300; this.h=84; this.shown=S3.coins; this.icon=new Spring(1,520,14); this.num=new Spring(1,520,16); }
  bump(k=1){ this.icon.kick(5*k); this.num.kick(3.2*k); } tick(dt){ this.icon.step(dt); this.num.step(dt); super.tick(dt); }
  paint(c){ const x=-this.w/2, im=V3.img['coin']; c.fillStyle='#000'; roundRect(c,x+34,-36,this.w-34,72,18); c.fill(); c.save(); c.translate(x+42,0); c.scale(this.icon.v,this.icon.v); if(im) c.drawImage(im,-50,-50,100,100); c.restore(); c.save(); c.translate(x+110,0); c.scale(this.num.v,this.num.v); V3.text(c,Math.round(this.shown),0,2,{font:'head',size:46,align:'left'}); c.restore(); } }
// coins burst FROM the thing the player touched, hang for a beat, then stream into the counter; the number climbs with every landing.
function giveCoins(scene,hud,from,amount,o={}){ const n=Math.min(o.n||14,Math.max(6,Math.round(amount/14))), [tx,ty]=hud.world(-hud.w/2+42,0); S3.coins+=amount; let landed=0; sfx('coin.burst',{n});
  return new Promise(done=>{ for(let i=0;i<n;i++){ const a=-Math.PI/2+(i/(n-1)-.5)*2.5+rnd(-.12,.12), r=rnd(120,230), c=new Img('coin',{x:from[0],y:from[1],w:84,h:84}); c.s=.2; scene.top.add(c); const hx=from[0]+Math.cos(a)*r, hy=from[1]+Math.sin(a)*r*.9, del=i*.034; let ph=rnd(0,6); c.onTick=dt=>{ ph+=dt*13; c._f=Math.cos(ph); }; const pd=c.paint.bind(c); c.paint=g=>{ g.scale(.35+.65*Math.abs(c._f||1),1); pd(g); };
      tween(c,{x:hx,y:hy,sx:1,sy:1},.26,'backOut'); const q={t:0}, d0=.24+del; tween(q,{t:1},.42,t=>t*t*(1.6-.6*t),d0); const mx=(hx+tx)/2+(tx-hx)*.05, my=Math.min(hy,ty)-120; setTimeout(()=>kill(c),(d0-.005)*1000); const old=c.onTick; c.onTick=dt=>{ old(dt); if(q.t>0){ const t=q.t,u=1-t; c.x=u*u*hx+2*u*t*mx+t*t*tx; c.y=u*u*hy+2*u*t*my+t*t*ty; c.s=1-.28*t; if(t>=1){ c.del(); landed++; hud.shown+=amount/n; if(Math.abs(hud.shown-S3.coins)<.01) hud.shown=S3.coins; hud.bump(.6+.4*landed/n); sfx('coin.tick',{i:landed,n}); if(landed===n){ hud.bump(1.4); sfx('coin.land'); done(); } } } }; } }); }
// ---------------------------------------------------------------- scene base: node tree + one pointer path that never swallows a tap
class Scene3 extends Scene{ constructor(){ super(); this.root=new Node({}); this.world_=this.root.add(new Node({})); this.ui=this.root.add(new Node({})); this.pops=this.root.add(new Node({})); this.top=this.root.add(new Node({noPick:true})); this.bg='#62c9fd'; }
  popup(p){ this.pops.add(p); p.show(); return p; }
  update(dt){ this.root.tick(dt); this.tick&&this.tick(dt); }
  draw(c,dt){ this.back&&this.back(c,dt); this.root.draw(c); }
  // subclass hooks for touches on nothing / the world: worldDown(x,y) worldMove(x,y,dx,dy) worldUp(x,y,tap)
  down(x,y){ const n=this.root.pick(x,y); this.ptr={x0:x,y0:y,x,y,n,moved:false,sc:null}; let p=n; while(p&&!p.scroller) p=p.par; if(p){ this.ptr.sc=p; p.grab(); } if(n&&n!==p&&n.down) n.down(x,y); if(!n) this.worldDown&&this.worldDown(x,y); return !!n; }
  move(x,y){ const p=this.ptr; if(!p) return; const dx=x-p.x, dy=y-p.y; p.x=x; p.y=y; if(!p.moved&&Math.hypot(x-p.x0,y-p.y0)>(p.n&&p.n.slop||16)){ p.moved=true; if(p.sc&&p.n!==p.sc&&p.n.up&&!p.n.dragMe){ p.n.up(false); p.lost=true; } }
    if(p.n&&p.n.dragMe&&!p.lost) p.n.dragMe(x,y,dx,dy,p); else if(p.sc&&p.moved) p.sc.pull(p.sc.axis==='y'?dy:dx); else if(!p.n) this.worldMove&&this.worldMove(x,y,dx,dy,p); }
  up(x,y){ const p=this.ptr; if(!p) return; this.ptr=null; if(p.sc) p.sc.letGo(); if(p.n&&p.n!==p.sc&&!p.lost&&p.n.up){ const hit=this.root.pick(x,y); let h=hit; while(h&&h!==p.n) h=h.par; p.n.up(!!h||Math.hypot(x-p.x0,y-p.y0)<40,x,y,p); } if(!p.n) this.worldUp&&this.worldUp(x,y,!p.moved,p); }
  wheel(dy){ const s=this.wheelTarget; if(s) s.v+=dy*9; } }
// ---------------------------------------------------------------- scene flow. style 'duck' (enter/leave a place), 'zoom' (menus). A tap made during the change is replayed when the new scene is ready.
async function go3(make,style='zoom',o={}){ if(G.busy) return; G.pendingTap=null; if(style==='duck'&&window.duckGo) return duckGo(make,o); return fadeTo(make,o.zoom||1.05); }
// shown only when a menu needs more than 0.28 s to load (slow network)
class LoadDots extends Node{ constructor(o){ super(o); this.noPick=true; this.t=0; } tick(dt){ super.tick(dt); this.t+=dt; } paint(c){ const a=Math.min(1,this.t*6); c.globalAlpha*=a; c.fillStyle='rgba(16,34,80,.72)'; roundRect(c,-130,-60,260,120,60); c.fill(); c.fillStyle='#fff'; for(let i=0;i<3;i++){ c.beginPath(); c.arc(-60+i*60,-Math.max(0,Math.sin(this.t*7-i*.8))*20+6,16,0,7); c.fill(); } } }
V3.scenes={}; V3.open=async function(name,style='zoom',o={}){ const m=V3.scenes[name]; if(!m) return console.error('no scene',name); if(G.busy||V3.opening) return; const load=Promise.all([m.packs?V3.need(...m.packs):0,new Promise(r=>setTimeout(r,130))]);   // the tapped button finishes its jump before the screen changes (as in v2)
  if(style!=='duck'){ V3.opening=name; const sc=G.scene; let dots; const id=setTimeout(()=>{ if(sc&&sc.top) dots=sc.top.add(new LoadDots({x:W/2,y:H/2})); },280); try{ await load; }finally{ clearTimeout(id); V3.opening=null; dots&&dots.del(); } } return go3(()=>m(o),style,Object.assign({load},o)); };
Object.assign(window,{pulse3,Attract,onScreen,revealCards,popIn3,edgeStretch,v2release,Node,Img,Nine,Label,Rect,Spring,Btn,imgBtn,Scroll,Panel,Popup,CoinHud,giveCoins,wave,Scene3,go3,E3,FEEL});
})();
