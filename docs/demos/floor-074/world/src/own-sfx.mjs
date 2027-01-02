// Sounds this floor adds, in the synth format of floors/floor-024/sfx (S09): the horse, the coach and the bell of Kamdet.
// Written as numbers, no recordings. Nobody has judged them by ear yet. ai_assisted: true, human_reviewed: true
const osc = (waveform, start, duration, from, to, gain, env, filter, curve = 'exponential') => ({ source: 'oscillator', waveform, start, duration, frequency: { from, to, curve }, gain, envelope: { attack: env[0], decay: env[1], sustain: env[2], release: env[3] }, ...(filter ? { filter: { type: filter[0], from: filter[1], to: filter[2], q: filter[3] ?? 1 } } : {}) });
const hiss = (start, duration, gain, env, filter) => ({ source: 'noise', start, duration, gain, envelope: { attack: env[0], decay: env[1], sustain: env[2], release: env[3] }, filter: { type: filter[0], from: filter[1], to: filter[2], q: filter[3] ?? 1 } });
const spec = (id, title, duration, gain, layers, more = {}) => ({ schemaVersion: 1, id, title, original: true, category: 'effect', loop: false, duration, gain, recommendedGain: .4, stackable: true, layers, ...more });
const neigh = Array.from({ length: 7 }, (_, i) => osc('sawtooth', .08 + i * .13, .13, 940 - i * 78, 1040 - i * 92, .20 - i * .018, [.012, .05, .7, .04], ['bandpass', 1500 - i * 90, 1300 - i * 90, 2.2]));
export const OWN = Object.fromEntries([
  spec('hoof-turf', '馬蹄（草地）', .16, .5, [osc('sine', 0, .10, 128, 62, .8, [.002, .05, .15, .04]), hiss(0, .09, .30, [.002, .03, .2, .04], ['lowpass', 900, 320])]),
  spec('hoof-stone', '馬蹄（石地）', .14, .42, [osc('triangle', 0, .05, 1180, 760, .34, [.001, .02, .1, .02], ['bandpass', 1400, 1000, 3]), osc('sine', 0, .09, 210, 110, .55, [.001, .04, .1, .03]), hiss(0, .05, .20, [.001, .02, .1, .02], ['highpass', 1800, 1500])]),
  spec('horse-whistle', '叫馬的哨聲', .9, .30, [osc('sine', 0, .22, 1500, 2300, .5, [.02, .05, .8, .06]), osc('sine', .30, .46, 2300, 1550, .5, [.02, .08, .8, .14]), hiss(0, .8, .05, [.03, .1, .6, .2], ['bandpass', 2600, 2400, 2])]),
  spec('horse-neigh', '馬嘶', 1.3, .34, [...neigh, osc('sawtooth', 0, .12, 520, 940, .14, [.02, .04, .7, .03], ['bandpass', 1200, 1500, 2]), hiss(.95, .32, .14, [.03, .1, .4, .14], ['bandpass', 700, 420, 1.2])]),
  spec('horse-snort', '馬噴氣', .5, .30, [hiss(0, .40, .5, [.02, .08, .5, .2], ['bandpass', 620, 340, 1.4]), osc('sawtooth', 0, .32, 58, 44, .16, [.02, .08, .6, .12], ['lowpass', 300, 200])]),
  spec('bell-kamdet', '卡姆戴特的鐘', 5.4, .55, [osc('sine', 0, 5.2, 174, 173, .60, [.004, 1.6, .30, 2.8]), osc('sine', 0, 3.6, 348, 347, .34, [.003, 1.0, .20, 2.0]), osc('sine', 0, 2.4, 418, 416, .22, [.003, .7, .15, 1.4]), osc('sine', 0, 1.5, 703, 700, .15, [.002, .4, .10, .9]), osc('triangle', 0, .5, 1240, 1190, .10, [.001, .12, .1, .3]), hiss(0, .10, .24, [.001, .03, .1, .05], ['bandpass', 1900, 900, 1.5])]),
  spec('coach-creak', '馬車木輪', .5, .22, [hiss(0, .34, .26, [.03, .1, .5, .14], ['bandpass', 380, 240, 2.4]), osc('sawtooth', .04, .16, 190, 236, .05, [.03, .05, .6, .06], ['bandpass', 700, 900, 5])]),
  spec('wing-open', '展翼', .7, .34, [hiss(0, .5, .5, [.02, .12, .4, .3], ['bandpass', 420, 1300, 1.1]), osc('sine', .02, .4, 330, 660, .10, [.03, .1, .5, .2])]),
  spec('wing-shut', '收翼', .4, .26, [hiss(0, .28, .5, [.01, .08, .3, .15], ['bandpass', 1100, 380, 1.1])]),
  spec('gather', '採集', .35, .34, [hiss(0, .10, .4, [.004, .03, .3, .05], ['bandpass', 2600, 1700, 1.2]), hiss(.12, .16, .3, [.01, .05, .3, .08], ['bandpass', 1900, 1200, 1.2]), osc('sine', .16, .16, 660, 880, .16, [.01, .05, .5, .07])]),
].map(s => [s.id, s]));
