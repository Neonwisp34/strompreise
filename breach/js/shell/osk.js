/* On-screen touch keyboard. Types into the focused field with real keydown/input events and never takes focus.
   While it is open, fields carry inputmode="none" so an iPad does not raise its own keyboard as well. */
(function (G) {
  'use strict';
  const B = G.BREACH, UI = B.UI, el = UI.el, S = B.Shell, D = document, O = B.OSK = {};
  const LET = [['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'BS'], ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', "'", 'EN'], ['SH', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '?', 'SH'], ['SY', 'CT', 'TB', '\\', '-', 'SP', '.', '$', 'LF', 'UP', 'DN', 'RT', 'HD']];
  const SYM = [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'BS'], ['\\', '/', '|', '-', '_', '$', '%', '"', "'", '`', 'EN'], ['~', '@', '#', '&', '*', '(', ')', '{', '}', '[', ']', '^'], ['SY', '=', '+', '<', '>', 'SP', ':', ';', '!', ',', 'ES', 'TB', 'HD']];
  const NAMES = { BS: 'Backspace', EN: 'Enter', TB: 'Tab', ES: 'Escape', LF: 'ArrowLeft', RT: 'ArrowRight', UP: 'ArrowUp', DN: 'ArrowDown' };
  const FIELD = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]),textarea';
  let pan = null, target = null, sym = false, shift = 0, ctrl = false, mo = null, auto = false;

  const editable = e => !!(e && e.matches && e.matches(FIELD) && !e.readOnly && !e.disabled);
  const quietAll = root => { for (const i of (root || D).querySelectorAll(FIELD)) if (!i.dataset.osk) { i.dataset.osk = i.getAttribute('inputmode') || '-'; i.setAttribute('inputmode', 'none'); } };
  const restoreAll = () => { for (const i of D.querySelectorAll('[data-osk]')) { i.dataset.osk === '-' ? i.removeAttribute('inputmode') : i.setAttribute('inputmode', i.dataset.osk); delete i.dataset.osk; } };

  function insert(t, text) {
    const type = text === null ? 'deleteContentBackward' : text === '\n' ? 'insertLineBreak' : 'insertText'; let s = null, e = null; try { s = t.selectionStart; e = t.selectionEnd; } catch (_) { }
    if (s === null || s === undefined) { t.value = text === null ? t.value.slice(0, -1) : t.value + text; } else if (text === null) { if (s === e) { if (!s) return; t.setRangeText('', s - 1, s, 'end'); } else t.setRangeText('', s, e, 'end'); } else { if (t.maxLength > 0 && t.value.length - (e - s) + text.length > t.maxLength) return; t.setRangeText(text, s, e, 'end'); }
    t.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: type })); if (t.tagName === 'INPUT') t.scrollLeft = t.scrollWidth;
  }
  function key(k, text) {
    const t = (D.activeElement && D.activeElement !== D.body && D.activeElement.closest && !D.activeElement.closest('.osk') && D.activeElement) || (target && target.isConnected ? target : D.body); const init = { key: k, bubbles: true, cancelable: true, ctrlKey: ctrl, shiftKey: shift > 0 }; const ok = t.dispatchEvent(new KeyboardEvent('keydown', init));
    if (ok && !ctrl && editable(t)) {
      if (k === 'Backspace') insert(t, null); else if (k === 'Enter') { if (t.tagName === 'TEXTAREA') insert(t, '\n'); else if (t.form) t.form.requestSubmit(); else t.dispatchEvent(new Event('change', { bubbles: true })); } else if (k === 'Tab') { const f = [...(t.closest('.win,.modal,.sr') || D).querySelectorAll('input,textarea,select,button')].filter(x => x.offsetParent && !x.disabled && x.tabIndex >= 0); const n = f[f.indexOf(t) + 1]; if (n) n.focus(); }
      else if (/^Arrow/.test(k)) { try { let p = t.selectionStart; if (k === 'ArrowLeft') p = Math.max(0, p - 1); else if (k === 'ArrowRight') p++; else if (t.tagName === 'TEXTAREA') { const v = t.value, ls = v.lastIndexOf('\n', p - 1) + 1, col = p - ls; if (k === 'ArrowUp') { if (ls) { const ps = v.lastIndexOf('\n', ls - 2) + 1; p = Math.min(ps + col, ls - 1); } } else { const ne = v.indexOf('\n', p); if (ne >= 0) { const nn = v.indexOf('\n', ne + 1); p = Math.min(ne + 1 + col, nn < 0 ? v.length : nn); } } } t.setSelectionRange(p, p); } catch (_) { } }
      else if (text) insert(t, text);
    }
    if (ctrl && ok && editable(t) && /^[aA]$/.test(k)) t.select(); t.dispatchEvent(new KeyboardEvent('keyup', init)); S.sfx('tick'); if (ctrl) { ctrl = false; draw(); }
  }
  function press(c) { if (c === 'SH') { shift = shift === 0 ? 1 : shift === 1 ? 2 : 0; return draw(); } if (c === 'SY') { sym = !sym; return draw(); } if (c === 'CT') { ctrl = !ctrl; return draw(); } if (c === 'HD') return O.close(); if (c === 'SP') return key(' ', ' '); if (NAMES[c]) return key(NAMES[c]); const t = shift && /[a-z]/.test(c) ? c.toUpperCase() : shift && c === "'" ? '"' : c; key(t, t); if (shift === 1) { shift = 0; draw(); } }
  const LBL = { SH: ['shift'], BS: ['backspace'], EN: ['enter'], HD: ['chevron-down'], LF: ['chevron', 180], RT: ['chevron', 0], UP: ['chevron-up'], DN: ['chevron-down'] };
  function draw() {
    if (!pan) return; const grid = pan.lastChild; UI.clear(grid); for (const row of sym ? SYM : LET) { const r = el('div.osk-r'); for (const c of row) { const I = LBL[c]; const txt = { SY: sym ? 'abc' : '&123', CT: 'Ctrl', TB: 'Tab', ES: 'Esc', SP: '' }[c]; const lab = txt !== undefined ? txt : shift && /^[a-z]$/.test(c) ? c.toUpperCase() : shift && c === "'" ? '"' : c; const b = el('button.osk-k.k-' + (/^[A-Z]{2}$/.test(c) ? c : 'c') + ((c === 'SH' && shift) || (c === 'CT' && ctrl) ? '.on' : '') + (c === 'SH' && shift === 2 ? '.lock' : ''), { type: 'button', tabindex: -1, 'aria-label': NAMES[c] || { SH: 'Shift', SY: 'Symbols', SP: 'Space', HD: 'Hide keyboard' }[c] || c, html: I ? `<span style="display:grid;transform:rotate(${I[1] || 0}deg)">${B.Icons.svg(I[0], 18)}</span>` : B.U.esc(lab) }); hold(b, c); r.append(b); } grid.append(r); }
  }
  function hold(b, c) { let t = 0, rep = 0; const stop = () => { clearTimeout(t); clearInterval(rep); b.classList.remove('dn'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('dn'); press(c); if (/^(BS|LF|RT|UP|DN|SP)$/.test(c)) t = setTimeout(() => { rep = setInterval(() => { if (!b.isConnected) return stop(); press(c); }, 60); }, 420); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, stop); b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('contextmenu', e => e.preventDefault()); }

  /** osk(input) shows it for that field, osk(true) shows it for whatever is focused, osk(null) hides it. */
  S.osk = function (t) { if (t === null || t === false) return O.close(); if (t && t !== true && t.focus) { target = t; quietAll(); t.focus({ preventScroll: true }); } O.open(); };
  O.open = function () {
    if (pan || !S.root) return; quietAll(); pan = el('div.osk', { onpointerdown: e => { if (!e.target.closest('.osk-x')) e.preventDefault(); } }, el('div.osk-h', el('span.osk-g'), el('button.osk-x', { type: 'button', 'aria-label': 'Close keyboard', tabindex: -1, html: B.Icons.svg('close', 14), onclick: O.close })), el('div.osk-b')); S.root.append(pan); sym = false; shift = 0; ctrl = false; draw(); S.oskOpen = true; S.root.classList.add('osk-on'); S.root.style.setProperty('--osk-h', pan.offsetHeight + 'px'); B.WM.relayout(); mo = new MutationObserver(() => quietAll()); mo.observe(D.body, { childList: true, subtree: true });
    const a = D.activeElement; if (editable(a)) { target = a; setTimeout(() => a.isConnected && a.scrollIntoView({ block: 'nearest' }), 60); }
  };
  O.close = function () { if (!pan) return; pan.remove(); pan = null; if (mo) mo.disconnect(); mo = null; if (!auto) restoreAll(); S.oskOpen = false; if (S.root) { S.root.classList.remove('osk-on'); S.root.style.removeProperty('--osk-h'); B.WM.relayout(); } };
  /** Called by Shell.boot. On touch devices the keyboard follows focus, as Windows does without a hardware keyboard. */
  O.init = function (on) {
    const want = () => S.prefs.oskAuto && S.coarse(); let hw = 0, wo = null;
    O.setAuto = () => { auto = want(); if (wo) { wo.disconnect(); wo = null; } if (auto) { wo = new MutationObserver(() => quietAll()); wo.observe(D.body, { childList: true, subtree: true }); quietAll(); } else if (!pan) restoreAll(); }; O.setAuto();
    on(D, 'focusin', e => { if (editable(e.target)) { target = e.target; if (want() && Date.now() - hw > 4000) O.open(); } }); on(D, 'focusout', () => setTimeout(() => { if (pan && auto && !editable(D.activeElement)) O.close(); }, 180)); on(D, 'keydown', e => { if (e.isTrusted && e.key.length === 1) { hw = Date.now(); if (pan && auto) O.close(); } }, true);
    on({ addEventListener() { }, removeEventListener() { if (wo) wo.disconnect(); auto = false; restoreAll(); target = null; } }, 'x', null);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
