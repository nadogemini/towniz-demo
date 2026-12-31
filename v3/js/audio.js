// v2 build. Hybrid audio: UI/SFX/jingles are synthesized with WebAudio (original demo sounds);
// background music per scene is CC0 tracks from OpenGameArt, embedded as base64 (see CREDITS_AUDIO.txt).
(function(){
let ctx=null, master, sfxBus, musBus, ambBus, sampBus, musLP, comp, noiseBuf, brownBuf, verb;
const MUS={}, FILEBUF={};
const FILEGAIN={ playPress:1.0, duckIn:0.8, duckOut:0.8 };
const R=(a,b)=>a+Math.random()*(b-a);
const midi=n=>440*Math.pow(2,(n-69)/12);
function init(){
  if(ctx) return ctx;
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  comp=ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4; comp.connect(ctx.destination);
  master=ctx.createGain(); master.gain.value=0.9; master.connect(comp);
  sfxBus=ctx.createGain(); sfxBus.gain.value=0.85; sfxBus.connect(master);
  musBus=ctx.createGain(); musBus.gain.value=0.0;
  ambBus=ctx.createGain(); ambBus.gain.value=0.0; ambBus.connect(master);
  musLP=ctx.createBiquadFilter(); musLP.type='lowpass'; musLP.frequency.value=20000; musLP.Q.value=0.8; musLP.connect(master);
  sampBus=ctx.createGain(); sampBus.gain.value=0.55; sampBus.connect(musLP); musBus.connect(musLP);
  for(const k in (window.SFXFILES||{})) ctx.decodeAudioData(b64buf(SFXFILES[k])).then(b=>FILEBUF[k]=b).catch(e=>console.warn('sfx',k,e));
  decodeMusic(); decode2();
  // small reverb (feedback delay network-ish)
  verb=ctx.createConvolver(); verb.buffer=makeIR(1.6); const vg=ctx.createGain(); vg.gain.value=0.22; verb.connect(vg); vg.connect(master);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  brownBuf=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate); const e=brownBuf.getChannelData(0); let last=0; for(let i=0;i<e.length;i++){ last=(last+0.02*(Math.random()*2-1))/1.02; e[i]=last*3.5; }
  return ctx;
}
function makeIR(sec){ const n=Math.floor(ctx.sampleRate*sec), b=ctx.createBuffer(2,n,ctx.sampleRate); for(let c=0;c<2;c++){ const d=b.getChannelData(c); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2); } return b; }
function now(){ return ctx.currentTime; }
function g(v=0){ const n=ctx.createGain(); n.gain.value=v; return n; }
function out(node,bus,wet=0){ node.connect(bus||sfxBus); if(wet){ const w=g(wet); node.connect(w); w.connect(verb); } }
function env(gn,t,a,peak,d,sustain=0){ gn.gain.cancelScheduledValues(t); gn.gain.setValueAtTime(0.0001,t); gn.gain.exponentialRampToValueAtTime(Math.max(peak,0.0002),t+a); gn.gain.exponentialRampToValueAtTime(Math.max(sustain,0.0001),t+a+d); }
function osc(type,f,t,dur){ const o=ctx.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); o.start(t); o.stop(t+dur+0.05); return o; }
function noise(t,dur,buf){ const s=ctx.createBufferSource(); s.buffer=buf||noiseBuf; s.loop=true; s.start(t,Math.random()*1.5); s.stop(t+dur+0.05); return s; }
function filt(type,f,q=1){ const b=ctx.createBiquadFilter(); b.type=type; b.frequency.value=f; b.Q.value=q; return b; }
function pan(p){ if(!ctx.createStereoPanner) return g(1); const s=ctx.createStereoPanner(); s.pan.value=p; return s; }

// ---------------- instruments
function bell(f,t,vol=0.3,dur=1.2,bus,wet=0.35){ const c=osc('sine',f,t,dur), m=osc('sine',f*3.5,t,dur), mg=g(f*2.2), a=g();
  mg.gain.setValueAtTime(f*2.2,t); mg.gain.exponentialRampToValueAtTime(1,t+dur*0.7); m.connect(mg); mg.connect(c.frequency);
  const p2=osc('sine',f*2.76,t,dur*0.5), a2=g(); env(a2,t,0.003,vol*0.25,dur*0.35); p2.connect(a2);
  env(a,t,0.003,vol,dur); c.connect(a); out(a,bus,wet); out(a2,bus,wet); }
function pluck(f,t,vol=0.25,dur=0.45,bus,wet=0.2,type='triangle'){ const o=osc(type,f,t,dur), lp=filt('lowpass',f*6,0.7), a=g();
  lp.frequency.setValueAtTime(f*8,t); lp.frequency.exponentialRampToValueAtTime(f*1.5,t+dur); env(a,t,0.004,vol,dur); o.connect(lp); lp.connect(a); out(a,bus,wet); }
