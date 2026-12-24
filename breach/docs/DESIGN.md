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

## 12. Build checklist
- [ ] Kernel: VFS+ACL, registry, processes, services, tasks, users, network, event log, clock, RNG
- [ ] Defender action API + job queue + scoring + timeline
- [ ] Shell: boot, lock, PIN, desktop, taskbar, Start, search, windows+snap, quick settings, notifications, touch
- [ ] Explorer, Notepad, Mail, Browser, Settings, touch keyboard
- [ ] Terminal: PowerShell + cmd commands
- [ ] Task Manager, Windows Security, Firewall, Event Viewer, Regedit, Services, Task Scheduler
- [ ] XDR console: alerts, network map, hunt, response jobs, honeypots
- [ ] Attacker: 50+ techniques, planner, adaptation, taunts, live mode
- [ ] Ambient benign activity and false positives
- [ ] 12 levels, tutorial coach, field guide, endless
- [ ] Endings, score, debrief + replay
- [ ] Audio
- [ ] iPad: touch targets, long-press, safe areas, on-screen keyboard
- [ ] Tests: core, commands, inertness of attacker strings, technique IDs vs STIX, e2e play-through
- [ ] Bot matches: hundreds per tuning round, difficulty curve
- [ ] Independent review, then 3 critique-and-polish passes
- [ ] Publish, instructions, technique list
