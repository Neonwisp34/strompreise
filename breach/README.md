# BREACH

You defend a company network. An AI called cl4ude attacks it with real MITRE ATT&CK techniques. Everything happens inside the page: no networking, no working attack code, nothing touches your computer.

## Start

Open `index.html` in a browser. There is nothing to install or build. On an iPad, use the hosted page in landscape.

## How to play

1. Choose **Play**. The PIN is on the sticky note: 1337. Shifts 1 and 2 guide you with a ring around the next thing to click.
2. Open **Bastion XDR** and pick an alert. **Analyze** tells you what the process, file, mail or address really is, and suggests a response.
3. Remove what lets it return before you end the process: scheduled task, Run key, service, stolen password, missing update. Otherwise it comes back.
4. You win when nothing of cl4ude is left. Holding out until the end of the shift also counts, but never above a D.
5. Watch **Continuity**. Isolating servers and blocking business sites costs points, and at zero you lose without any help from cl4ude.
6. Afterwards, **See how it happened** replays every step with its technique ID.

The desktop is there to be used: PowerShell (`bx` lists the response commands), Event Viewer, Registry Editor, Task Manager, Services and Task Scheduler all work on the same simulated machines. The game pauses when you leave the tab.

## Documents

- `docs/TECHNIQUES.md`: all 85 techniques with their ATT&CK IDs, what they do in the game and what evidence they leave
- `docs/DESIGN.md`: design, decisions and reasons, balance results, what was not checked
- `docs/ARCHITECTURE.md`: how the code fits together

## Tests

```
node tools/test-core.js
node tools/test-shell.js
node tools/test-apps.js
node tools/test-attack.js
node tools/balance.js 40 all
```

Not affiliated with Microsoft, MITRE or any company. ATT&CK is a registered trademark of The MITRE Corporation.