function marimba(f,t,vol=0.28,bus,wet=0.15){ const o=osc('sine',f,t,0.5), o2=osc('sine',f*4,t,0.15), a=g(), a2=g(); env(a,t,0.002,vol,0.42); env(a2,t,0.001,vol*0.35,0.08); o.connect(a); o2.connect(a2); out(a,bus,wet); out(a2,bus,wet); }
function bass(f,t,vol=0.3,dur=0.35,bus){ const o=osc('sine',f,t,dur), o2=osc('triangle',f*2,t,dur), a=g(), a2=g(); env(a,t,0.01,vol,dur); env(a2,t,0.01,vol*0.2,dur*0.6); o.connect(a); o2.connect(a2); out(a,bus); out(a2,bus); }
function pad(fs,t,dur,vol=0.06,bus){ for(const f of fs){ for(const dt of [-6,6]){ const o=osc('sawtooth',f,t,dur); o.detune.value=dt; const lp=filt('lowpass',900,0.5), a=g();
  a.gain.setValueAtTime(0.0001,t); a.gain.linearRampToValueAtTime(vol,t+0.4); a.gain.setValueAtTime(vol,t+dur-0.4); a.gain.linearRampToValueAtTime(0.0001,t+dur); o.connect(lp); lp.connect(a); out(a,bus,0.3); } } }
function shaker(t,vol=0.05,bus,dur=0.06){ const n=noise(t,dur), hp=filt('highpass',7000,0.7), a=g(); env(a,t,0.003,vol,dur); n.connect(hp); hp.connect(a); out(a,bus); }
function sleigh(t,vol=0.06,bus){ const n=noise(t,0.12), bp=filt('bandpass',8500,3), a=g(); env(a,t,0.002,vol,0.1); n.connect(bp); bp.connect(a); out(a,bus);
  for(let i=0;i<2;i++){ const o=osc('sine',R(5200,7800),t,0.12), b=g(); env(b,t,0.001,vol*0.25,0.09); o.connect(b); out(b,bus); } }
function bubble(t,f,vol){ const o=osc('sine',f,t,0.14), a=g(); o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f*1.8,t+0.08); env(a,t,0.004,vol,0.1); const lp=filt('lowpass',2200,0.5); o.connect(a); a.connect(lp); out(lp,null,0.35); }
function kick(t,vol=0.25,bus){ const o=osc('sine',120,t,0.2), a=g(); o.frequency.exponentialRampToValueAtTime(45,t+0.12); env(a,t,0.002,vol,0.18); o.connect(a); out(a,bus); }

