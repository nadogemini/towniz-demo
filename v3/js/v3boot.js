// boot: core images + fonts + title first; each place loads its own pack on demand (V3.need)
// fetch the other places quietly, one after another, so opening them later is instant
async function preload(){ for(const n of ['map','index','shop','creator','house','room']) for(const k of (V3.scenes[n]&&V3.scenes[n].packs)||[]){ await new Promise(r=>setTimeout(r,350)); try{ await V3.need(k); }catch(e){ console.warn('pack',k,e); } } }
(async function(){
  initParticles(); decodeMasks();
  const q=new URLSearchParams(location.search), first=q.get('scene')||'title', fill=document.getElementById('fill');
  const V2ONLY=/^(em_|ch_|bm_|it_|bld_|item_|map_wave|map_city|ig_scene|ig_avatar|ig_pill|ig_bgcolor|igb_(?!face|pose)|tray_bar|pose\d|bd_(room|mask|world|clothes|furniture|cat_(window|bed|table|shelf|ward|bath)|tab_\d)|phone_frame|tile_weather|tile_day)/,
    LATER=/^(t10_|feat_|new_|newb_|chr_|pop_|pack_|myd_|mydb_|more_|idx_|btn_discord|btn_creator|search)/, all=Object.keys(ASSETS).filter(k=>!V2ONLY.test(k)), list=all.filter(k=>!LATER.test(k)).map(k=>[k,ASSETS[k].src]);
  if(q.get('dbg')) G.imgs=new Proxy(G.imgs,{get(t,k){ if(!(k in t)&&typeof k==='string') console.warn('IMG MISSING '+k); return t[k]; }});
  V3._p.v2index=null; V3.lazy.v2index=()=>loadImages(all.filter(k=>LATER.test(k)).map(k=>[k,ASSETS[k].src]),()=>{}); list.push(['__title',SPINE_DATA.title.img],['__duck',SPINE_DATA.duck.img]);
  await Promise.all([V3.fonts(),V3.need('core'),loadImages(list,p=>fill.style.width=(p*92).toFixed(0)+'%')]); fill.style.width='100%';
  if(q.get('night')) S3.night=G.night=true; if(q.get('coins')) S3.coins=+q.get('coins');
  const make=V3.scenes[first]||V3.scenes.title; if(make.packs) await V3.need(...make.packs);
  const boot=document.getElementById('boot'); document.getElementById('tap').style.display='block';
  const start=()=>{ boot.removeEventListener('pointerdown',start); Sound.init(); Sound.resume(); boot.style.transition='opacity .3s'; boot.style.opacity='0'; setTimeout(()=>boot.remove(),320); G.scene=make(); G.scene.enter(); if(first!=='title') G.scene.afterIn&&G.scene.afterIn(); preload(); };
  boot.addEventListener('pointerdown',start); window.__start=start; document.title='done'; requestAnimationFrame(frame);
})();
