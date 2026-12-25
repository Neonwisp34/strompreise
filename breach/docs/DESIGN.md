# BREACH: design document

You are the on-call analyst at Halden & Pryce Logistics. The attacker is **cl4ude**, an AI red-team operator
(yes, the thing that built the game). It runs a real kill chain against a simulated Windows network. You find it,
understand it and throw it out before it reaches its objective.

## 1. Pillars
1. **State is the truth.** Nothing is scripted theatre. The implant *is* a process with a connection, a parent and a
   persistence entry in the simulated machine. Kill it, block it, delete its task: the attacker loses exactly that.
2. **Real tradecraft, inert content.** Technique names, IDs, event IDs, log fields and parent/child process shapes are real.
   Payloads are not: attacker command lines carry `‹…›` elisions, so nothing pastes into a real machine.
3. **Triage is the game.** You can't do everything at once. Analyst jobs run at most 3 in parallel, false positives and
   over-isolation burn **Business Continuity**, and the attacker keeps working.
4. **The attacker talks back.** cl4ude reacts to what you did, in character, and changes plan because of it.
5. **You learn something true.** Every technique has a lesson: what it is, what it leaves behind, what stops it.

## 2. Core loop
`notice` (alert, odd process, beacon, log entry, mail) → `analyze` (3 s job: signer, hash reputation, parentage, verdict,
technique) → `respond` (kill, quarantine, block, reset, isolate, patch) → attacker **adapts** → repeat until evicted.

### Win
* **Evicted**: no live implant, no working persistence, no valid way back in (or infrastructure budget spent).
* **Held the line**: the shift ends and the objective was never completed (smaller bonus).
### Lose (each with a visible, explained consequence)
| Ending | What you see |
|---|---|
| Ransomware (T1486) | Files on the share are really renamed and scrambled, wallpaper becomes the ransom note |
| Exfiltration (T1041/T1567.002/T1048.003) | Leak site shows the exact files that left |
| Domain takeover (T1003.006) | Every account in the domain listed as owned |
| Destruction (T1485) | Servers go dark one by one |
| Cryptomining (T1496.001) | Compute bill, fans, all hosts pegged |
| Business collapse | You did it yourself: continuity hit 0 |

## 3. Time
1 game second = 20 simulated seconds. A beacon every 3 to 6 s reads as a 60 to 120 s interval in the logs, which is what
real implants look like. Speeds: pause, 0.5x, 1x, 2x. Pausing lets you read and queue; jobs only progress in game time,
so pausing helps comprehension without being an exploit.

## 4. The machine
A from-scratch OS shell that behaves like Windows 11: boot, lock, PIN, centred taskbar, Start, search, snap layouts,
Explorer, Terminal (PowerShell + cmd), Task Manager, Windows Security, Event Viewer, Registry Editor, Services,
Task Scheduler, Mail, browser, Notepad, Settings, touch keyboard. Every admin tool accepts a **target host**, exactly as the
real MMC consoles do ("Connect to another computer"). Backing model per host: NTFS-like VFS with ACLs, registry, processes,
services, scheduled tasks, users/sessions, TCP/UDP connections, event channels, AV and host firewall state.

## 5. The network
| Host | Role | Why the attacker wants it |
|---|---|---|
| SOC-01 | your workstation | rarely targeted before late levels |
| WS-FIN-07 | finance workstation (D. Okafor) | phishable, invoices |
| WS-HR-12 | HR workstation (L. Marchetti) | phishable, personnel files |
| WS-IT-03 | IT admin workstation (T. Brandt) | admin session cached in LSASS |
| WEB-01 | public web server | exploitable when unpatched |
| FS-01 | file server | crown jewels |
| BK-01 | backup server | recovery: hit before ransomware |
| DC-01 | domain controller | game over |
Levels use subsets. Honeypots add a decoy host.