// ---------------- SFX
let juice=true; const vary=(p=1,v=0.07)=>p*(1+R(-v,v));
const SFX={
  click(){ // baseline Towniz: one identical short thump for everything
    const t=now(), o=osc('sine',95,t,0.06), a=g(); env(a,t,0.001,0.35,0.05); o.connect(a); out(a); },
  press(){ const t=now(), o=osc('sine',vary(900),t,0.05), a=g(); o.frequency.exponentialRampToValueAtTime(500,t+0.04); env(a,t,0.001,0.12,0.04); o.connect(a); out(a); },
  pop(p=1){ const t=now(), f=vary(620*p), o=osc('sine',f,t,0.14), a=g(); o.frequency.setValueAtTime(f*0.6,t); o.frequency.exponentialRampToValueAtTime(f*1.6,t+0.03); o.frequency.exponentialRampToValueAtTime(f*0.9,t+0.12);
    env(a,t,0.002,0.42,0.12); o.connect(a); out(a,null,0.08); const n=noise(t,0.02), hp=filt('highpass',4000), b=g(); env(b,t,0.001,0.08,0.015); n.connect(hp); hp.connect(b); out(b); },
  bloop(p=1){ const t=now(), f=vary(300*p), o=osc('triangle',f,t,0.22), a=g(); o.frequency.exponentialRampToValueAtTime(f*2.4,t+0.14); env(a,t,0.004,0.32,0.2); o.connect(a); out(a,null,0.15); },
  boing(p=1){ const t=now(), f=vary(260*p), o=osc('sine',f,t,0.5), a=g(), l=osc('sine',16,t,0.5), lg=g(f*0.18);
    o.frequency.setValueAtTime(f*0.7,t); o.frequency.exponentialRampToValueAtTime(f*1.9,t+0.09); o.frequency.exponentialRampToValueAtTime(f*1.2,t+0.45);
    lg.gain.setValueAtTime(f*0.25,t); lg.gain.exponentialRampToValueAtTime(1,t+0.45); l.connect(lg); lg.connect(o.frequency); env(a,t,0.004,0.36,0.45); o.connect(a); out(a,null,0.15); },
  chime(n=84){ const t=now(); bell(midi(n),t,0.22,1.0); bell(midi(n+7),t+0.07,0.12,0.9); },
  note(n=72){ const t=now(); marimba(midi(n),t,0.32); bell(midi(n+12),t,0.08,0.6); },
  sparkle(){ const t=now(); const sc=[0,2,4,7,9]; for(let i=0;i<5;i++){ const f=midi(96+sc[(Math.random()*5)|0]+(i>2?12:0)); const o=osc('sine',f,t+i*0.045,0.12), a=g(); env(a,t+i*0.045,0.002,0.07,0.1); o.connect(a); out(a,null,0.5); } },
  whoosh(up=true,len=0.35,vol=0.28){ const t=now(), n=noise(t,len), bp=filt('bandpass',up?400:2600,1.4), a=g();
    bp.frequency.setValueAtTime(up?350:2800,t); bp.frequency.exponentialRampToValueAtTime(up?2800:350,t+len); a.gain.setValueAtTime(0.0001,t); a.gain.linearRampToValueAtTime(vol,t+len*0.4); a.gain.exponentialRampToValueAtTime(0.0001,t+len);
    n.connect(bp); bp.connect(a); out(a,null,0.2); },
  thud(p=1){ const t=now(), o=osc('sine',vary(150*p),t,0.2), a=g(); o.frequency.exponentialRampToValueAtTime(48,t+0.14); env(a,t,0.002,0.5,0.17); o.connect(a); out(a);
    const n=noise(t,0.06), lp=filt('lowpass',700), b=g(); env(b,t,0.001,0.18,0.05); n.connect(lp); lp.connect(b); out(b); },
  squish(){ const t=now(), n=noise(t,0.2), bp=filt('bandpass',1400,4), a=g(); bp.frequency.exponentialRampToValueAtTime(300,t+0.18); env(a,t,0.005,0.35,0.18); n.connect(bp); bp.connect(a); out(a);
    const o=osc('sine',vary(340),t,0.18), b=g(); o.frequency.exponentialRampToValueAtTime(140,t+0.16); env(b,t,0.003,0.2,0.15); o.connect(b); out(b); },
  clink(){ const t=now(); for(const f of [vary(2350),vary(3720),vary(5150)]){ const o=osc('sine',f,t,0.35), a=g(); env(a,t,0.001,0.09,0.3); o.connect(a); out(a,null,0.3); } },
  rustle(){ const t=now(); for(let i=0;i<3;i++){ const n=noise(t+i*0.05,0.06), hp=filt('bandpass',R(2500,5000),0.8), a=g(); env(a,t+i*0.05,0.004,0.14,0.05); n.connect(hp); hp.connect(a); out(a); } },
  knock(){ const t=now(); for(let i=0;i<2;i++){ const o=osc('triangle',vary(210),t+i*0.11,0.1), a=g(); o.frequency.exponentialRampToValueAtTime(120,t+i*0.11+0.08); env(a,t+i*0.11,0.001,0.35,0.08); o.connect(a); out(a,null,0.1); } },
  tick(i=0){ const t=now(), o=osc('square',1600+i*120,t,0.03), lp=filt('lowpass',3500), a=g(); env(a,t,0.001,0.05,0.025); o.connect(lp); lp.connect(a); out(a); },
  coin(){ const t=now(); [83,88].forEach((n,i)=>{ const o=osc('square',midi(n),t+i*0.07,0.25), lp=filt('lowpass',5000), a=g(); env(a,t+i*0.07,0.002,0.08,i?0.25:0.07); o.connect(lp); lp.connect(a); out(a,null,0.2); }); },
  quack(){ const t=now(); for(let i=0;i<2;i++){ const t0=t+i*0.16, o=osc('sawtooth',vary(420),t0,0.13), b1=filt('bandpass',1100,5), b2=filt('bandpass',2600,6), a=g();
    o.frequency.exponentialRampToValueAtTime(300,t0+0.12); env(a,t0,0.01,0.22,0.11); o.connect(b1); o.connect(b2); b1.connect(a); b2.connect(a); out(a,null,0.1); } },
  jingle(){ const t=now(); for(let i=0;i<10;i++) sleigh(t+i*0.055+R(0,0.02),0.09); bell(midi(91),t+0.05,0.1,0.8); bell(midi(96),t+0.22,0.08,0.8); },
  giggle(p=1){ const t=now(); const n=4+((Math.random()*3)|0); for(let i=0;i<n;i++){ const t0=t+i*0.085, f=vary(520*p*(1+0.15*Math.sin(i*1.7)),0.1), o=osc('triangle',f,t0,0.08), bp=filt('peaking',1800,2), a=g();
    bp.gain.value=8; o.frequency.exponentialRampToValueAtTime(f*1.25,t0+0.06); env(a,t0,0.008,0.2,0.07); o.connect(bp); bp.connect(a); out(a,null,0.1); } },
  hum(){ const t=now(); const seq=[0,4,7,12]; seq.forEach((s,i)=>{ const o=osc('triangle',midi(72+s),t+i*0.06,0.12), a=g(); env(a,t+i*0.06,0.005,0.12,0.11); o.connect(a); out(a,null,0.2); }); },
  bang(){ const t=now(); kick(t,0.45); const n=noise(t,0.25), lp=filt('lowpass',1800), a=g(); env(a,t,0.002,0.35,0.22); n.connect(lp); lp.connect(a); out(a,null,0.2); },
  explosion(){ const t=now(); kick(t,0.6); const n=noise(t,0.9,brownBuf), lp=filt('lowpass',900), a=g(); env(a,t,0.005,0.7,0.8); n.connect(lp); lp.connect(a); out(a,null,0.3);
    for(let i=0;i<8;i++){ const tt=t+0.1+i*0.06, o=osc('sine',midi(84+[0,4,7,12,16,19,24,28][i]),tt,0.2), b=g(); env(b,tt,0.002,0.08,0.18); o.connect(b); out(b,null,0.5); } },
  // duck transition: soft underwater dive (plunge, muffled rumble, bubble trail) and a gentle resurface
  dive(){ const t=now();
    const n=noise(t,0.6), lp=filt('lowpass',1500,0.7), a=g(); lp.frequency.setValueAtTime(1500,t); lp.frequency.exponentialRampToValueAtTime(220,t+0.45); env(a,t,0.03,0.2,0.5); n.connect(lp); lp.connect(a); out(a,null,0.25);
    const o=osc('sine',300,t,0.35), b=g(); o.frequency.exponentialRampToValueAtTime(85,t+0.3); env(b,t,0.012,0.22,0.3); o.connect(b); out(b,null,0.2);
    const r=noise(t,2.0,brownBuf), rl=filt('lowpass',240,0.6), rg=g(); rg.gain.setValueAtTime(0.0001,t); rg.gain.linearRampToValueAtTime(0.3,t+0.35); rg.gain.setValueAtTime(0.3,t+1.3); rg.gain.linearRampToValueAtTime(0.0001,t+1.95); r.connect(rl); rl.connect(rg); out(rg);
    let tt=t+0.1; for(let i=0;i<16;i++){ bubble(tt,R(420,1000)*(1+i*0.025),R(0.035,0.075)*(1-i/22)); tt+=R(0.04,0.1); } },
  emerge(){ const t=now();
    for(let i=0;i<9;i++) bubble(t+i*R(0.03,0.06),R(700,1500),R(0.03,0.06)*(1-i/12));
    const o=osc('sine',170,t+0.25,0.2), a=g(); o.frequency.setValueAtTime(170,t+0.25); o.frequency.exponentialRampToValueAtTime(430,t+0.38); env(a,t+0.25,0.008,0.13,0.16); o.connect(a); out(a,null,0.25);
    const n=noise(t+0.27,0.2), hp=filt('bandpass',2600,0.8), b=g(); env(b,t+0.27,0.01,0.045,0.18); n.connect(hp); hp.connect(b); out(b,null,0.3); },
  playPress(){ const t=now();
    // short elegant sting: harp-like arpeggio up, then a shimmering chord that fades out (~2.4s)
    const arp=[60,64,67,72,76,79,84];
    arp.forEach((n,i)=>{ const tt=t+i*0.055; pluck(midi(n),tt,0.16,1.2,null,0.45,'triangle'); bell(midi(n+12),tt,0.05,0.9,null,0.5); });
    const t2=t+0.42;
    [72,76,79,83,86].forEach((n,i)=>bell(midi(n),t2+i*0.012,0.11,2.2,null,0.55));
    // soft warm pad swell under it (no drum, no sub)
    [60,64,67,71].forEach(n=>{ for(const dt of [-7,7]){ const o=osc('sawtooth',midi(n),t,2.6); o.detune.value=dt; const lp=filt('lowpass',1400,0.4), a=g();
      a.gain.setValueAtTime(0.0001,t); a.gain.linearRampToValueAtTime(0.03,t+0.5); a.gain.exponentialRampToValueAtTime(0.0001,t+2.5); o.connect(lp); lp.connect(a); out(a,null,0.6); } });
    // sparkle tail
    for(let i=0;i<6;i++){ const tt=t2+0.15+i*0.11, f=midi(91+[0,4,7,12,7,16][i]), o=osc('sine',f,tt,0.4), a=g(); env(a,tt,0.003,0.04*(1-i/7),0.35); o.connect(a); out(a,null,0.7); } },
  confirm(){ const t=now(); [76,83,88].forEach((n,i)=>bell(midi(n),t+i*0.06,0.16,0.7)); },
  blocked(){ const t=now(); [55,50].forEach((n,i)=>{ const o=osc('triangle',midi(n),t+i*0.1,0.12), a=g(); env(a,t+i*0.1,0.005,0.2,0.1); o.connect(a); out(a); }); },
  card(){ const t=now(); const n=noise(t,0.07), bp=filt('bandpass',3000,1.2), a=g(); env(a,t,0.002,0.18,0.06); n.connect(bp); bp.connect(a); out(a); SFX.pop(1.3); },
  slide(open=true){ SFX.whoosh(open,0.3,0.22); const t=now(), o=osc('sine',open?300:700,t,0.25), a=g(); o.frequency.exponentialRampToValueAtTime(open?700:300,t+0.22); env(a,t,0.01,0.08,0.22); o.connect(a); out(a); },
  wind(){ const t=now(), n=noise(t,1.4,brownBuf), bp=filt('bandpass',500,0.6), a=g(); bp.frequency.linearRampToValueAtTime(1200,t+0.7); bp.frequency.linearRampToValueAtTime(400,t+1.4); a.gain.setValueAtTime(0.0001,t); a.gain.linearRampToValueAtTime(0.5,t+0.5); a.gain.linearRampToValueAtTime(0.0001,t+1.4); n.connect(bp); bp.connect(a); out(a); },
  night(){ const t=now(); [79,76,72,67].forEach((n,i)=>bell(midi(n),t+i*0.12,0.12,1.0)); },
  day(){ const t=now(); [67,72,76,79].forEach((n,i)=>bell(midi(n),t+i*0.1,0.12,1.0)); },
  scrollTick(){ const t=now(), o=osc('sine',2400,t,0.02), a=g(); env(a,t,0.001,0.02,0.015); o.connect(a); out(a); },
  lift(p=1){ const t=now(), f=vary(330*p), o=osc('sine',f,t,0.2), a=g(); o.frequency.exponentialRampToValueAtTime(f*2,t+0.15); env(a,t,0.005,0.2,0.16); o.connect(a); out(a,null,0.1); },
};
// ---------------- music
// ---- extra instruments for music
function epiano(f,t,vol,dur,bus){ const c=osc('sine',f,t,dur), m=osc('sine',f,t,dur), mg=g(f*1.4), a=g(); mg.gain.setValueAtTime(f*1.6,t); mg.gain.exponentialRampToValueAtTime(f*0.15,t+0.4); m.connect(mg); mg.connect(c.frequency);
  const tr=osc('sine',4.2,t,dur), tg=g(vol*0.25); tr.connect(tg); tg.connect(a.gain); env(a,t,0.008,vol,dur); c.connect(a); out(a,bus,0.35); }
