// Intense procedural Ghost of Tsushima Boss Battle Music (Web Audio, zero external files!)
// 132 BPM epic taiko war drums, deep Mongolian bass drone, tense D-Phrygian shamisen/koto
// ostinato, war horn swells, metallic parry clang, & juicy blade flesh-cut sound effects!

export function createBossAudio() {
  let ctx = null;
  let master = null;
  let timer = null;
  let playing = false;
  let beatStep = 0;

  function ensureContext(existingCtx) {
    if (ctx) return ctx;
    if (existingCtx) ctx = existingCtx;
    else {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    return ctx;
  }

  function taikoHit(freq, gainAmt, dur = 0.42) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + dur * 0.75);
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + dur + 0.02);

    // Snappy skin transient
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const ns = ctx.createBufferSource();
    ns.buffer = buf;
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 620;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(gainAmt * 0.35, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    ns.connect(nf); nf.connect(ng); ng.connect(master);
    ns.start(now);
  }

  function shamisenPluck(freq, vol = 0.16) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq * 2.6, now);
    flt.Q.value = 2.4;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(flt); flt.connect(g); g.connect(master);
    osc.start(now); osc.stop(now + 0.24);
  }

  function warHornSwell(freq) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = freq;
    osc2.type = 'triangle'; osc2.frequency.value = freq * 1.005;
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(220, now);
    flt.frequency.linearRampToValueAtTime(760, now + 0.45);
    flt.frequency.exponentialRampToValueAtTime(260, now + 1.6);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.32);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    osc.connect(flt); osc2.connect(flt); flt.connect(g); g.connect(master);
    osc.start(now); osc2.start(now);
    osc.stop(now + 1.7); osc2.stop(now + 1.7);
  }

  // D-Phrygian intense shamisen scale
  const SCALE = [293.66, 311.13, 392.00, 440.00, 466.16, 587.33, 440.00, 311.13];

  function tick() {
    if (!playing || !ctx || ctx.state !== 'running') return;
    const step = beatStep % 16;

    // Thunderous taiko war drum pattern (132 BPM eighth-note drive)
    if (step === 0 || step === 3 || step === 6 || step === 8 || step === 10 || step === 14) {
      taikoHit(step === 0 || step === 8 ? 92 : 118, step % 8 === 0 ? 0.48 : 0.32, 0.36);
    }
    if (step === 2 || step === 5 || step === 7 || step === 11 || step === 13 || step === 15) {
      taikoHit(220, 0.14, 0.10); // crisp rim/stick clacks
    }
    // Rapid intense shamisen riff
    if (step % 2 === 0 || step === 7 || step === 15) {
      shamisenPluck(SCALE[(beatStep >> 1) % SCALE.length], step === 0 ? 0.18 : 0.12);
    }
    // Ominous Mongolian war horn swell every 2 bars
    if (beatStep % 32 === 0) warHornSwell(73.42);
    else if (beatStep % 32 === 16) warHornSwell(77.78);

    beatStep++;
  }

  function start(existingCtx) {
    ensureContext(existingCtx);
    if (ctx.state === 'suspended') ctx.resume();
    if (playing) return;
    playing = true;
    beatStep = 0;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.45, ctx.currentTime, 0.35);
    tick();
    timer = setInterval(tick, Math.round((60 / 132) * 500)); // 132 BPM eighth notes
  }

  function stop() {
    if (!playing) return;
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (master && ctx) master.gain.setTargetAtTime(0.0, ctx.currentTime, 0.4);
  }

  function playBloodCut(existingCtx, heavy = false) {
    ensureContext(existingCtx);
    if (ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    // Wet arterial slash + visceral low impact punch
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 185 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    g.gain.setValueAtTime(heavy ? 0.32 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.20);

    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    const ns = ctx.createBufferSource(); ns.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
    const ng = ctx.createGain(); ng.gain.value = 0.18;
    ns.connect(f); f.connect(ng); ng.connect(ctx.destination);
    ns.start(now);
  }

  function playParryClang(existingCtx) {
    ensureContext(existingCtx);
    if (ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    [1380, 2140, 3290].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.36);
      g.gain.setValueAtTime(0.11 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.45);
    });
  }

  return { start, stop, playBloodCut, playParryClang, isPlaying: () => playing };
}