## 6. The attacker
Goal-directed planner over simulation state, not a script. Each technique is an action with preconditions, duration, noise,
artefacts, effects and counters. The planner scores valid actions by objective progress, stealth, and what the defender has shown they
can detect. **Adaptation rules** (all visible in play):
* C2 domain/IP blocked → fallback channel (T1008), later DNS tunnelling (T1071.004); limited infrastructure.
* Implant killed → comes back through persistence if you missed it; new name and hash (T1036.005).
* Persistence type removed → that type is devalued; tries services, WMI, accessibility features instead.
* Credentials reset → old hashes stop working; must dump again.
* Host isolated → abandons it, pivots from another foothold or re-phishes.
* Patch installed → exploit is removed from the option list.
* Honeypot touched → gives itself away; higher levels sniff out badly placed decoys.
* Log clearing when it feels watched, which is itself a loud event (1102).
**Live mode** (hosted link only, opt-in): the real Claude picks between the planner's valid moves and writes the taunts.

## 7. Scoring
Detection (by technique, faster is better) + eviction + time + continuity remaining − data lost − false positives.
Grades S/A/B/C/D/F. Endless: waves with rising attacker skill on one persistent network.

## 8. Campaign
12 levels + endless. See `js/content/levels.js`. Each introduces 2 to 5 techniques, unlocks tools and hosts, and has a twist.

## 9. Debrief
Replay with a scrubber, network map and full timeline: attacker step, technique ID, evidence left (event ID, file, key),
your response and delay, and what would have stopped it.

## 10. Audio
All WebAudio synthesis: threat-layered drone, heartbeat on high threat, distinct alert tones per severity, UI ticks,
win/lose stings. Mute and volume in the tray.

## 11. Decisions made without asking
| Decision | Why |
|---|---|
| ATT&CK **v20.2** (Dec 2026), checked against MITRE's STIX data | v19+ retired T1562.x and T1070.001. Lessons show the old ID too |
| Original logo, icons and wallpaper; "Windows 11"-style, not a trademark copy | Near-identical behaviour without shipping someone else's art or posing as a real login page |
| PIN is handed to you on screen | A fake OS must never ask for a real password |
| Attacker command lines are elided with `‹…›` | Recognisable to a defender, useless to an attacker; enforced by a test |
| Classic scripts, no bundler, no dependencies | Works hosted, from `file://`, and headless in Node for bot matches |
| Jobs cost time, clicks don't | Keeps the OS feeling real while making triage the hard part |
| Remote administration instead of 8 desktops | It is how real responders work, and it fits an iPad |
| All companies, people, domains (`.example`) and IPs (RFC 5737) are fictional | Nothing in the game points at anything real |
| Eviction means no implant, no working persistence and no way back in. Isolated or blocked implants still count as present | Containment buys time, it is not a cleanup. Otherwise "isolate everything" wins |
| Holding out until the end of the shift counts as a win, but the grade is capped at D | A stalemate should unlock the next shift, not reward it |
| Isolating servers, blocking business domains and similar outages cost continuity, and zero continuity loses the match | Security that nobody can work with is an outage. It also stops brute-force strategies |
| Repeated MFA prompts are answered by number matching, not by MFA alone | That is the real fix for push fatigue |
| A real attack is always reported as malicious or suspicious. "Mark as expected" is suggested only for harmless activity | The tools may be incomplete, but they must not teach a wrong habit |
| Processes that have already ended can still be examined from the sensor recording | Real EDR works like this, and short-lived commands would otherwise be unwinnable |
| No scripting (`for`, `foreach`, functions) in the simulated consoles | They run a fixed set of commands against the simulated machines. Pipelines cover what an analyst needs |
| cl4ude's messages and the technique notes sit in a strip under the top bar | Floating cards covered the windows, above all on iPad |
| Optional live mode asks the real Claude to choose among moves that the planner already considers valid | Real improvisation, without anything new entering the simulation |