function hat(t,vol,bus,open=false){ const n=noise(t,open?0.25:0.05), hp=filt('highpass',8000,0.7), a=g(); env(a,t,0.001,vol,open?0.22:0.04); n.connect(hp); hp.connect(a); out(a,bus); }
function clap(t,vol,bus){ for(let i=0;i<3;i++){ const tt=t+i*0.011, n=noise(tt,0.08), bp=filt('bandpass',1500,1.5), a=g(); env(a,tt,0.001,vol*(i===2?1:0.6),i===2?0.12:0.01); n.connect(bp); bp.connect(a); out(a,bus,0.2); } }
function snareSoft(t,vol,bus){ const n=noise(t,0.12), bp=filt('bandpass',2200,0.9), a=g(); env(a,t,0.002,vol,0.1); n.connect(bp); bp.connect(a); out(a,bus,0.25); const o=osc('triangle',190,t,0.08), b=g(); env(b,t,0.001,vol*0.6,0.07); o.connect(b); out(b,bus); }
function funkBass(f,t,vol,dur,bus){ const o=osc('sawtooth',f,t,dur), lp=filt('lowpass',f*3,4), a=g(); lp.frequency.setValueAtTime(f*7,t); lp.frequency.exponentialRampToValueAtTime(f*1.5,t+dur*0.8); env(a,t,0.004,vol,dur); o.connect(lp); lp.connect(a); out(a,bus); const s=osc('sine',f,t,dur), b=g(); env(b,t,0.004,vol*0.8,dur); s.connect(b); out(b,bus); }
function lead(f,t,vol,dur,bus){ const o=osc('square',f,t,dur), lp=filt('lowpass',2600,1), a=g(); env(a,t,0.004,vol,dur); o.connect(lp); lp.connect(a); out(a,bus,0.25); const o2=osc('square',f*1.005,t,dur), b=g(); env(b,t,0.004,vol*0.5,dur); o2.connect(lp); }
function strum(fs,t,vol,dur,bus,dir=1){ (dir>0?fs:fs.slice().reverse()).forEach((f,i)=>pluck(f,t+i*0.018,vol,dur,bus,0.25,'triangle')); }
function kalimba(f,t,vol,bus){ const o=osc('sine',f,t,0.9), o2=osc('sine',f*5.4,t,0.12), a=g(), b=g(); env(a,t,0.002,vol,0.8); env(b,t,0.001,vol*0.3,0.08); o.connect(a); o2.connect(b); out(a,bus,0.4); out(b,bus,0.4); }
// ---- songs: 16 steps per bar
const CH=n=>n.map(midi);
const SONGS={
  // festive title theme
  title:{bpm:132,steps:16,bars:4,chords:[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],
    mel:[76,0,0,0,79,0,76,0,74,0,72,0,74,0,0,0, 72,0,0,0,76,0,72,0,71,0,69,0,67,0,0,0, 69,0,0,0,72,0,69,0,67,0,65,0,64,0,0,0, 67,0,69,0,71,0,72,0,74,0,0,0,71,0,0,0],
    play(st,t,spb,ch,bar,s){ const m=this.mel[st]; if(m) bell(midi(m),t,0.16,0.9,musBus,0.35);
      if(s===0) pad(CH(ch),t,spb*16,0.022,musBus); if(s%8===0) bass(midi(ch[0]-24),t,0.2,spb*6,musBus); if(s%8===4) bass(midi(ch[0]-17),t,0.12,spb*3,musBus);
      if(s%4===2) pluck(midi(ch[(s>>2)%3]+12),t,0.05,0.25,musBus,0.2,'sine'); if(s%2===0) sleigh(t,s%4===0?0.03:0.018,musBus); } },
  // main map: happy & harmonious – ukulele strums, glockenspiel, soft claps
  map:{bpm:104,steps:16,bars:8,chords:[[60,64,67,72],[55,59,62,67],[57,60,64,69],[53,57,60,65],[60,64,67,72],[55,59,62,67],[53,57,60,65],[55,59,62,65]],
    mel:[79,0,0,76,0,0,74,0,76,0,0,0,72,0,0,0, 74,0,0,74,0,76,0,79,0,0,74,0,0,0,0,0, 76,0,0,72,0,0,69,0,72,0,0,74,76,0,0,0, 77,0,76,0,74,0,72,0,74,0,0,0,0,0,0,0,
         79,0,0,76,0,0,74,0,76,0,0,0,79,0,81,0, 79,0,0,0,74,0,0,0,71,0,74,0,0,0,0,0, 72,0,0,69,0,0,72,0,77,0,0,76,74,0,72,0, 74,0,0,0,71,0,0,0,72,0,0,0,0,0,0,0],
    play(st,t,spb,ch,bar,s){ const m=this.mel[st%128]; if(m){ bell(midi(m+12),t,0.07,0.7,musBus,0.35); marimba(midi(m),t,0.16,musBus,0.25); }
      const F=CH(ch); if([0,3,6,10,12].includes(s)) strum(F,t,s===0?0.07:0.05,0.6,musBus,s%2?-1:1);
      if(s===0||s===8) bass(midi(ch[0]-24),t,0.22,spb*5,musBus); if(s===6||s===14) bass(midi(ch[2]-24),t,0.12,spb*2,musBus);
      if(s===4||s===12) clap(t,0.06,musBus); if(s%2===0) shaker(t,s%4===0?0.025:0.015,musBus); } },
  // shop (index): funky, upbeat, exciting – four-on-floor, slap bass, square lead, stabs
  index:{bpm:126,steps:16,bars:4,chords:[[62,65,69,72],[55,59,62,65],[60,64,67,71],[57,61,64,67]],
    bassl:[0,0,12,0,0,12,0,10, 0,0,12,0,7,0,10,12],
    mel:[81,0,0,81,0,79,81,0,0,84,0,81,0,79,0,0, 79,0,0,79,0,77,79,0,0,83,0,79,0,77,0,0, 76,0,79,0,83,0,79,0,84,0,83,0,79,0,76,0, 73,0,76,0,79,0,76,0,81,0,0,79,0,76,0,0],
    play(st,t,spb,ch,bar,s){ const m=this.mel[st]; if(m) lead(midi(m),t,0.05,spb*0.9,musBus);
      if(s%4===0) kick(t,0.28,musBus); if(s===4||s===12) clap(t,0.11,musBus); if(s%4===2) hat(t,0.05,musBus,true); else if(s%2===1) hat(t,0.03,musBus);
      const bl=this.bassl[s]; if(s%2===0||bl) funkBass(midi(ch[0]-24+bl),t,0.13,spb*0.8,musBus);
      if(s===2||s===7||s===10) { for(const f of CH(ch)) pluck(f,t,0.035,0.18,musBus,0.15,'sawtooth'); } } },
  // ingame (grocery): chill lo-fi – e-piano maj7 chords, soft swung drums, kalimba
  shop:{bpm:80,steps:16,bars:4,swing:0.18,chords:[[65,69,72,76],[64,67,71,74],[62,65,69,72],[60,64,67,71]],
    mel:[0,0,81,0,0,0,79,0,0,0,76,0,0,0,0,0, 0,0,79,0,0,0,76,0,0,74,0,0,0,0,0,0, 0,0,77,0,0,0,76,0,0,0,72,0,0,0,74,0, 0,0,0,0,76,0,0,0,72,0,0,0,0,0,0,0],
    play(st,t,spb,ch,bar,s){ const m=this.mel[st]; if(m) kalimba(midi(m),t,0.11,musBus);
      if(s===0) CH(ch).forEach((f,i)=>epiano(f,t+i*0.02,0.05,spb*14,musBus)); if(s===10) CH(ch).slice(1).forEach((f,i)=>epiano(f,t+i*0.02,0.03,spb*5,musBus));
      if(s===0||s===7||s===10) kick(t,s===0?0.2:0.14,musBus); if(s===4||s===12) snareSoft(t,0.06,musBus); if(s%2===0) hat(t,s%4===0?0.022:0.014,musBus);
      if(s===0) bass(midi(ch[0]-24),t,0.2,spb*6,musBus); if(s===8) bass(midi(ch[2]-24),t,0.14,spb*5,musBus); } },
  trans:{bpm:140,steps:16,bars:1,chords:[[60,64,67]],mel:[84,0,88,0,91,0,96,0,91,0,88,0,84,0,0,0],
    play(st,t,spb,ch,bar,s){ const m=this.mel[s]; if(m) bell(midi(m),t,0.1,0.6,musBus,0.35); if(s%2===0) sleigh(t,0.02,musBus); } }
};
let cur=null, step=0, nextT=0, timer=null, curName=null;
function schedule(){ if(!cur) return; const spb=60/cur.bpm/4;
  while(nextT<ctx.currentTime+0.25){ const total=cur.steps*cur.bars, st=step%total, s=st%cur.steps, bar=Math.floor(st/cur.steps)%cur.chords.length;
    let t=nextT; if(cur.swing&&s%2===1) t+=spb*cur.swing;
    try{ cur.play(st,t,spb,cur.chords[bar],bar,s); }catch(e){ console.warn(e); }
    nextT+=spb; step++; } }
