// Minimal Spine 4.3 JSON runtime for Canvas2D (regions, meshes, clipping, IK, transform constraints,
// bone/slot/drawOrder/event/constraint timelines with bezier curves). Written for this demo.
(function(){
const DEG=Math.PI/180, RAD=180/Math.PI;
function hexColor(s){ if(!s) return [1,1,1,1]; const n=parseInt(s,16);
  if(s.length===8) return [((n>>>24)&255)/255,((n>>>16)&255)/255,((n>>>8)&255)/255,(n&255)/255];
  return [((n>>>16)&255)/255,((n>>>8)&255)/255,(n&255)/255,1]; }

// ---------- curves
function bezierValue(curve,ci,t0,v0,t1,v1,time){
  // curve: array, ci offset to [cx1,cy1,cx2,cy2]
  const cx1=curve[ci],cy1=curve[ci+1],cx2=curve[ci+2],cy2=curve[ci+3];
  // solve x(s)=time for s in [0,1]
  let lo=0,hi=1,s=0.5;
  for(let i=0;i<22;i++){ s=(lo+hi)/2; const u=1-s;
    const x=u*u*u*t0+3*u*u*s*cx1+3*u*s*s*cx2+s*s*s*t1; if(x<time) lo=s; else hi=s; }
  const u=1-s; return u*u*u*v0+3*u*u*s*cy1+3*u*s*s*cy2+s*s*s*v1;
}
// generic multi-value timeline evaluation
function evalKeys(keys,time,names,defs){
  // keys: [{time, name1:v, name2:v, curve}] ; returns array of values or null if before first
  const n=keys.length; if(!n) return null;
  const val=(k,i)=> (k[names[i]]!==undefined?k[names[i]]:defs[i]);
  const tk=k=>k.time||0;
  if(time<tk(keys[0])) return null;
  let i=0; while(i<n-1 && tk(keys[i+1])<=time) i++;
  const k0=keys[i];
  if(i===n-1) return names.map((_,j)=>val(k0,j));
  const k1=keys[i+1], t0=tk(k0), t1=tk(k1);
  const c=k0.curve;
  return names.map((_,j)=>{
    const v0=val(k0,j), v1=val(k1,j);
    if(c==='stepped') return v0;
    if(Array.isArray(c)) return bezierValue(c,j*4,t0,v0,t1,v1,time);
    return v0+(v1-v0)*(time-t0)/(t1-t0);
  });
}
function evalColor(keys,time){
  const n=keys.length; if(!n) return null; const tk=k=>k.time||0;
  if(time<tk(keys[0])) return null;
  let i=0; while(i<n-1 && tk(keys[i+1])<=time) i++;
  const c0=hexColor(keys[i].color);
  if(i===n-1) return c0;
  const c1=hexColor(keys[i+1].color), cv=keys[i].curve, t0=tk(keys[i]), t1=tk(keys[i+1]);
  return c0.map((v0,j)=>{ const v1=c1[j];
    if(cv==='stepped') return v0;
    if(Array.isArray(cv)) return bezierValue(cv,j*4,t0,v0,t1,v1,time);
    return v0+(v1-v0)*(time-t0)/(t1-t0); });
}

class Bone{
  constructor(d,parent){ this.d=d; this.name=d.name; this.parent=parent; this.children=[];
    this.length=d.length||0; this.inherit=d.inherit||d.transform||'normal'; this.setup(); this.a=1;this.b=0;this.c=0;this.d_=1;this.wx=0;this.wy=0; }
  setup(){ const d=this.d; this.x=d.x||0; this.y=d.y||0; this.rotation=d.rotation||0;
    this.scaleX=d.scaleX!==undefined?d.scaleX:1; this.scaleY=d.scaleY!==undefined?d.scaleY:1; this.shearX=d.shearX||0; this.shearY=d.shearY||0; }
  update(){
    const p=this.parent; let {x,y,rotation,scaleX,scaleY,shearX,shearY}=this;
    if(!p){ const rx=(rotation+shearX)*DEG, ry=(rotation+90+shearY)*DEG;
      this.a=Math.cos(rx)*scaleX; this.b=Math.cos(ry)*scaleY; this.c=Math.sin(rx)*scaleX; this.d_=Math.sin(ry)*scaleY; this.wx=x; this.wy=y; return; }
    let pa=p.a,pb=p.b,pc=p.c,pd=p.d_;
    this.wx=pa*x+pb*y+p.wx; this.wy=pc*x+pd*y+p.wy;
    switch(this.inherit){
      case 'normal': { const rx=(rotation+shearX)*DEG, ry=(rotation+90+shearY)*DEG;
        const la=Math.cos(rx)*scaleX, lb=Math.cos(ry)*scaleY, lc=Math.sin(rx)*scaleX, ld=Math.sin(ry)*scaleY;
        this.a=pa*la+pb*lc; this.b=pa*lb+pb*ld; this.c=pc*la+pd*lc; this.d_=pc*lb+pd*ld; return; }
      case 'onlyTranslation': { const rx=(rotation+shearX)*DEG, ry=(rotation+90+shearY)*DEG;
        this.a=Math.cos(rx)*scaleX; this.b=Math.cos(ry)*scaleY; this.c=Math.sin(rx)*scaleX; this.d_=Math.sin(ry)*scaleY; return; }
      case 'noRotationOrReflection': { let s=pa*pa+pc*pc, prx;
        if(s>0.0001){ s=Math.abs(pa*pd-pb*pc)/s; pb=pc*s; pd=pa*s; prx=Math.atan2(pc,pa)*RAD; } else { pa=0; pc=0; prx=90-Math.atan2(pd,pb)*RAD; }
        const rx=(rotation+shearX-prx)*DEG, ry=(rotation+shearY-prx+90)*DEG;
        const la=Math.cos(rx)*scaleX, lb=Math.cos(ry)*scaleY, lc=Math.sin(rx)*scaleX, ld=Math.sin(ry)*scaleY;
        this.a=pa*la-pb*lc; this.b=pa*lb-pb*ld; this.c=pc*la+pd*lc; this.d_=pc*lb+pd*ld; return; }
      case 'noScale': case 'noScaleOrReflection': { const r=rotation*DEG, cs=Math.cos(r), sn=Math.sin(r);
        let za=pa*cs+pb*sn, zc=pc*cs+pd*sn; let s=Math.sqrt(za*za+zc*zc); if(s>0.00001) s=1/s; za*=s; zc*=s; s=Math.sqrt(za*za+zc*zc);
        if(this.inherit==='noScale' && (pa*pd-pb*pc<0)) s=-s;
        const r2=Math.PI/2+Math.atan2(zc,za); const zb=Math.cos(r2)*s, zd=Math.sin(r2)*s;
        const sx=shearX*DEG, sy=(90+shearY)*DEG;
        const la=Math.cos(sx)*scaleX, lb=Math.cos(sy)*scaleY, lc=Math.sin(sx)*scaleX, ld=Math.sin(sy)*scaleY;
        this.a=za*la+zb*lc; this.b=za*lb+zb*ld; this.c=zc*la+zd*lc; this.d_=zc*lb+zd*ld; return; }
    }
  }
  updateTree(){ this.update(); for(const c of this.children) c.updateTree(); }
  childrenUpdate(){ for(const c of this.children) c.updateTree(); }
  localToWorld(x,y){ return [this.a*x+this.b*y+this.wx, this.c*x+this.d_*y+this.wy]; }
}

class SkeletonData{
  constructor(json,atlas,image){
    this.json=json; this.atlas=atlas; this.image=image;
    this.anims=json.animations||{};
    this.events=json.events||{};
  }
}

class Skeleton{
  constructor(data,skinName){
    this.data=data; const j=data.json;
    this.bones=[]; this.boneMap={};
    for(const bd of j.bones){ const p=bd.parent?this.boneMap[bd.parent]:null; const b=new Bone(bd,p); if(p) p.children.push(b); this.bones.push(b); this.boneMap[b.name]=b; }
    this.root=this.bones[0];
    this.slots=j.slots.map((s,i)=>({d:s,name:s.name,index:i,bone:this.boneMap[s.bone],color:hexColor(s.color),attachmentName:s.attachment||null,blend:s.blend||'normal'}));
    this.slotMap={}; for(const s of this.slots) this.slotMap[s.name]=s;
    this.drawOrder=this.slots.slice();
    // skins
    this.skins={}; for(const sk of j.skins) this.skins[sk.name]=sk.attachments||{};
    this.skinName=skinName||'default';
    // constraints
    this.ik=[]; this.tc=[];
    const cons=j.constraints||[];
    for(const c of cons){ if(c.type==='ik') this.ik.push(c); else if(c.type==='transform') this.tc.push(c); }
    for(const c of (j.ik||[])) this.ik.push(c);
    for(const c of (j.transform||[])) this.tc.push(c);
    this.tcState={}; for(const c of this.tc) this.tcState[c.name]=this.tcDefaults(c);
    this.ikState={}; for(const c of this.ik) this.ikState[c.name]={mix:c.mix!==undefined?c.mix:1};
    this.x=0; this.y=0; this.scale=1; this.alpha=1;
    this.setToSetupPose();
  }
  tcDefaults(c){ const p=c.properties||{}; const has=k=>p[k]!==undefined;
    const m=(k,def)=> c[k]!==undefined?c[k]:def;
    return { mixRotate:m('mixRotate',has('rotate')?1:(c.rotateMix!==undefined?c.rotateMix:0)),
      mixX:m('mixX',has('x')?1:0), mixY:m('mixY',has('y')?1:0), mixScaleX:m('mixScaleX',has('scaleX')?1:0),
      mixScaleY:m('mixScaleY',has('scaleY')?1:0), mixShearY:m('mixShearY',has('shearY')?1:0) }; }
  setSkin(n){ this.skinName=n; }
  getAttachment(slot,name){ if(!name) return null; const sk=this.skins[this.skinName], df=this.skins['default'];
    let a=sk&&sk[slot.name]&&sk[slot.name][name]; if(!a) a=df&&df[slot.name]&&df[slot.name][name]; if(a&&!a._name) a._name=name; return a||null; }
  setToSetupPose(){ for(const b of this.bones) b.setup(); for(const s of this.slots){ s.color=hexColor(s.d.color); s.attachmentName=s.d.attachment||null; } this.drawOrder=this.slots.slice();
    for(const c of this.tc) this.tcState[c.name]=this.tcDefaults(c); }
  updateWorld(){
    this.root.x=this.root.d.x||0; // root handled normally
    this.root.updateTree();
    for(const c of this.ik) this.applyIK(c);
    for(const c of this.tc) this.applyTC(c);
  }
  applyIK(c){ const mix=this.ikState[c.name].mix; if(!mix) return; const t=this.boneMap[c.target]; const bones=(c.bones||[]).map(n=>this.boneMap[n]);
    if(bones.length!==1||!t) return; const b=bones[0];
    const ang=Math.atan2(t.wy-b.wy,t.wx-b.wx), cur=Math.atan2(b.c,b.a); let r=ang-cur; if(c.bendPositive===false){}
    r=Math.atan2(Math.sin(r),Math.cos(r))*mix; const cs=Math.cos(r),sn=Math.sin(r);
    const a=b.a,bb=b.b,cc=b.c,d=b.d_; b.a=cs*a-sn*cc; b.b=cs*bb-sn*d; b.c=sn*a+cs*cc; b.d_=sn*bb+cs*d;
    if((c.stretch||c.compress) && b.length>0){ const dist=Math.hypot(t.wx-b.wx,t.wy-b.wy); const len=b.length*Math.hypot(b.a,b.c);
      if(len>0.0001){ let s=dist/len; if(!c.stretch&&s>1) s=1; if(!c.compress&&s<1) s=1; s=1+(s-1)*mix; b.a*=s; b.c*=s; } }
    b.childrenUpdate(); }
  applyTC(c){ const st0=this.tcState[c.name]; const src=this.boneMap[c.source||c.target]; if(!src) return;
    const P=c.properties; const st=P?{mixRotate:P.rotate?st0.mixRotate:0,mixX:P.x?st0.mixX:0,mixY:P.y?st0.mixY:0,mixScaleX:P.scaleX?st0.mixScaleX:0,mixScaleY:P.scaleY?st0.mixScaleY:0,mixShearY:P.shearY?st0.mixShearY:0}:st0;
    const offX=c.x||0, offY=c.y||0, offR=c.rotation||0;
    const ta=src.a,tb=src.b,tc=src.c,td=src.d_;
    for(const bn of (c.bones||[])){ const b=this.boneMap[bn]; if(!b) continue;
      if(st.mixRotate){ let r=Math.atan2(tc,ta)-Math.atan2(b.c,b.a)+offR*DEG; r=Math.atan2(Math.sin(r),Math.cos(r))*st.mixRotate;
        const cs=Math.cos(r),sn=Math.sin(r),a=b.a,bb=b.b,cc=b.c,d=b.d_; b.a=cs*a-sn*cc; b.b=cs*bb-sn*d; b.c=sn*a+cs*cc; b.d_=sn*bb+cs*d; }
      if(st.mixX||st.mixY){ const [x,y]=src.localToWorld(offX,offY); b.wx+=(x-b.wx)*st.mixX; b.wy+=(y-b.wy)*st.mixY; }
      if(st.mixScaleX){ let s=Math.hypot(b.a,b.c); if(s) { s=(s+(Math.hypot(ta,tc)-s)*st.mixScaleX)/s; b.a*=s; b.c*=s; } }
      if(st.mixScaleY){ let s=Math.hypot(b.b,b.d_); if(s){ s=(s+(Math.hypot(tb,td)-s)*st.mixScaleY)/s; b.b*=s; b.d_*=s; } }
      b.childrenUpdate(); }
  }
  // ----- animation
  applyAnim(name,time,loop,lastTime,onEvent){
    const A=this.data.anims[name]; if(!A) return;
    const dur=animDuration(A);
    let t=time; if(loop&&dur>0) t=time%dur; else t=Math.min(time,dur);
    this.setToSetupPose();
    for(const bn in (A.bones||{})){ const b=this.boneMap[bn]; if(!b) continue; const T=A.bones[bn];
      for(const tl in T){ const K=T[tl]; let v;
        switch(tl){
          case 'rotate': v=evalKeys(K,t,['value'],[0]); if(v) b.rotation=b.d.rotation?b.d.rotation+v[0]:v[0]; break;
          case 'translate': v=evalKeys(K,t,['x','y'],[0,0]); if(v){ b.x=(b.d.x||0)+v[0]; b.y=(b.d.y||0)+v[1]; } break;
          case 'translatex': v=evalKeys(K,t,['value'],[0]); if(v) b.x=(b.d.x||0)+v[0]; break;
          case 'translatey': v=evalKeys(K,t,['value'],[0]); if(v) b.y=(b.d.y||0)+v[0]; break;
          case 'scale': v=evalKeys(K,t,['x','y'],[1,1]); if(v){ b.scaleX=(b.d.scaleX!==undefined?b.d.scaleX:1)*v[0]; b.scaleY=(b.d.scaleY!==undefined?b.d.scaleY:1)*v[1]; } break;
          case 'scalex': v=evalKeys(K,t,['value'],[1]); if(v) b.scaleX=(b.d.scaleX!==undefined?b.d.scaleX:1)*v[0]; break;
          case 'scaley': v=evalKeys(K,t,['value'],[1]); if(v) b.scaleY=(b.d.scaleY!==undefined?b.d.scaleY:1)*v[0]; break;
          case 'shear': v=evalKeys(K,t,['x','y'],[0,0]); if(v){ b.shearX=(b.d.shearX||0)+v[0]; b.shearY=(b.d.shearY||0)+v[1]; } break;
          case 'shearx': v=evalKeys(K,t,['value'],[0]); if(v) b.shearX=(b.d.shearX||0)+v[0]; break;
          case 'sheary': v=evalKeys(K,t,['value'],[0]); if(v) b.shearY=(b.d.shearY||0)+v[0]; break;
          case 'inherit': { let i=0; while(i<K.length-1&&(K[i+1].time||0)<=t) i++; if((K[0].time||0)<=t) b.inherit=K[i].inherit||'normal'; break; }
        } } }
    for(const sn in (A.slots||{})){ const s=this.slotMap[sn]; if(!s) continue; const T=A.slots[sn];
      if(T.attachment){ const K=T.attachment; if(K.length && (K[0].time||0)<=t){ let i=0; while(i<K.length-1&&(K[i+1].time||0)<=t) i++; s.attachmentName=K[i].name===undefined?null:K[i].name; } }
      if(T.rgba){ const c=evalColor(T.rgba,t); if(c) s.color=c; }
      if(T.alpha){ const v=evalKeys(T.alpha,t,['value'],[1]); if(v) s.color=[s.color[0],s.color[1],s.color[2],v[0]]; }
      if(T.rgb){ const c=evalColor(T.rgb.map(k=>Object.assign({},k,{color:k.color+'ff'})),t); if(c) s.color=[c[0],c[1],c[2],s.color[3]]; }
    }
    if(A.drawOrder){ const K=A.drawOrder; if(K.length&&(K[0].time||0)<=t){ let i=0; while(i<K.length-1&&(K[i+1].time||0)<=t) i++; this.applyDrawOrder(K[i].offsets); } }
    const tcs=A.transform||A.constraints&&A.constraints.transform; if(tcs){ for(const cn in tcs){ const st=this.tcState[cn]; if(!st) continue; const K=tcs[cn];
        const v=evalKeys(K,t,['mixRotate','mixX','mixY','mixScaleX','mixScaleY','mixShearY'],[1,1,1,1,1,1]);
        if(v){ const vv=K.map(k=>k); // mixY defaults to mixX when absent
          st.mixRotate=v[0]; st.mixX=v[1]; st.mixY=(K[0].mixY===undefined)?v[1]:v[2]; st.mixScaleX=v[3]; st.mixScaleY=(K[0].mixScaleY===undefined)?v[3]:v[4]; st.mixShearY=v[5]; } } }
    if(A.ik){ for(const cn in A.ik){ const st=this.ikState[cn]; if(!st) continue; const v=evalKeys(A.ik[cn],t,['mix'],[1]); if(v) st.mix=v[0]; } }
    // events
    if(onEvent && A.events && lastTime!==undefined){
      let lt=lastTime, ct=time;
      if(loop&&dur>0){ const l0=lastTime%dur; const c0=time%dur; if(Math.floor(time/dur)>Math.floor(lastTime/dur)){ for(const e of A.events){ const et=e.time||0; if(et>l0) onEvent(e.name,e); } for(const e of A.events){ const et=e.time||0; if(et<=c0) onEvent(e.name,e); } return; } lt=l0; ct=c0; }
      for(const e of A.events){ const et=e.time||0; if(et>lt && et<=ct) onEvent(e.name,e); else if(lastTime===0&&et===0&&time>0&&lt===0) onEvent(e.name,e); }
    }
  }
  applyDrawOrder(offsets){ const N=this.slots.length; if(!offsets){ this.drawOrder=this.slots.slice(); return; }
    const order=new Array(N).fill(-1), unchanged=[]; let orig=0, ui=0;
    const so=this.slots;
    for(const o of offsets){ const si=this.slotMap[o.slot].index; while(orig!==si) unchanged.push(orig++); order[orig+o.offset]=orig++; }
    while(orig<N) unchanged.push(orig++);
    let u=unchanged.length; for(let i=N-1;i>=0;i--) if(order[i]===-1) order[i]=unchanged[--u];
    this.drawOrder=order.map(i=>so[i]); }
  // ----- render
  draw(ctx){
    const img=this.data.image, frames=this.data.atlas.frames; let clipEnd=null;
    ctx.save(); ctx.translate(this.x,this.y); ctx.scale(this.scale,-this.scale);
    const baseAlpha=this.alpha;
    for(const s of this.drawOrder){
      const at=this.getAttachment(s,s.attachmentName);
      if(at){ const type=at.type||'region'; const b=s.bone;
        if(type==='clipping'){ const v=this.worldVerts(at,b); ctx.save(); ctx.beginPath(); for(let i=0;i<v.length;i+=2){ if(i) ctx.lineTo(v[i],v[i+1]); else ctx.moveTo(v[i],v[i+1]); } ctx.closePath(); ctx.clip(); clipEnd=at.end; }
        else if(type==='region'){ const f=frames[at.path||at.name||at._name]; if(f){
            const a=s.color[3]*(at.color?hexColor(at.color)[3]:1)*baseAlpha; if(a>0.003){
            ctx.save(); ctx.globalAlpha=a; if(s.blend==='additive') ctx.globalCompositeOperation='lighter';
            ctx.transform(b.a,b.c,b.b,b.d_,b.wx,b.wy);
            ctx.translate(at.x||0,at.y||0); ctx.rotate((at.rotation||0)*DEG);
            const sx=at.scaleX!==undefined?at.scaleX:1, sy=at.scaleY!==undefined?at.scaleY:1;
            ctx.scale(sx,-sy); const w=at.width, h=at.height;
            ctx.drawImage(img,f[0],f[1],f[2],f[3],-w/2,-h/2,w,h); ctx.restore(); } } }
        else if(type==="mesh"){ const f=frames[at.path||at.name||at._name]; if(f){ const a=s.color[3]*baseAlpha; if(a>0.003) this.drawMesh(ctx,at,b,f,img,a,s.blend); } }
      }
      if(clipEnd && s.name===clipEnd){ ctx.restore(); clipEnd=null; }
    }
    if(clipEnd) ctx.restore();
    ctx.restore();
  }
  worldVerts(at,b){ const uvN=(at.uvs?at.uvs.length:(at.vertexCount||0)*2); const V=at.vertices; const out=[];
    const n= at.uvs? at.uvs.length/2 : at.vertexCount;
    if(V.length===n*2){ for(let i=0;i<V.length;i+=2){ out.push(b.a*V[i]+b.b*V[i+1]+b.wx, b.c*V[i]+b.d_*V[i+1]+b.wy); } return out; }
    let i=0; while(i<V.length){ const cnt=V[i++]; let wx=0,wy=0; for(let k=0;k<cnt;k++){ const bb=this.bones[V[i]], x=V[i+1], y=V[i+2], w=V[i+3]; i+=4; wx+=(bb.a*x+bb.b*y+bb.wx)*w; wy+=(bb.c*x+bb.d_*y+bb.wy)*w; } out.push(wx,wy); }
    return out; }
  drawMesh(ctx,at,b,f,img,alpha,blend){ const v=this.worldVerts(at,b), uv=at.uvs, tri=at.triangles; const fw=f[2], fh=f[3];
    ctx.save(); ctx.globalAlpha=alpha; if(blend==='additive') ctx.globalCompositeOperation='lighter';
    for(let i=0;i<tri.length;i+=3){ const i0=tri[i],i1=tri[i+1],i2=tri[i+2];
      let x0=v[i0*2],y0=v[i0*2+1],x1=v[i1*2],y1=v[i1*2+1],x2=v[i2*2],y2=v[i2*2+1];
      const u0=uv[i0*2]*fw,v0=uv[i0*2+1]*fh,u1=uv[i1*2]*fw,v1=uv[i1*2+1]*fh,u2=uv[i2*2]*fw,v2=uv[i2*2+1]*fh;
      // expand triangle slightly to hide seams
      const cx=(x0+x1+x2)/3, cy=(y0+y1+y2)/3, e=1.2;
      const ex=(x,y)=>{ const dx=x-cx,dy=y-cy,l=Math.hypot(dx,dy)||1; return [x+dx/l*e,y+dy/l*e]; };
      const [X0,Y0]=ex(x0,y0),[X1,Y1]=ex(x1,y1),[X2,Y2]=ex(x2,y2);
      const den=u0*(v1-v2)+u1*(v2-v0)+u2*(v0-v1); if(Math.abs(den)<1e-6) continue;
      const a=(x0*(v1-v2)+x1*(v2-v0)+x2*(v0-v1))/den, c=(x0*(u2-u1)+x1*(u0-u2)+x2*(u1-u0))/den, e_=(x0*(u1*v2-u2*v1)+x1*(u2*v0-u0*v2)+x2*(u0*v1-u1*v0))/den;
      const bb=(y0*(v1-v2)+y1*(v2-v0)+y2*(v0-v1))/den, d=(y0*(u2-u1)+y1*(u0-u2)+y2*(u1-u0))/den, ff=(y0*(u1*v2-u2*v1)+y1*(u2*v0-u0*v2)+y2*(u0*v1-u1*v0))/den;
      ctx.save(); ctx.beginPath(); ctx.moveTo(X0,Y0); ctx.lineTo(X1,Y1); ctx.lineTo(X2,Y2); ctx.closePath(); ctx.clip();
      ctx.transform(a,bb,c,d,e_,ff); ctx.drawImage(img,f[0],f[1],fw,fh,0,0,fw,fh); ctx.restore(); }
    ctx.restore(); }
}
function animDuration(A){ if(A._dur!==undefined) return A._dur; let m=0; const scan=o=>{ if(Array.isArray(o)) o.forEach(scan); else if(o&&typeof o==='object'){ if(typeof o.time==='number') m=Math.max(m,o.time); for(const k in o) if(typeof o[k]==='object') scan(o[k]); } }; scan(A); A._dur=m; return m; }

// Player: queue of animations
class SpinePlayer{
  constructor(data,skin){ this.sk=new Skeleton(data,skin); this.anim=null; this.time=0; this.loop=false; this.queue=[]; this.onEvent=null; this.onComplete=null; this.speed=1; }
  play(name,loop){ this.anim=name; this.time=0; this.last=0; this.loop=!!loop; this.done=false; this.firstFrame=true; this.queue=[]; return this; }
  then(name,loop){ this.queue.push([name,loop]); return this; }
  duration(name){ return animDuration(this.sk.data.anims[name||this.anim]); }
  update(dt){ if(!this.anim) return; const prev=this.time; this.time+=dt*this.speed; const dur=this.duration();
    if(!this.loop && this.time>=dur){ if(this.queue.length){ this.sk.applyAnim(this.anim,dur,false,prev,this.onEvent); const [n,l]=this.queue.shift(); const c=this.onComplete; const old=this.anim; this.anim=n; this.loop=l; this.time=this.time-dur; this.last=0; if(c) c(old); this.sk.applyAnim(this.anim,this.time,this.loop,0,this.onEvent); this.sk.updateWorld(); return; }
      if(!this.done){ this.done=true; this.sk.applyAnim(this.anim,dur,false,prev,this.onEvent); this.sk.updateWorld(); if(this.onComplete) this.onComplete(this.anim); return; } }
    const fe=this.firstFrame; this.firstFrame=false;
    this.sk.applyAnim(this.anim,this.time,this.loop,fe?-1e-9:prev,this.onEvent); this.sk.updateWorld(); }
  draw(ctx){ this.sk.draw(ctx); }
}
window.Spine={SkeletonData,Skeleton,SpinePlayer,animDuration};
})();