## 12. Build checklist
- [x] Kernel: VFS+ACL, registry, processes, services, tasks, users, network, event log, clock, RNG
- [x] Defender action API + job queue + scoring + timeline
- [x] Shell: boot, lock, PIN, desktop, taskbar, Start, search, windows+snap, quick settings, notifications, touch
- [x] Explorer, Notepad, Mail, Browser, Settings, touch keyboard
- [x] Terminal: PowerShell + cmd commands
- [x] Task Manager, Windows Security, Firewall, Event Viewer, Regedit, Services, Task Scheduler
- [x] XDR console: alerts, network map, hunt, response jobs, honeypots
- [x] Attacker: 50+ techniques, planner, adaptation, taunts, live mode
- [x] Ambient benign activity and false positives
- [x] 12 levels, tutorial coach, field guide, endless
- [x] Endings, score, debrief + replay
- [x] Audio
- [x] iPad: touch targets, long-press, safe areas, on-screen keyboard
- [x] Tests: core, commands, inertness of attacker strings, technique IDs vs STIX, e2e play-through
- [x] Bot matches: hundreds per tuning round, difficulty curve
- [x] Independent review, then 3 critique-and-polish passes
- [x] Publish, instructions, technique list

### What was not checked

- A physical iPad or Safari. Touch was tested in Chromium at iPad and phone sizes.
- Audio by ear. Levels were measured: calm to critical is about twice as loud, and no effect clips.
- Live mode against the real Claude and the hosted save from a signed-in browser. Both were tested against stand-ins.

### Final balance run

Win rate of the bots over 40 matches per cell. "None" never reacts. The number is the bot's skill.

| Shift | None | 0.25 | 0.50 | 0.75 | 0.95 |
|---|---|---|---|---|---|
| 1 | 0% | 98% | 100% | 100% | 100% |
| 2 | 0% | 65% | 98% | 100% | 100% |
| 3 | 0% | 65% | 88% | 98% | 100% |
| 4 | 0% | 40% | 73% | 100% | 100% |
| 5 | 0% | 73% | 95% | 100% | 100% |
| 6 | 0% | 43% | 70% | 100% | 100% |
| 7 | 0% | 75% | 88% | 95% | 100% |
| 8 | 0% | 57% | 93% | 100% | 100% |
| 9 | 0% | 3% | 35% | 93% | 100% |
| 10 | 0% | 18% | 60% | 95% | 100% |
| 11 | 0% | 15% | 33% | 83% | 98% |
| 12 | 0% | 0% | 13% | 78% | 98% |

## 13. Attacker mode ("Red Team")

The sides swap: the player attacks Halden & Pryce, cl4ude defends it. Same simulated company, same engine, same rule that nothing works outside the page.

### Structure

1. **The range.** One module per technique. Each explains what the technique is, why it works and what it leaves behind, then hands over the real console with a static training network behind it: nobody defends it and nothing fails at random. The player picks the technique, chooses the target, launches it, and finally names the trace that gives it away. That clears the technique for live use.
2. **Operations.** Ten jobs with one objective each, against cl4ude as the analyst on shift. A technique that has not been cleared on the range stays locked. The briefing lists what the job needs and offers the missing modules.
3. **Free operation.** Any objective, any network size, any analyst strength.

### How a live match works

- The player starts moves from a toolkit sorted by ATT&CK tactic. A move is available only if the simulated world allows it right now, and if not, the card says what is missing.
- Moves take time and two can run at once. The pace can be careful, normal or fast: slower is quieter.
- The phishing desk builds a mail from recipient, kind, story and sender domain. The odds of a click follow from those choices and are shown.
- The implant workshop sets the build (program file, PowerShell in memory, DLL through rundll32, side-loading), the names, the channel and how often it calls home.
- cl4ude's analyst sees only alerts, reports and lists, exactly what a human defender sees, and changes the world only through `world.act`. It investigates, kills, quarantines, blocks, resets, patches, isolates, rebuilds, plants decoys and warns staff, each time because of something it found.
- Win: complete the objective. Lose: evicted (no session, no working autostart, no way back in), cut off for good, or out of time.