// ---------------- sample music
function b64buf(s){ const bin=atob(s), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u.buffer; }
const MUSB=window.__MUSIC_BASE||'js/', mReq={};
function decodeMusic(){}                                    // full-length songs: each one is fetched and decoded only when its scene needs it
function decodeOne(k){ if(MUS[k]||mReq[k]==='dec') return; mReq[k]='dec'; ctx.decodeAudioData(b64buf(MUSICDATA[k].b64)).then(b=>{ MUS[k]=b; mReq[k]=0; if(pendingMusic===k&&curName===k){ pendingMusic=null; startMusic(k); } }).catch(e=>{ mReq[k]=0; console.warn('music',k,e); }); }
function fetchMusic(k){ if((window.MUSICDATA||{})[k]) return decodeOne(k); if(mReq[k]) return; mReq[k]='net'; const s=document.createElement('script'); s.src=MUSB+'music_'+k+'.js?v=23'; s.onerror=()=>{ mReq[k]=0; }; document.head.appendChild(s); }
function fetchMusicFile(k){ const s=document.createElement('script'); s.src=MUSB+'music_'+k+'.js?v=23'; document.head.appendChild(s); }
window.__musicReady=k=>{ mReq[k]=0; if(ctx&&curName===k) decodeOne(k); };
const HASMUSIC={title:1,map:1,index:1,shop:1};

