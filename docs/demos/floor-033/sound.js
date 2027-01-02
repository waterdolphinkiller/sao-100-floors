// 原創合成聲景：風、撥弦（Karplus–Strong）、沉鐘與 Boss 鼓點。全部即時產生，沒有外部音檔。
export function createSound() {
  let ctx, out, wind, windF, volume = .6, mood = 'town', next = 0, step = 0, seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, cache = new Map();
  const noise = sec => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  function pluck(midi, when, gain = .3) {
    if (!cache.has(midi)) { const f = 440 * 2 ** ((midi - 69) / 12), n = Math.round(ctx.sampleRate / f), b = ctx.createBuffer(1, ctx.sampleRate * 2.4, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; for (let i = n + 1; i < d.length; i++) d[i] = (d[i - n] + d[i - n - 1]) * .4982; cache.set(midi, b); }
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = cache.get(midi); g.gain.value = gain; s.connect(g).connect(out); s.start(when);
  }
  function tone(f, when, dur, gain, type = 'sine', to = f) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + dur); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + .008); g.gain.exponentialRampToValueAtTime(.0001, when + dur); o.connect(g).connect(out); o.start(when); o.stop(when + dur + .05); }
  function hiss(when, dur, gain, freq, q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(dur + .05); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(.0001, when + dur); s.connect(f).connect(g).connect(out); s.start(when); }
  /** 走音的酒館鋼琴：兩根弦差幾分音，加一點木頭敲擊聲 */
  function piano(midi, when, gain = .2) { const f = 440 * 2 ** ((midi - 69) / 12); tone(f, when, .7, gain, 'triangle', f); tone(f * 1.006, when, .55, gain * .6, 'triangle', f * 1.006); tone(f * 2.01, when, .22, gain * .3, 'sine', f * 2.01); hiss(when, .02, gain * .3, 2400, 1); }
  // 乾井酒館的原創切分曲，八小節；左手低音與和弦交替
  const RAG = [76, 0, 79, 76, 0, 72, 76, 0, 77, 0, 81, 77, 0, 72, 74, 0, 76, 79, 0, 84, 0, 79, 76, 0, 74, 0, 77, 74, 71, 0, 67, 0, 72, 0, 76, 79, 0, 76, 72, 74, 77, 0, 81, 84, 0, 81, 77, 0, 79, 0, 76, 72, 74, 0, 71, 74, 72, 0, 67, 0, 72, 0, 0, 0], HARM = [[48, 60, 64, 67], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 65, 67], [48, 60, 64, 67], [41, 60, 65, 69], [43, 59, 65, 67], [48, 60, 64, 67]];
  // E 小調五聲的八小節動機；0 是休止。原創旋律。
  const TOWN = [52, 0, 59, 64, 0, 62, 59, 0, 55, 0, 62, 67, 0, 64, 62, 59, 50, 0, 57, 62, 0, 64, 66, 0, 52, 0, 59, 64, 67, 0, 71, 0];
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    while (next < ctx.currentTime + .25) {
      const spb = mood === 'saloon' ? (tempo === 'slow' ? .3 : .178) : mood === 'boss' ? .2 : mood === 'town' ? .31 : .62, i = step % 32;
      if (mood === 'saloon') { const j = step % 64, h = HARM[j >> 3], m = RAG[j]; if (j % 4 === 0) piano(j % 8 ? h[0] + 7 - (h[0] === 41 ? 0 : 5) : h[0], next, .15); if (j % 4 === 2) for (const c of h.slice(1)) piano(c, next, .055); if (m) piano(m, next, j % 8 ? .1 : .13); }
      else if (mood === 'town') { const n = TOWN[i]; if (n) pluck(n, next, i % 8 ? .17 : .26); }
      else if (mood === 'waste') { if (i % 8 === 0 || rnd() < .13) pluck([40, 47, 52, 55, 59][Math.floor(rnd() * 5)], next, .15); }
      else if (mood === 'ruins') { if (i % 12 === 0) tone(55, next, 4, .09, 'triangle', 52); if (rnd() < .07) pluck(76 + Math.floor(rnd() * 4), next, .05); }
      else { if (i % 4 === 0) tone(82, next, .28, .5, 'sine', 38); if (i % 8 === 6) tone(70, next, .2, .32, 'sine', 40); if (i % 2) hiss(next, .06, .1, 5200, 2); const n = [40, 0, 40, 43, 0, 40, 46, 45][i % 8]; if (n) pluck(n + (i >= 16 ? 1 : 0), next, .24); }
      next += spb; step++;
    }
  }
  const loops = {}; let tempo = 'fast';
  // 活動的短音效
  const FX = {
    drip: n => tone(1500, n, .05, .05, 'sine', 700), shove: n => { hiss(n, .2, .4, 480); tone(150, n, .12, .3, 'triangle', 80); }, throw: n => hiss(n, .12, .3, 2700, .8), tick: n => tone(920, n, .07, .16),
    smash: n => { for (let i = 0; i < 9; i++) tone(2100 + Math.random() * 3600, n + Math.random() * .09, .12 + Math.random() * .22, .06); hiss(n, .18, .45, 4300, .7); }, gulp: n => { tone(250, n, .08, .4, 'sine', 120); tone(170, n + .07, .06, .25, 'sine', 270); },
    cough: n => { for (const d of [0, .13]) { hiss(n + d, .1, .35, 760); tone(170, n + d, .09, .12, 'sawtooth', 110); } }, clink: n => { for (const d of [0, .12, .2]) for (const f of [2110, 3170, 4320]) tone(f * (1 + d * .1), n + d, .4, .07); },
    thunk: n => { tone(220, n, .1, .6, 'triangle', 85); hiss(n, .05, .5, 950); }, thud: n => { tone(120, n, .1, .3, 'sine', 55); hiss(n, .08, .25, 420); }, plate: n => { for (const [f, a] of [[880, .16], [1330, .12], [2210, .1], [3420, .05]]) tone(f, n, .8, a); }, flip: n => { hiss(n, .08, .25, 720); tone(260, n, .06, .14, 'triangle', 150); },
    buzz: n => { for (const f of [148, 156]) tone(f, n, .9, .07, 'sawtooth', f * 1.12); }, win2: n => [76, 79, 83, 88].forEach((m, i) => pluck(m, n + i * .07, .3)), bell2: n => { for (const [f, a] of [[784, .3], [1568, .16], [2352, .1], [3300, .05]]) tone(f, n, 1.8, a); }, caw: n => { for (const d of [0, .24]) tone(640, n + d, .17, .07, 'sawtooth', 430); }, creak: n => { tone(92, n, .4, .07, 'sawtooth', 138); hiss(n, .3, .08, 900, 5); },
    snort: n => { hiss(n, .3, .4, 520, .8); hiss(n + .16, .2, .25, 380, .8); }, cheer: n => { for (let i = 0; i < 26; i++) hiss(n + Math.random() * 1.3, .04, .16, 1200 + Math.random() * 900, 1.2); for (const f of [392, 494, 587, 440]) tone(f, n + Math.random() * .15, .8, .035, 'sawtooth', f * 1.14); hiss(n, 1.3, .16, 1000, .6); }, hoof: n => { for (const d of [0, .11]) tone(190, n + d, .05, .2, 'triangle', 90); }, key: n => piano(72 + [0, 4, 7][Math.random() * 3 | 0], n, .3), note: (n, k = 72) => piano(k, n, .42),
    good: n => [72, 79].forEach((m, i) => pluck(m, n + i * .06, .24)), wood: n => { tone(190, n, .09, .3, 'triangle', 95); hiss(n, .05, .2, 700); tone(150, n + .13, .08, .16, 'triangle', 80); }, wood2: n => { hiss(n, .09, .3, 1100, .9); tone(320, n, .06, .2, 'triangle', 170); hiss(n + .12, .5, .1, 2600, .5); },
  };
  return {
    start() { if (ctx) { ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = volume; const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination); const s = ctx.createBufferSource(); s.buffer = noise(5); s.loop = true; windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = .8; wind = ctx.createGain(); wind.gain.value = .1; s.connect(windF).connect(wind).connect(out); s.start(); next = ctx.currentTime + .2; setInterval(schedule, 90); document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume())); },
    setVolume(v) { volume = v; if (out) out.gain.value = v; },
    setMood(m) { if (m !== mood) { mood = m; step = 0; if (ctx) next = Math.max(next, ctx.currentTime + .4); } },
    update(t, storm) { if (!wind) return; wind.gain.value = .075 + Math.sin(t * .37) * .025 + Math.sin(t * .13) * .02 + storm * .22; windF.frequency.value = 400 + Math.sin(t * .29) * 150 + storm * 380; },
    /** 持續音：倒酒、杯子滑過木頭。gain 為 0 時靜音 */
    loop(k, gain, freq = 800) { if (!ctx) return; let l = loops[k]; if (!l) { if (!gain) return; l = loops[k] = {}; const s = ctx.createBufferSource(); s.buffer = noise(2); s.loop = true; l.f = ctx.createBiquadFilter(); l.f.type = 'bandpass'; l.f.Q.value = 1.6; l.g = ctx.createGain(); l.g.gain.value = 0; s.connect(l.f).connect(l.g).connect(out); s.start(); } l.g.gain.setTargetAtTime(gain, ctx.currentTime, .03); l.f.frequency.setTargetAtTime(freq, ctx.currentTime, .04); },
    /** 露露彈的曲子：快或慢 */
    set tempo(v) { tempo = v; }, get tempo() { return tempo; },
    play(k, a) { if (!ctx) return; const n = ctx.currentTime; FX[k]?.(n, a); if (k === 'swing') hiss(n, .16, .3, 1900, .9); if (k === 'hit') { hiss(n, .11, .55, 900, .7); tone(190, n, .12, .3, 'triangle', 80); } if (k === 'heavy') { hiss(n, .3, .7, 600, .6); tone(120, n, .3, .5, 'sine', 40); } if (k === 'parry') for (const f of [1870, 2790, 4130]) tone(f, n, .5, .13); if (k === 'hurt') tone(150, n, .24, .4, 'sawtooth', 60); if (k === 'bell') for (const [f, a] of [[98, .4], [197, .3], [236, .2], [394, .12], [588, .06]]) tone(f, n, 5.5, a); if (k === 'ui') tone(1180, n, .12, .1); if (k === 'heal') [660, 880, 1320].forEach((f, i) => tone(f, n + i * .08, .4, .1)); if (k === 'win') [52, 59, 64, 67, 71, 76].forEach((m, i) => pluck(m, n + i * .16, .35)); if (k === 'rumble') { hiss(n, 1, .6, 130, .5); tone(46, n, 1, .4, 'sine', 34); } },
  };
}