### Decisions

| Decision | Why |
|---|---|
| The player drives the same `Attacker` class with the planner switched off | One set of techniques, one set of traces. What the player learned defending is what they now cause |
| A separate console instead of the Windows desktop | An intruder does not sit at the victim's desk. The victim's screen is visible as a small live view |
| Colours swap with the seats: the player is clay now, cl4ude is blue | The palette already meant "side", so it carries the idea without a word |
| The console shows what was logged and which alerts fired | A real attacker would not see this. Learning needs it. From the seventh operation on, the wiretap is off and the full story comes in the debrief |
| Every technique needs its range module, with no skip switch | That is the point of the mode |
| The mail composer offers stories written for this fictional company and no free text | It teaches why a lure works without becoming a tool for writing real ones |
| Winning shows what it did to the people at Halden & Pryce and what would have stopped it | The mode should make better defenders |
| A "Watch how" demo plays before each shift and a tap-any-word glossary runs everywhere | Players called the game too jargon-heavy. The demo is a ghost-cursor walkthrough on a schematic stage (no live world, so it never breaks); the defender version shows the console, the attacker version shows the terminal. Both are skippable and auto-play only once per shift |
| No new attack detail: explanations stay conceptual, commands stay elided | Same test as before, extended to this mode |

### Checklist
- [x] Player engine: legal moves with reasons, choices, pace, phishing desk, channels
- [x] cl4ude as defender: reactions, voice, levels, uses visible information only
- [x] Range: a module for every technique, saved clearances, gating
- [x] Console: toolkit, map, victim screen, sessions, log view, chat; desktop, tablet, phone
- [x] Operations, free operation, score, endings, replay from the attacker's side
- [x] Tests: every module completes headless, inertness, defender reads no ground truth, balance
- [x] Played headless from both sides, polish passes

### Balance

Win rate of attacker bots over 40 matches per cell (`tools/balance-red.js 40 all --briefing`). They have cleared only the lessons the briefings have asked for so far, like a player going through the campaign. The number is how sensible the bot's choices are. An idle attacker never wins.

| Operation | 0.2 | 0.5 | 0.8 | 1.0 |
|---|---|---|---|---|
| 1 First Impressions | 98% | 98% | 100% | 98% |
| 2 Please Forward | 85% | 95% | 95% | 98% |
| 3 Loading Dock | 63% | 80% | 75% | 60% |
| 4 Other People's Keys | 58% | 95% | 88% | 90% |
| 5 Home Office | 70% | 88% | 88% | 70% |
| 6 Cold Storage | 48% | 85% | 98% | 100% |
| 7 Crown Jewels | 43% | 80% | 95% | 93% |
| 8 Nothing Personal | 48% | 85% | 78% | 95% |
| 9 Quiet, Please | 30% | 75% | 60% | 65% |
| 10 Mirror Match | 3% | 23% | 35% | 30% |

Operations 6 and 8 can also end in the player's favour when cl4ude isolates so much that the company stops. That costs the player a grade unless destroying machines was the job. The strongest bot is not always the most successful one, because it makes more moves and so more noise.

Defender mode is unaffected: 2,000 matches with the same seeds end identically before and after this mode was added.

### Found by playing it

- The padlock on an untrained tool inherited the style of the simulated lock screen and covered the page. Scripted clicks went through it, a mouse would not have. The check now uses real clicks.
- The first alert of a live match stopped the log, because of a space in a class name.
- An upload over a DNS channel failed with "antivirus stopped it". It is now unavailable, with the reason.
- The balance bots had every technique, a real player has only what the briefings ask for. With those, operation 6 could not be finished at all and four others were nearly hopeless. The missing lesson was mostly a second channel (T1571): cl4ude blocks one server and everything goes dark. The briefings now ask for it, and a test plays every operation with its own lessons only.
- Fast and loud beat quiet. cl4ude's reaction speed now depends on how alarmed it is.