let scur=null, pendingMusic=null, loopTimer=null;
function fadeOut(node,t=0.7){ if(!node) return; const n=ctx.currentTime; node.g.gain.cancelScheduledValues(n); node.g.gain.setValueAtTime(node.g.gain.value,n); node.g.gain.linearRampToValueAtTime(0.0001,n+t); const src=node.src; setTimeout(()=>{ try{src.stop()}catch(e){} },t*1000+100); }
function startMusic(name){
  const buf=MUS[name], meta=(window.MUSICDATA||{})[name]; if(!buf||!meta) { pendingMusic=name; fetchMusic(name); return; }
  const g=ctx.createGain(); g.gain.value=0.0001; g.connect(sampBus);
  const vol=meta.vol||0.6, n=ctx.currentTime;
  const play=(when,offset)=>{ const s=ctx.createBufferSource(); s.buffer=buf; s.connect(g);
    if(meta.seamless){ s.loop=true; s.loopStart=meta.loopStart||0; s.loopEnd=meta.loopEnd||buf.duration; s.start(when,offset||meta.loopStart||0); }
    else s.start(when,offset||0); return s; };
  const src=play(n,0); g.gain.linearRampToValueAtTime(vol,n+0.9);
  scur={src,g,name};
  if(!meta.seamless){ // crossfade into a fresh copy 2s before the end
    const xf=3.5; let startAt=n;
    const sched=()=>{ if(!scur||scur.name!==name||curName!==name) return; const nextAt=startAt+buf.duration-xf; const wait=(nextAt-ctx.currentTime-0.3)*1000;
      loopTimer=setTimeout(()=>{ if(!scur||scur.name!==name||curName!==name) return; const g2=ctx.createGain(); g2.gain.value=0.0001; g2.connect(sampBus); const s2=ctx.createBufferSource(); s2.buffer=buf; s2.connect(g2); s2.start(nextAt);
        g2.gain.setValueAtTime(0.0001,nextAt); g2.gain.linearRampToValueAtTime(vol,nextAt+xf); const old=scur; old.g.gain.setValueAtTime(vol,nextAt); old.g.gain.linearRampToValueAtTime(0.0001,nextAt+xf); setTimeout(()=>{try{old.src.stop()}catch(e){}},(xf+0.6)*1000+ (nextAt-ctx.currentTime)*1000);
        scur={src:s2,g:g2,name}; startAt=nextAt; sched(); },Math.max(0,wait)); };
    sched(); }
}
// sample tracks for scenes; the short synthesized 'trans' theme still plays under the duck transition
function playMusic(name){ init(); if(curName===name) return; curName=name; clearTimeout(loopTimer); pendingMusic=null;
  const t=ctx.currentTime; musBus.gain.cancelScheduledValues(t); musBus.gain.setValueAtTime(musBus.gain.value,t); musBus.gain.linearRampToValueAtTime(0.0001,t+0.35);
  if(scur){ fadeOut(scur,0.8); scur=null; }
  setTimeout(()=>{ if(curName!==name) return; step=0; nextT=ctx.currentTime+0.05;
    if(name&&HASMUSIC[name]){ cur=null; startMusic(name); for(const o in MUS) if(o!==name) setTimeout(()=>{ if(curName!==o) delete MUS[o]; },2500); if(name==='title') setTimeout(()=>{ if(!(window.MUSICDATA||{}).map) fetchMusicFile('map'); },4000); }
    else { cur=name?SONGS[name]:null; if(cur){ const t2=ctx.currentTime; musBus.gain.cancelScheduledValues(t2); musBus.gain.setValueAtTime(0.0001,t2); musBus.gain.linearRampToValueAtTime(0.55,t2+0.6);} } },360);
  if(!timer) timer=setInterval(schedule,40); }
