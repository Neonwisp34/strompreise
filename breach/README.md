# BREACH

You defend a company network. An AI called cl4ude attacks it with real MITRE ATT&CK techniques. Everything happens inside the page: no networking, no working attack code, nothing touches your computer.

Or you swap sides: in Red Team mode you attack and cl4ude defends.

## Start

Open `index.html` in a browser. There is nothing to install or build. On an iPad, use the hosted page in landscape.

## How to defend

1. Choose **Defend**. The PIN is on the sticky note: 1337. Shifts 1 and 2 guide you with a ring around the next thing to click.
   New to this? A short **Watch how to play** demo auto-plays the first time you open a shift (skip it any time), and any underlined word opens a plain-English meaning 2014 the full list is under **Glossary**.
2. Open **Bastion XDR** and pick an alert. **Analyze** tells you what the process, file, mail or address really is, and suggests a response.
3. Remove what lets it return before you end the process: scheduled task, Run key, service, stolen password, missing update. Otherwise it comes back.
4. You win when nothing of cl4ude is left. Holding out until the end of the shift also counts, but never above a D.
5. Watch **Continuity**. Isolating servers and blocking business sites costs points, and at zero you lose without any help from cl4ude.
6. Afterwards, **See how it happened** replays every step with its technique ID.

The desktop is there to be used: PowerShell (`bx` lists the response commands), Event Viewer, Registry Editor, Task Manager, Services and Task Scheduler all work on the same simulated machines. The game pauses when you leave the tab.

## How to attack

**Watch how** on the Red Team menu plays a short terminal walkthrough before you start.

1. Choose **Attack instead**, then **Start training**. Every technique has a lesson on the range: a short explanation, one exercise on a network nobody defends, one question about the trace it leaves. That clears it for live use. There is no way around it.
2. Operation 1 needs six lessons, the later ones build on those. The briefing lists what is missing.
3. In an operation, orange tools can be used now. The others say what they need. Time stands still while a card is open.
4. Type or click: the console has a **terminal** and **buttons**, and both do the same things. In the terminal, looking around, autostarts, accounts and copying use the real Windows commands. Tools that steal, break in or destroy are invented for this game: real steps, made-up names. `todo` lists what is possible now, `man <command>` explains a command, Tab completes, and the clock waits while you type.
5. Get in, set up an autostart (scheduled task, Run key), then follow the steps at the top. Without an autostart, one ended process can throw you out. From operation 4 on, have a second channel ready as well.
6. The meter at the top right shows how alarmed cl4ude is. Loud moves wake it up. It ends processes, quarantines files, blocks your servers, resets passwords, patches, isolates and rebuilds machines, and warns the staff.
7. From operation 7 on you no longer see its alerts, only what happens to you.

## Live mode

On the hosted page, **Play against the real Claude** (title screen, Red Team menu, or "Live" next to cl4ude during a match) lets the real Claude steer cl4ude and write its lines, whichever side it is on. It asks for permission first and uses your Claude account. If an answer is late or missing, the game's own cl4ude carries on.

## Documents

- `docs/TECHNIQUES.md`: all 85 techniques with their ATT&CK IDs, what they do in the game and what evidence they leave, and the lesson that teaches them
- `docs/DESIGN.md`: design, decisions and reasons, balance results, what was not checked
- `docs/ARCHITECTURE.md`: how the code fits together

## Tests

```
node tools/test-core.js
node tools/test-shell.js
node tools/test-apps.js
node tools/test-attack.js
node tools/test-red.js
node tools/test-red-ui.js
node tools/test-term.js
node tools/test-term-ui.js
node tools/balance.js 40 all
node tools/balance-red.js 40 all --briefing
node tools/test-live.js
node tools/balance-live.js 60
```

Not affiliated with Microsoft, MITRE or any company. ATT&CK is a registered trademark of The MITRE Corporation.
