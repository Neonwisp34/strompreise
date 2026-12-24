/* All sound is synthesised here. A low D-minor drone thickens with threat, a heartbeat enters late, effects are short and soft.
   Nothing plays before the first gesture; everything stops while the tab is hidden. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U, A = B.Audio = {}; let ctx = null, master, music, fx, rev, drone = null, threat = 0, target = 0, on = false, scene = 'menu', tick = 0, beatAt = 0, chimeAt = 0, last = {};
  let vol = 0.6, muted = false, musicVol = 0.7;
  const st = () => (B.Save && B.Save.data ? B.Save.data.settings : null);
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ctx) return true; const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    const s = st(); if (s) { vol = s.vol; muted = s.mute; musicVol = s.music; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(comp); music = ctx.createGain(); music.gain.value = musicVol; music.connect(master); fx = ctx.createGain(); fx.gain.value = 0.9; fx.connect(master);
    /* small dark room, generated */
    const len = ctx.sampleRate * 1.8 | 0, buf = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, 2.6); } }
    rev = ctx.createConvolver(); rev.buffer = buf; const rg = ctx.createGain(); rg.gain.value = 0.35; rev.connect(rg); rg.connect(master); buildDrone(); G.setInterval(loop, 100); return true;
  }
  function buildDrone() {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(music); const send = ctx.createGain(); send.gain.value = 0.5; g.connect(send); send.connect(rev);
    const layer = (notes, type, cut, q) => { const lg = ctx.createGain(), f = ctx.createBiquadFilter(); lg.gain.value = 0; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = q || 0.5; f.connect(lg); lg.connect(g); const os = notes.map(([m, det, v]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det; og.gain.value = v; o.connect(og); og.connect(f); o.start(); return o; }); return { g: lg, f, os }; };
    /* slow breathing of the filter so that the bed never stands still */
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.045; lg.gain.value = 60; lfo.connect(lg); lfo.start();
    drone = { g, bed: layer([[26, 0, 0.5], [38, 4, 0.22], [33, -5, 0.2]], 'triangle', 260), warm: layer([[38, -6, 0.12], [38, 7, 0.12], [45, 3, 0.07]], 'sawtooth', 320, 0.8), tense: layer([[39, 0, 0.1], [46, -4, 0.07]], 'sawtooth', 420, 2), air: null };
    lg.connect(drone.bed.f.frequency); lg.connect(drone.warm.f.frequency);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; A._noise = nb; const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.7; const ng = ctx.createGain(); ng.gain.value = 0; n.connect(bp); bp.connect(ng); ng.connect(g); n.start(); drone.air = { g: ng, f: bp };
  }
  const to = (p, v, t) => p.setTargetAtTime(v, ctx.currentTime, t);
  function loop() {
    if (!ctx || ctx.state !== 'running' || !drone) return; tick++; threat += (target - threat) * 0.04; const v = scene === 'game' ? threat : scene === 'lose' ? 0.5 : 0.08, quiet = scene === 'off' ? 0 : 1;
    if (tick % 4 === 0) { to(drone.g.gain, quiet * (0.32 + v * 0.3), 1.2); to(drone.bed.g.gain, 0.5, 2); to(drone.warm.g.gain, 0.12 + v * 0.5, 2); to(drone.warm.f.frequency, 240 + v * 700, 2); to(drone.tense.g.gain, Math.max(0, v - 0.35) * 0.75, 2.5); to(drone.tense.f.frequency, 300 + v * 900, 2.5); to(drone.air.g.gain, 0.006 + v * 0.03, 2); to(drone.air.f.frequency, 500 + v * 1400, 3); }
    const t = ctx.currentTime; if (scene !== 'game' && scene !== 'menu') return;
    /* heartbeat: enters above 45% threat, from 52 to 96 bpm */
    if (scene === 'game' && v > 0.45 && t >= beatAt) { const p = 60 / (52 + (v - 0.45) * 80), a = 0.12 + (v - 0.45) * 0.35; thump(t + 0.02, a, 52); thump(t + 0.02 + p * 0.28, a * 0.6, 46); beatAt = t + p; }
    /* a sparse, far-away note every so often: company in the calm, unease under threat */
    if (t >= chimeAt) { chimeAt = t + 7 + Math.random() * 9; const calm = [62, 65, 69, 72, 57], bad = [62, 63, 68, 56, 61]; const m = (v > 0.4 ? bad : calm)[Math.random() * 5 | 0]; pluck(m, t + 0.05, 0.035 + v * 0.02, 2.4, 'sine', music, 0.9); }
  }
  function thump(t, a, f) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.26); o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.3); }
  function pluck(m, t, a, d, type, out, wet) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g); g.connect(out || fx); if (wet) { const s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(rev); } o.start(t); o.stop(t + d + 0.05); return o; }
  function noise(t, a, d, f, q, type, f2) { const n = ctx.createBufferSource(); n.buffer = A._noise; const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q || 1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0004, t + d); n.connect(b); b.connect(g); g.connect(fx); n.start(t, Math.random() * 2); n.stop(t + d + 0.05); }

  const FX = {
    click: t => noise(t, 0.05, 0.03, 2600, 2), tick: t => noise(t, 0.03, 0.02, 4200, 3), type: t => noise(t, 0.045, 0.035, 1500 + Math.random() * 900, 2),
    open: t => { noise(t, 0.05, 0.12, 700, 1, 'bandpass', 1900); pluck(74, t, 0.03, 0.18); }, close: t => noise(t, 0.05, 0.12, 1700, 1, 'bandpass', 600),
    notify: t => { pluck(74, t, 0.07, 0.35, 'sine', fx, 0.4); pluck(81, t + 0.09, 0.06, 0.45, 'sine', fx, 0.4); },
    'alert-low': t => { pluck(69, t, 0.08, 0.3, 'triangle', fx, 0.3); }, 'alert-high': t => { pluck(63, t, 0.12, 0.28, 'triangle', fx, 0.4); pluck(70, t + 0.13, 0.12, 0.4, 'triangle', fx, 0.4); },
    'alert-critical': t => { for (let i = 0; i < 3; i++) { pluck(57, t + i * 0.17, 0.14, 0.22, 'square', lp(700), 0); pluck(63, t + i * 0.17, 0.1, 0.22, 'triangle', fx, 0.5); } },
    'job-done': t => { pluck(76, t, 0.05, 0.16, 'triangle'); pluck(79, t + 0.07, 0.05, 0.25, 'triangle', fx, 0.3); },
    detect: t => { [62, 69, 74, 77].forEach((m, i) => pluck(m, t + i * 0.07, 0.085, 0.6, 'triangle', fx, 0.6)); },
    wrong: t => { pluck(51, t, 0.14, 0.35, 'sawtooth', lp(500)); pluck(50, t + 0.12, 0.14, 0.45, 'sawtooth', lp(420)); },
    kill: t => { thumpFx(t, 0.3, 90, 34); noise(t, 0.12, 0.14, 2200, 0.8, 'lowpass', 200); }, isolate: t => { noise(t, 0.12, 0.35, 3000, 1.4, 'bandpass', 260); thumpFx(t + 0.3, 0.3, 70, 38); pluck(50, t + 0.3, 0.08, 0.7, 'triangle', fx, 0.7); },
    say: t => { for (let i = 0; i < 3; i++) pluck([66, 71, 68][i], t + i * 0.055, 0.045, 0.09, 'square', lp(1600)); },
    boot: t => { [50, 57, 62, 69].forEach((m, i) => pluck(m, t + i * 0.16, 0.08, 1.8, 'triangle', fx, 0.8)); }, login: t => { pluck(62, t, 0.07, 0.6, 'triangle', fx, 0.6); pluck(69, t + 0.1, 0.07, 0.8, 'triangle', fx, 0.6); },
    win: t => { [[50, 0], [57, 0.02], [62, 0.18], [66, 0.36], [69, 0.54], [74, 0.8], [78, 0.82], [81, 0.84]].forEach(([m, d]) => pluck(m, t + d, 0.1, 2.6, 'triangle', fx, 0.9)); },
    lose: t => { [[62, 0], [61, 0.35], [57, 0.7], [50, 1.1], [38, 1.12]].forEach(([m, d]) => pluck(m, t + d, 0.15, 2.2, 'sawtooth', lp(600), 0.9)); thumpFx(t + 1.1, 0.4, 80, 28); }
  };
  function lp(f) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.connect(fx); return b; }
  function thumpFx(t, a, f1, f2) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + 0.18); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3); o.connect(g); g.connect(fx); o.start(t); o.stop(t + 0.35); }

  A.play = function (name) { if (!ctx || ctx.state !== 'running' || muted || !FX[name]) return; const n = performance.now(); if (n - (last[name] || 0) < (name === 'type' ? 25 : 60)) return; last[name] = n; try { FX[name](ctx.currentTime + 0.005); } catch (e) { /* a lost sound is not worth a crash */ } };
  /** 0..1, follows what the player can see */
  A.threat = v => { target = U.clamp(+v || 0, 0, 1); };
  /** menu | game | lose | off */
  A.scene = s => { scene = s; if (s !== 'game') target = 0; };
  A.unlock = function () { if (!init()) return; if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { }); on = true; };
  A.mute = function (v) { if (v === undefined) return muted; muted = !!v; if (ctx) to(master.gain, muted ? 0 : vol, 0.05); const s = st(); if (s) { s.mute = muted; B.Save.store(); } A.onchange && A.onchange(); return muted; };
  A.volume = function (v) { if (v === undefined) return vol; vol = U.clamp(+v, 0, 1); if (vol > 0) muted = false; if (ctx) to(master.gain, muted ? 0 : vol, 0.05); const s = st(); if (s) { s.vol = vol; s.mute = muted; B.Save.store(); } A.onchange && A.onchange(); return vol; };
  A.music = function (v) { if (v === undefined) return musicVol; musicVol = U.clamp(+v, 0, 1); if (ctx) to(music.gain, musicVol, 0.05); const s = st(); if (s) { s.music = musicVol; B.Save.store(); } return musicVol; };
  A.state = () => ({ ctx: ctx ? ctx.state : 'none', scene, threat, muted, vol });
  A.load = () => { const s = st(); if (s) { vol = s.vol; muted = s.mute; musicVol = s.music; } };
  if (typeof document !== 'undefined') {
    for (const e of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(e, () => A.unlock(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => { }); else if (on) ctx.resume().catch(() => { }); });
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