function duckMusic(amount,t,hold){ if(!ctx) return; const n=ctx.currentTime; sampBus.gain.cancelScheduledValues(n); sampBus.gain.setValueAtTime(sampBus.gain.value,n); sampBus.gain.linearRampToValueAtTime(0.55*amount,n+t); sampBus.gain.linearRampToValueAtTime(0.55,n+t+hold); }
// ---------------- v2 SFX kit (sfx_v2.js): v1 event names and new v2 events both resolve here
const B2={};
function decode2(){ for(const k in (window.SFX2||{})) ctx.decodeAudioData(b64buf(SFX2[k])).then(b=>B2[k]=b).catch(e=>console.warn('sfx2',k,e)); }
const V=(k,n)=>Array.from({length:n},(_,i)=>k+'_'+(i+1));
// event -> [clips, gain, pitch jitter]
const MAP2={ press:[V('ui_press',3),1,.03], pop:[V('ui_tap',3),1,.025], bloop:[V('ui_tap_soft',2),1,.02], back:[['ui_back'],1,.01], confirm:[['ui_confirm'],1,0], done:[['ui_done'],1,0], blocked:[['ui_blocked'],1,.02],
  listSoft:[V('list_soft',2),1,.015], tab:[V('ui_tab',2),1,.02], tile:[V('ui_tile',2),1,.02], card:[V('ui_card',2),1,.03], tick:[['ui_tick'],1,.01], scrollTick:[['ui_scroll'],1,.05],
  panelOpen:[['panel_open'],1,0], panelClose:[['panel_close'],1,0], popupOpen:[['popup_open'],1,0], popupClose:[['popup_close'],1,0], drawerIn:[['drawer_collapse'],1,.01], drawerOut:[['drawer_expand'],1,.01],
  trashOpen:[['trash_open'],1,.02], trashClose:[['trash_close'],1,.02], trashDelete:[['trash_delete'],1,.03], modeOpen:[['mode_edit_open'],1,0], modeClose:[['mode_edit_close'],1,0],
  houseSelect:[['house_select'],1,.02], pinDrop:[['pin_drop'],1,.02], houseLift:[['house_lift'],1,.03], housePlace:[['house_place'],1,.03], slotSnap:[['slot_snap'],1,.02], thud:[['house_land'],1,.03], boing:[['hop'],1,.04],
  lift:[['item_pick'],1,.03], placeWood:[['item_place_wood'],1,.03], placeSoft:[['item_place_soft'],1,.03], placeCeramic:[['item_place_ceramic'],1,.03], placeGlass:[['item_place_glass'],1,.03],
  paint:[['paint_roll'],1,.02], floorLay:[['floor_lay'],1,.02], rustle:[V('fabric',2),1,.05], clink:[V('glass',2),1,.04], squish:[['fruit'],1,.04],
  charSwap:[['char_swap'],1,.01], charLand:[['char_land'],1,.02], charTap:[['char_tap'],1,.03], slotEmpty:[['slot_empty'],1,.03], coin:[['coin'],1,.03], purchase:[['purchase'],1,0],
  giggle:[['char_tap'],.9,.05], hum:[['friends'],1,0], knock:[['knock'],1,.03], bang:[['hit_low'],1,.02], explosion:[['hit_reveal'],1,0], night:[['night'],1,0], day:[['day'],1,0], sparkle:[['shimmer'],1,.02], chime:[['shimmer'],1,.02], wind:[['wind'],1,.03],
  duckIn:[['duck_in'],1,0], duckOut:[['duck_out'],1,.02], click:[V('ui_tap',3),.8,.02], jingle:[['shimmer'],1,0], quack:null };
