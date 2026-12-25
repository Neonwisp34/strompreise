/* Plain-English glossary. Game.term(id, label?) wraps a word so a tap explains it in normal words;
   Game.jargon() opens a browsable list. Captions and lessons can embed {word} to auto-wrap a term.
   Definitions are deliberately jargon-free: say what it is, then why you care. */
(function (G) {
  'use strict';
  const B = G.BREACH, UI = B.UI, el = UI.el, Game = B.Game;

  /* id -> { w: the word shown, s: one-line plain meaning, y: why it matters to you (optional) } */
  const TERMS = Game.GLOSSARY = {
    alert: { w: 'alert', s: 'A warning the security console raises when it notices something odd.', y: 'Your job is to read each one and decide: real attack, or nothing?' },
    analyze: { w: 'analyze', s: 'Press Analyze on an alert to get the plain story: what happened, on which machine, and what to do.', y: 'Always analyze before you act. Guessing gets you a false alarm.' },
    process: { w: 'process', s: 'A running program. Task Manager lists them all.', y: 'Attacker code runs as a process. End the process and that code stops.' },
    pid: { w: 'PID', s: 'The ID number Windows gives a running program.', y: 'Two programs can share a name, so the PID tells them apart.' },
    persistence: { w: 'persistence', s: 'A trick that quietly restarts the attacker whenever the machine reboots or you kill them.', y: 'This is why things "come back". Remove the restart trick or you fight forever. (ATT&CK TA0003)' },
    task: { w: 'scheduled task', s: 'A job Windows runs on a timer or at logon. Normal admin tool, also a favourite hiding spot.', y: 'A hidden one re-launches the attacker. Delete it to stop the respawn. (T1053)' },
    runkey: { w: 'Run key', s: 'A spot in the registry that launches a program every time someone logs in.', y: 'Classic restart trick. Delete the value, not just the program. (T1547.001)' },
    registry: { w: 'registry', s: 'Windows\u2019 giant settings database. Registry Editor browses it.', y: 'Attackers tuck restart entries and config in here.' },
    lsass: { w: 'LSASS', s: 'The Windows program that holds everyone\u2019s logged-in passwords in memory.', y: 'If an attacker reads it, they steal live credentials. (T1003.001)' },
    sam: { w: 'SAM', s: 'The local file where a PC stores its account password hashes.', y: 'Steal it and you can crack or reuse local logins. (T1003.002)' },
    creddump: { w: 'credential dumping', s: 'Stealing passwords or their hashes out of a machine.', y: 'Once they have a password, "logging in" looks legit. Reset it. (T1003)' },
    hash: { w: 'hash', s: 'A scrambled fingerprint of a password (or a file).', y: 'Attackers can sometimes log in with just the hash, no password needed.' },
    lateral: { w: 'lateral movement', s: 'Hopping from the machine they own to the next one.', y: 'Watch the network map. Cut them off before they reach the important servers. (TA0008)' },
    privesc: { w: 'privilege escalation', s: 'Going from a normal user to an administrator on a machine.', y: 'Admin means they can do anything there. (TA0004)' },
    c2: { w: 'C2', s: 'The attacker\u2019s remote control channel \u2014 "command and control". The implant phones home for orders.', y: 'Block the server it calls and the implant goes deaf. (TA0011)' },
    beacon: { w: 'beacon', s: 'The regular "I\u2019m still here" check-in an implant sends to its C2 server.', y: 'A steady heartbeat to a weird address is a dead giveaway. (T1071)' },
    exfil: { w: 'exfiltration', s: 'Copying stolen data out of the network to the attacker.', y: 'If this finishes, the data is gone. Cut the channel first. (TA0010)' },
    ransomware: { w: 'ransomware', s: 'Malware that scrambles files and demands payment to unlock them.', y: 'The loud, expensive ending. Stop it before it starts encrypting. (T1486)' },
    isolate: { w: 'isolate', s: 'Cut a machine off the network so nothing can reach it (or leave it).', y: 'Traps an attacker on one box \u2014 but an isolated machine can\u2019t do its job either. Watch Continuity.' },
    quarantine: { w: 'quarantine', s: 'Lock a suspicious file away so it can\u2019t run.', y: 'Safer than delete: you can still look at it.' },
    firewall: { w: 'firewall', s: 'The gatekeeper that allows or blocks network connections.', y: 'Add a rule to block the attacker\u2019s server.' },
    honeypot: { w: 'decoy', s: 'A fake machine or file left out as bait.', y: 'Nobody real touches it, so any touch is an intruder. Free detection.' },
    canary: { w: 'honey credential', s: 'A fake username/password planted as a trap.', y: 'If someone tries it, you\u2019ve caught them \u2014 it opens nothing real.' },
    mfa: { w: 'MFA', s: 'A second login step, like a phone approval, on top of the password.', y: 'Stops a stolen password on its own from working. (defeats T1078)' },
    phishing: { w: 'phishing', s: 'A fake email that tricks someone into clicking or opening the wrong thing.', y: 'How most attacks start, including shift one. (T1566)' },
    payload: { w: 'payload', s: 'The actual harmful part that runs once a lure works.', y: 'The attachment opens \u2192 the payload runs \u2192 the attacker is in.' },
    implant: { w: 'implant', s: 'The attacker\u2019s program left behind on a machine to keep control.', y: 'Find it, cut its phone-home, and remove what restarts it.' },
    ioc: { w: 'IOC', s: 'An "indicator of compromise" \u2014 a clue like a bad file name, hash or address.', y: 'Hunt the same clue across every machine to find all the infected ones.' },
    fp: { w: 'false positive', s: 'An alert about something that turns out to be harmless.', y: 'Over-react to these and you punish your own staff. It costs you score.' },
    continuity: { w: 'Continuity', s: 'A meter of how well the business is still running.', y: 'Isolate or break too much and it drops. Hit zero and you lose by your own hand.' },
    xdr: { w: 'XDR', s: 'Bastion XDR \u2014 your main console. Alerts on one side, the response buttons on the other.', y: 'This is your cockpit. Live here.' },
    soc: { w: 'SOC', s: 'Security Operations Centre \u2014 the team (you, tonight) that watches for attacks.', y: 'SOC-01 is your own workstation.' },
    eventvwr: { w: 'Event Viewer', s: 'Windows\u2019 log book of everything that happened.', y: 'The receipts. When an alert is thin, the logs fill in the story.' },
    sysmon: { w: 'Sysmon', s: 'An extra logger that records detailed events like one program launching another.', y: 'Its logs are gold for spotting attacker behaviour.' },
    attack: { w: 'ATT&CK', s: 'MITRE\u2019s public catalogue of real attacker techniques, each with an ID like T1059.', y: 'Every threat here maps to a real one. Tap a code to read the official page.' },
    dwell: { w: 'dwell time', s: 'How long an attacker sits undetected before you catch them.', y: 'Shorter is better. The scoreboard rewards speed.' },
    patch: { w: 'patch', s: 'A fix that closes a hole in software.', y: 'Patch the weak machine and that way in slams shut. (defeats T1190)' },
    service: { w: 'service', s: 'A background program Windows starts on its own, often as admin.', y: 'A fake service is both persistence and power. (T1543.003)' },
    beaconing: { w: 'beaconing', s: 'The pattern of an implant checking in with C2 over and over.', y: 'Same tiny connection on a clock = suspicious.' }
  };
  /* spellings that should resolve to a term id when embedded as {word} */
  const ALIAS = { analysis: 'analyze', analyse: 'analyze', 'scheduled-task': 'task', 'run-key': 'runkey', credentials: 'creddump', credential: 'creddump', 'command-and-control': 'c2', decoy: 'honeypot', honeypots: 'honeypot', beaconing: 'beacon', isolation: 'isolate', 'false-positive': 'fp', processes: 'process' };
  const find = k => { k = String(k).toLowerCase().trim(); if (TERMS[k]) return k; if (ALIAS[k]) return ALIAS[k]; const s = k.replace(/\s+/g, '-'); if (ALIAS[s]) return ALIAS[s]; for (const id in TERMS) if (TERMS[id].w.toLowerCase() === k) return id; return null; };
  Game.hasTerm = k => !!find(k);

  let pop = null;
  const close = () => { if (pop) { pop.remove(); pop = null; document.removeEventListener('pointerdown', onDoc, true); G.removeEventListener('resize', close); } };
  const onDoc = e => { if (pop && !pop.contains(e.target) && !e.target.classList.contains('term')) close(); };
  function openPop(id, anchor) {
    close(); const t = TERMS[id]; if (!t) return;
    pop = el('div.term-pop', { role: 'dialog' }, el('b', t.w), el('p', t.s), t.y ? el('p.why', t.y) : null, el('button.term-more', { type: 'button', onclick: () => { close(); Game.jargon(id); } }, 'All terms \u2192'));
    document.body.append(pop); const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), G.innerWidth - pw - 8), y = r.bottom + 8; if (y + ph > G.innerHeight - 8) y = Math.max(8, r.top - ph - 8);
    pop.style.left = x + 'px'; pop.style.top = y + 'px'; requestAnimationFrame(() => pop && pop.classList.add('in'));
    setTimeout(() => { document.addEventListener('pointerdown', onDoc, true); G.addEventListener('resize', close); }, 0);
  }

  /** Wrap a word as a tappable term. label defaults to the term's own word. */
  Game.term = function (key, label) {
    const id = find(key); if (!id) return document.createTextNode(label || key);
    return el('button.term', { type: 'button', title: 'What does this mean?', onclick: e => { e.stopPropagation(); e.preventDefault(); openPop(id, e.currentTarget); } }, label || TERMS[id].w);
  };

  /** Turn a string with {word} markers into nodes, each marker a tappable term. Returns an array. */
  Game.caption = function (text) {
    const out = []; let i = 0, m; const rx = /\{([^}]+)\}/g;
    while ((m = rx.exec(text))) { if (m.index > i) out.push(text.slice(i, m.index)); const parts = m[1].split('|'); out.push(Game.term(parts[1] || parts[0], parts[0])); i = rx.lastIndex; }
    if (i < text.length) out.push(text.slice(i)); return out;
  };

  /** Browsable list of every term, optionally scrolled to one. Uses the game's sheet. */
  Game.jargon = function (focusId) {
    const list = el('div.jargon'); const items = [];
    for (const id in TERMS) { const t = TERMS[id]; const row = el('div.jg-row' + (id === focusId ? '.hit' : ''), { id: 'jg-' + id }, el('b', t.w), el('p', t.s), t.y ? el('p.why', t.y) : null); items.push(row); }
    const search = el('input.jg-find', { type: 'search', placeholder: 'Find a word\u2026', 'aria-label': 'Find a word', oninput: e => { const q = e.target.value.toLowerCase(); for (let k = 0; k < items.length; k++) { const id = Object.keys(TERMS)[k], t = TERMS[id]; items[k].hidden = q && !(t.w.toLowerCase().includes(q) || t.s.toLowerCase().includes(q)); } } });
    list.append(...items); Game.sheet('Plain-English glossary', el('div', el('p.jg-lead', 'Every bit of jargon in BREACH, in normal words. Tap any underlined word elsewhere to jump here.'), search, list), 'wide');
    if (focusId) setTimeout(() => { const e = document.getElementById('jg-' + focusId); if (e) e.scrollIntoView({ block: 'center' }); }, 60);
  };
})(this);
