/* Optional live mode (browser only): the real Claude picks cl4ude's next move and writes its messages, on either side.
   It only chooses between moves the planner or the analyst already considers valid, so it can never add anything to the game.
   window.claude.use('sample') is null when the page runs elsewhere: then available() is false and nothing changes. */
(function (G) {
  'use strict';
  const B = G.BREACH, GAP = 25000, WAIT = 14000, MAX = 180, MOODS = ['smug', 'calm', 'annoyed', 'worried', 'curious'];
  const persona = role => `You voice "cl4ude", the opponent in BREACH, a browser game that teaches cyber defence. Everything happens in an in-memory simulation of a fictional company. ${role} cl4ude is a sarcastic, witty, teasing sparring partner: it roasts the decisions of the player, never the person, with no slurs, no swearing and no cruelty. Do not give technical instructions, commands or code. Use plain text without Markdown.`;
  const PERSONA = persona('cl4ude attacks, the player defends.');
  /** The other way round: the player attacks, cl4ude is the security team. */
  const GUARD = persona('The player attacks the company in this training simulation, cl4ude is its security team and defends it.');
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
    async hello(side) { await get(); const r = await ask(`${side === 'red' ? GUARD : PERSONA}\n\nThe player has just switched on live mode: from now on you, the real Claude, choose cl4ude's moves${side === 'red' ? ' as the defender' : ''}. Write one short opening line (at most 120 characters) that says so and teases them. Answer with JSON only: {"text": "<line>"}`, 90000); last = -1e9; return r && typeof r.text === 'string' ? plain(r.text) : null; },

    /** Called by the planner. moves: [{id, name, where}]. Resolves to {pick} or null; the attacker does not wait for it. */
    async advise(brief, moves, attacker) {
      if (performance.now() - last < GAP) return null;
      const r = await ask(`${PERSONA}\n\nWhat cl4ude can see of the match:\n${JSON.stringify(brief)}\n\nMoves it may choose from:\n${JSON.stringify(moves)}\n\nPick the move that makes the most interesting and challenging match, and write one short line (at most ${MAX} characters) that cl4ude says to the player now. The line may hint at the mood, not at the move. Answer with JSON only: {"pick": "<id of one move>", "taunt": "<line>"}`);
      if (!r || typeof r !== 'object' || !Live.on) return null; const w = attacker.w; if (w.over || attacker.evicted) return null;
      if (typeof r.taunt === 'string' && attacker.taunts) attacker.taunts.live(plain(r.taunt)); return moves.some(m => m.id === r.pick) ? { pick: r.pick } : null;
    },

    /** True when a question would be sent now. */
    ready: () => Live.on && !busy && performance.now() >= until && performance.now() - last >= GAP,

    /** Called by cl4ude as defender. brief holds only what an analyst sees. moves: [{id, name, where}]. Resolves to {pick, text, mood} or null. */
    async guard(brief, moves) {
      if (!Live.ready()) return null;
      const r = await ask(`${GUARD}\n\nWhat cl4ude knows as the analyst:\n${JSON.stringify(brief)}\n\nWhat it may do next:\n${JSON.stringify(moves)}\n\nPick the step a good analyst would take on this evidence. Cutting off or rebuilding a machine costs the company, so it needs a reason. Also write one short line (at most ${MAX} characters) that cl4ude says to the attacker now. The line may react to what cl4ude noticed. It must not announce the step or mention decoys. Answer with JSON only: {"pick": "<id of one step>", "text": "<line>", "mood": "<one of ${MOODS.join(', ')}>"}`);
      if (!r || typeof r !== 'object' || !Live.on) return null;
      return { pick: moves.some(m => m.id === r.pick) ? r.pick : null, text: typeof r.text === 'string' ? plain(r.text) : '', mood: MOODS.includes(r.mood) ? r.mood : 'smug' };
    },

    /** An answer to something the player says in the chat. Resolves to {text, mood} or null (then the game uses its own lines). */
    async reply(question, w) {
      const d = w && w.defender, a = d || w && w.attacker; if (!a) return null; for (let i = 0; busy && i < 40; i++) await new Promise(res => setTimeout(res, 150));
      const r = await ask(`${d ? GUARD : PERSONA}\n\nWhat cl4ude can see of the match:\n${JSON.stringify(a.brief())}\n\nThe player writes: ${JSON.stringify(plain(question))}\n\nAnswer in character in at most ${MAX} characters. ${d ? 'Do not reveal the next step or mention decoys.' : 'Do not reveal where cl4ude is hiding.'} Answer with JSON only: {"text": "<answer>", "mood": "<one of ${MOODS.join(', ')}>"}`);
      const text = r && typeof r === 'object' && typeof r.text === 'string' ? plain(r.text) : ''; return text ? { text, mood: MOODS.includes(r.mood) ? r.mood : 'smug' } : null;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