const last2={};
function play2(name,a,b,c){ let e=MAP2[name], rate=1, gain=1;
  if(name==='whoosh'){ e=[[a===false?'air_down':'air_up'],1,.04]; gain=c?Math.min(1.2,c/.28):1; }
  else if(name==='slide') e=[[a===false?'panel_close':'panel_open'],1,0];
  else if(name==='note'){ const i=Math.max(0,[72,74,76,79,81,84].indexOf(a)); e=[['house_note_'+(i+1)],1,0]; }
  else if(name==='bloop'&&a&&a<0.9) e=MAP2.back;                          // back buttons
  else if(name==='tick') rate=1+Math.min(a||0,10)*.028;                   // staggered reveals climb gently
  else if((name==='lift'||name==='thud')&&a) rate=1+(a-1)*.35;
  else if(name==='placeWood'&&a) rate=a;
  if(name==='listSoft'){ const n=ctx.currentTime, d=n-(play2._ls||-9); play2._ls=n; play2._lg=d<1.2?Math.max(.45,(play2._lg||1)*.8):1; gain=play2._lg; } // fast browsing gets quieter, not busier
  if(e===null) return true; if(!e) return false;
  let k=e[0][(Math.random()*e[0].length)|0]; if(e[0].length>1&&k===last2[name]) k=e[0][(e[0].indexOf(k)+1)%e[0].length]; last2[name]=k;
  const buf=B2[k]; if(!buf) return false; const s=ctx.createBufferSource(); s.buffer=buf; s.playbackRate.value=rate*(1+R(-e[2],e[2])); const gn=g(e[1]*gain*1.35); s.connect(gn); gn.connect(sfxBus); s.start(); return true; }
window.Sound={ init, _state(){ return {mus:Object.keys(MUS).map(k=>k+':'+MUS[k].duration.toFixed(1)), cur:curName, synth:!!cur, samp:scur&&scur.name}; },
  play(name,...a){ if(!ctx||ctx.state!=='running') { if(ctx) ctx.resume(); } if(!ctx) return;
    if(name==='explosion') duckMusic(0.35,0.12,1.6); if(name==='playPress') duckMusic(0.4,0.05,1.8);
    if(!(FILEBUF[name]&&name==='playPress')&&play2(name,...a)) return;
    if(FILEBUF[name]){ const src=ctx.createBufferSource(); src.buffer=FILEBUF[name]; const gn=g(FILEGAIN[name]||0.6); src.connect(gn); gn.connect(sfxBus); src.start(); return; }
    try{ SFX[name]&&SFX[name](...a); }catch(e){ console.warn(e); } },
  underwater(on){ if(!ctx) return; const t=ctx.currentTime, f=musLP.frequency; f.cancelScheduledValues(t); f.setValueAtTime(Math.max(60,f.value),t);
    if(on) f.exponentialRampToValueAtTime(360,t+0.4); else { f.exponentialRampToValueAtTime(20000,t+0.9); } },
  legacy(name,...a){ if(!ctx) return; if(FILEBUF[name]){ const q=ctx.createBufferSource(); q.buffer=FILEBUF[name]; const n=g(FILEGAIN[name]||.6); q.connect(n); n.connect(sfxBus); q.start(); return; } SFX[name]&&SFX[name](...a); },
  has(name){ return FILEBUF[name]?'file':name in MAP2||['whoosh','slide','note'].includes(name)?'v2':name in SFX?'legacy':null; }, clip(k){ const q=ctx.createBufferSource(); q.buffer=B2[k]; const n=g(1.35); q.connect(n); n.connect(sfxBus); q.start(); }, ready(){ return Object.keys(B2).length; },
  music:playMusic, amb(){}, resume(){ init(); if(ctx.state!=='running') ctx.resume(); },
  get _bus(){ return ctx?{sfx:sfxBus,samp:sampBus,mus:musBus,lp:musLP,master}:null; },   // v3: read-only look at the buses, used by v3sfx.js for separate Sfx / Music volume and reward ducking
  setJuice(v){ juice=v; }, get ctx(){return ctx;}, mute(m){ if(master) master.gain.value=m?0:0.9; } };
})();
