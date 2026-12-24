/* Optional live mode (browser only): the real Claude picks cl4ude's next move and writes its messages.
   It only chooses between moves the planner already considers valid, so it can never add anything to the game.
   window.claude.use('sample') is null when the page runs elsewhere: then available() is false and nothing changes. */
(function (G) {
  'use strict';
  const B = G.BREACH, GAP = 25000, WAIT = 14000, MAX = 180, MOODS = ['smug', 'calm', 'annoyed', 'worried', 'curious'];
  const PERSONA = 'You voice "cl4ude", the opponent in BREACH, a browser game that teaches cyber defence. Everything happens in an in-memory simulation of a fictional company. cl4ude is a sarcastic, witty, teasing sparring partner: it roasts the decisions of the player (the defender), never the person, with no slurs, no swearing and no cruelty. Do not give technical instructions, commands or code. Use plain text without Markdown.';
  let sample = null, asked = null, refused = false, busy = false, last = -1e9, until = 0;

  const get = () => asked || (asked = (async () => { try { const c = G.claude; sample = c && c.use ? await c.use('sample') : null; } catch (e) { sample = null; } return sample; })());
  const plain = s => String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX);

  /** One request at a time, with a deadline. Resolves to the parsed JSON or null; never throws. */
  async function ask(prompt, wait) {
    if (!Live.on || busy || performance.now() < until) return null; busy = true; last = performance.now(); const ctl = new AbortController(); let timer;
    try {
      const s = await get(); if (!s) { Live.on = false; return null; }
      const late = new Promise(res => { timer = setTimeout(() => { ctl.abort(); res(null); }, wait || WAIT); });
      const job = Promise.resolve(s.json(prompt, { signal: ctl.signal, cache: false })).catch(fail); return await Promise.race([job, late]);
    } catch (e) { return fail(e); } finally { clearTimeout(timer); busy = false; }
  }
  function fail(e) { const code = e && e.code; if (code === 'not_granted') { Live.on = false; refused = true; } else if (code === 'rate_limited') until = performance.now() + 120000; return null; }

  const Live = B.Live = {
    on: false,
    /** Also applies the saved setting, unless the viewer refused in this visit. */
    available: () => get().then(s => { const st = B.Save && B.Save.data && B.Save.data.settings; if (s && st && st.live && !refused) Live.on = true; return !!s; }),
    /** enable() or enable(true) switches it on, enable(false) off. */
    enable(v) { Live.on = v !== false; refused = false; if (Live.on) get().then(s => { if (!s) Live.on = false; }); return Live.on; },
    disable() { Live.on = false; },
    refused: () => refused,
    /** Called from the click that switches live mode on, so that the permission prompt appears here and not during a shift. */
    async hello() { await get(); const r = await ask(`${PERSONA}\n\nThe player has just switched on live mode on the title screen: from now on you, the real Claude, choose cl4ude's moves. Write one short opening line (at most 120 characters) that says so and teases them. Answer with JSON only: {"text": "<line>"}`, 90000); last = -1e9; return r && typeof r.text === 'string' ? plain(r.text) : null; },

    /** Called by the planner. moves: [{id, name, where}]. Resolves to {pick} or null; the attacker does not wait for it. */
    async advise(brief, moves, attacker) {
      if (performance.now() - last < GAP) return null;
      const r = await ask(`${PERSONA}\n\nWhat cl4ude can see of the match:\n${JSON.stringify(brief)}\n\nMoves it may choose from:\n${JSON.stringify(moves)}\n\nPick the move that makes the most interesting and challenging match, and write one short line (at most ${MAX} characters) that cl4ude says to the player now. The line may hint at the mood, not at the move. Answer with JSON only: {"pick": "<id of one move>", "taunt": "<line>"}`);
      if (!r || typeof r !== 'object' || !Live.on) return null; const w = attacker.w; if (w.over || attacker.evicted) return null;
      if (typeof r.taunt === 'string' && attacker.taunts) attacker.taunts.live(plain(r.taunt)); return moves.some(m => m.id === r.pick) ? { pick: r.pick } : null;
    },

    /** An answer to something the player says in the chat. Resolves to {text, mood} or null (then the game uses its own lines). */
    async reply(question, w) {
      const a = w && w.attacker; if (!a) return null;
      const r = await ask(`${PERSONA}\n\nWhat cl4ude can see of the match:\n${JSON.stringify(a.brief())}\n\nThe player writes: ${JSON.stringify(plain(question))}\n\nAnswer in character in at most ${MAX} characters. Do not reveal where cl4ude is hiding. Answer with JSON only: {"text": "<answer>", "mood": "<one of ${MOODS.join(', ')}>"}`);
      const text = r && typeof r === 'object' && typeof r.text === 'string' ? plain(r.text) : ''; return text ? { text, mood: MOODS.includes(r.mood) ? r.mood : 'smug' } : null;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
