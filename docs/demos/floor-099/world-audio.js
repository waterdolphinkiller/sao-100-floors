// Original WebAudio soundscape: wind noise + bell synth (no external audio assets).
let ctx=null, master=null, windGain=null;
export function initAudio(){ if(ctx) return ctx;
 ctx=new (window.AudioContext||window.webkitAudioContext)(); master=ctx.createGain(); master.gain.value=0.5; master.connect(ctx.destination);
 const len=ctx.sampleRate*2, buf=ctx.createBuffer(1,len,ctx.sampleRate), d=buf.getChannelData(0);
 for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
 const src=ctx.createBufferSource(); src.buffer=buf; src.loop=true;
 const filt=ctx.createBiquadFilter(); filt.type='bandpass'; filt.frequency.value=480; filt.Q.value=0.6;
 windGain=ctx.createGain(); windGain.gain.value=0.05;
 src.connect(filt).connect(windGain).connect(master); src.start();
 setInterval(()=>{ if(windGain) windGain.gain.linearRampToValueAtTime(0.03+Math.random()*0.09, ctx.currentTime+2.5); },2600);
 return ctx; }
export function bell(freq=523.25, vol=0.22){ if(!ctx) return; const t=ctx.currentTime;
 [1,2.02,2.94].forEach((m,i)=>{ const o=ctx.createOscillator(), g=ctx.createGain();
  o.frequency.value=freq*m; g.gain.setValueAtTime(vol/(i+1),t); g.gain.exponentialRampToValueAtTime(0.0001,t+2.8);
  o.connect(g).connect(master); o.start(t); o.stop(t+3); }); }
export function swing(){ if(!ctx) return; const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain();
 o.type='sawtooth'; o.frequency.setValueAtTime(900,t); o.frequency.exponentialRampToValueAtTime(240,t+0.16);
 g.gain.setValueAtTime(0.06,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.18);
 o.connect(g).connect(master); o.start(t); o.stop(t+0.2); }
export function hit(){ if(!ctx) return; const t=ctx.currentTime, o=ctx.createOscillator(), g=ctx.createGain();
 o.type='square'; o.frequency.setValueAtTime(160,t); o.frequency.exponentialRampToValueAtTime(60,t+0.12);
 g.gain.setValueAtTime(0.12,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.14);
 o.connect(g).connect(master); o.start(t); o.stop(t+0.15); }
