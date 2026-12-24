/* BREACH core utilities. Classic script: works in the browser and in Node (tools/load.js). */
(function (G) {
  'use strict';
  const B = G.BREACH = G.BREACH || {};
  const U = B.U = {};

  /** Deterministic RNG (mulberry32). */
  U.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r = {
      next,
      float: (lo, hi) => lo + next() * (hi - lo),
      int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
      chance: p => next() < p,
      pick: arr => arr[Math.floor(next() * arr.length)],
      weighted(items, w) { let s = 0; for (const i of items) s += Math.max(0, w(i)); let x = next() * s; for (const i of items) { x -= Math.max(0, w(i)); if (x <= 0) return i; } return items[items.length - 1]; },
      shuffle(arr) { const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; },
      hex(n) { let s = ''; while (s.length < n) s += Math.floor(next() * 16).toString(16); return s; },
      guid() { const h = r.hex(32); return `{${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}}`.toUpperCase(); }
    };
    return r;
  };

  /** Stable pseudo-SHA256 of a string: looks right, is not a real digest. */
  U.fakeHash = function (s) {
    let out = '', h = 2166136261;
    for (let r = 0; r < 8; r++) { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) + r * 31; h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1540483477); out += (h >>> 0).toString(16).padStart(8, '0'); }
    return out.toUpperCase();
  };

  U.Emitter = class {
    constructor() { this._h = {}; }
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return () => this.off(ev, fn); }
    off(ev, fn) { const a = this._h[ev]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
    emit(ev, data) { for (const k of [ev, '*']) { const a = this._h[k]; if (a) for (const f of a.slice()) f(data, ev); } }
  };

  const p2 = n => String(n).padStart(2, '0');
  U.p2 = p2;
  /** All sim dates are handled as UTC internally so every machine shows the same thing. */
  U.date = d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  U.time = d => { const h = d.getUTCHours(); return `${h % 12 || 12}:${p2(d.getUTCMinutes())} ${h < 12 ? 'AM' : 'PM'}`; };
  U.timeS = d => { const h = d.getUTCHours(); return `${h % 12 || 12}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())} ${h < 12 ? 'AM' : 'PM'}`; };
  U.dt = d => U.date(d) + ' ' + U.timeS(d);
  U.iso = d => d.toISOString().replace('T', ' ').slice(0, 23);
  U.clock = s => `${p2(Math.floor(s / 60))}:${p2(Math.floor(s % 60))}`;
  U.bytes = n => n < 1024 ? n + ' bytes' : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
  U.num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  U.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.wild = (pat) => new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
})(typeof globalThis !== 'undefined' ? globalThis : window);