### What was not checked

The same as in section 12: no physical iPad or Safari, no sound by ear.

### Live mode while attacking

The switch is the same as in defender mode and also sits in the Red Team menu and in the console. The real Claude then advises cl4ude, writes its lines and answers when the player talks back.

- **It sees the analyst's desk only:** alerts, confirmed findings, its own last steps, machine states. Never the attacker's goal or sessions. Decoys are left out, so that it cannot blurt them out.
- **It chooses from offered steps:** every step is one the game's analyst could take, backed by evidence. A useless answer changes nothing.
- **One extra step per 25 seconds.** The game's analyst keeps reacting by itself, so a slow answer never leaves the network undefended.

The first version made cl4ude weaker. On operation 10 a sensible adviser raised the attacker's win rate from 30% to 93%: each piece of advice cost a turn, and an early isolation used up the Continuity and the isolations that the servers needed later. Advice now waits behind urgent alerts, and where there is a file or backup server only those are offered for isolation. Win rates over 60 matches (`tools/balance-live.js 60`, attacker bot 0.6):

| Operation | Live off | Random adviser | Sensible adviser |
|---|---|---|---|
| 1 | 97% | 98% | 98% |
| 2 | 98% | 95% | 100% |
| 3 | 83% | 70% | 68% |
| 4 | 92% | 93% | 98% |
| 5 | 93% | 90% | 85% |
| 6 | 92% | 63% | 82% |
| 7 | 90% | 88% | 87% |
| 8 | 87% | 68% | 92% |
| 9 | 78% | 78% | 68% |
| 10 | 32% | 28% | 32% |

The advisers were scripts. How well the real Claude plays, and what it writes, was not tested: it answers only on the hosted page.

### The attacker's terminal

The player asked for typing instead of clicking, as authentic as possible, with made-up names wherever a real command would be a weapon. The terminal (`js/attack/redshell.js`, `js/red/term.js`) stands next to the buttons and does exactly the same things.

| Decision | Why |
|---|---|
| Real Windows commands for looking around, autostarts, accounts, hiding, searching, copying and signing in elsewhere | They are ordinary administration, documented by Microsoft, and the player learns something true. Syntax is as strict as the original, down to the space after `binPath=`. The output comes from the simulated machine, seen as the stolen account |
| Invented tools for everything that steals, breaks in, blinds or destroys | The steps and their order follow the technique, the names and arguments exist only here. `man` gives the ATT&CK ID and says that the tool is made up. Nothing says what it stands for in a real toolbox, and the trace line leaves out registry paths and file names for these tools |
| Tool names were searched on GitHub | One name used so far belonged to a real research tool for hidden channels. It is called "understudy" now |
| Steps have to be typed in order | That is the part worth learning. Going too fast gives an error and sometimes an alert |
| Real commands leave a real process event | Looking around is quiet, but not invisible. Many commands within seconds are reported as a burst |
| Typed names count | "OneDriveSync" is less suspicious than "TotallyNotMalware". The discount needs the lesson on names, like in the workshop |
| `/sc minute` brings the implant back faster than `/sc onlogon` | It does so in reality |
| A path that does not exist is accepted | Windows accepts it, too. It starts nothing and is evidence |
| Typed passwords are refused | Nobody should type a password into a game. `net user ... /random` is real and does the job |
| The clock waits while a line is being typed | Otherwise slow typists lose to the clock. `wait off` turns it off |
| Buttons are the default on phones | Typing long lines on glass is no fun. The strip above the keyboard offers whole lines, Tab and history |

Checked by `tools/test-term.js` (all lessons cleared by typing only, whole matches typed by a bot, syntax errors, forbidden words) and `tools/test-term-ui.js` (four screen sizes). Not checked: a real iPad keyboard.
