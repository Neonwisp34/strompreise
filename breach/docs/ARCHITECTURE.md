# BREACH architecture and contracts

Classic scripts, one global `BREACH` (alias `B`), no bundler, no dependencies, no network. Everything in `js/core`, `js/attack`, `js/content`
and `js/core/shellcmd.js` must run in Node with no DOM (`tools/load.js`). Load order: `js/manifest.json` for headless, `index.html` for the browser.

## Hard rules
1. **UI and bot mutate the world only through `world.act(name, params)`** → `{ok,msg,job?}`. Show `msg` to the player. Reading state directly is fine.
2. **Ground truth is hidden**: `_mal`, `_tid`, `alert.fp`, `tl[].fp`, `world.arts` must never influence what the UI shows during play. (Debrief may.) Only `world.reports` (analysis results) and alerts tell the player.
3. **Inert content**: attacker command lines and scripts are recognisable but elided with `‹…›` so they can't run. No working payloads, encoded blobs that decode to anything, exploit code, or real malware hashes. Fictional companies, `.example` domains, IPs 10.20.0.0/24 internal and 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 external only.
4. ATT&CK IDs are **Enterprise v20.2**. T1562.x and T1070.001 no longer exist: use T1685 (Disable or Modify Tools), T1685.001 (Disable or Modify Windows Event Log), T1685.005 (Clear Windows Event Logs), T1686.003 (Windows Host Firewall), T1574.001 (DLL). Lessons mention the old ID.
5. Never use `alert/confirm/prompt`, `window.open`, downloads, or external fetches. Wrap `localStorage` in try/catch.
6. Text from state goes in with textContent (`UI.el` children are safe). Escape with `B.U.esc` before innerHTML.
7. iPad: every action reachable by touch. Right-click = long-press through `UI.menuOn`, and also a visible button. No hover-only features. Inputs 16px on coarse pointers.
8. Readable code, comments where non-obvious. Keep files focused.

## Core (`js/core`, done, read the source)
- `B.U`: rng, Emitter, dt/time/date (UTC), bytes, num, esc, clock, wild.
- `B.VFS`, `B.Registry`: `host.fs.get/list/write/remove/rename/move/copy/walk/files/can`, `VFS.resolve(cwd,p)`; `host.reg.key/getv/set/delv/delk`, `Registry.fmt(v)`.
- `B.Host`: `procs services tasks users sessions conns shares wmi fw av log missing installed isolated online encrypted wallpaper`; helpers `spawn kill connect closeConn addService setService addTask addUser logon logoff ev(templateKey,data,opts) reboot`.
- `B.EventLog`: `T` templates, `CH` channels, `host.log.channel(c)`, `EventLog.message(e)`, `EventLog.xml(e)`.
- `B.World`: `hosts hostList mail edge alerts jobs queue tl arts biz stats over t shift reports c2 systems domain.users`; `step(dt) act alert log hit plant removed judge detect job finish result knownState hostState egress(host,{ip,domain,port,proc,tunnel}) lan(a,b,port) isAdmin principals`.
  Events on `world.em`: `alert, alert:upd, job{j,what}, timeline, act, artifact, artifact:gone{a,by}, detect{tid,how}, biz{n,why,biz}, host{host,what}, mail, cred{user,what}, edge{ip|domain|dns}, patch{host,kb,vector}, event{host,e}, proc:new, proc:exit, conn:new, svc, report, over`, plus `red:say {text,mood}` (attacker chat) and `red:act {tid,host,phase}`.
- `B.Actions`: the full list of defender actions, params in the source of `actions.js`.
- `B.Analyze`: kinds `proc file conn task service reg user mail wmi fw session event av exclusion`. `ref`: pid, path, conn id, task path, service name, `key|value` for reg, user name, mail id, wmi name, rule name, session id, event uid.
- `B.Seed`: baseline; `HOSTS`, `USERS`. `B.Content.seedHost(host,rng)` hook adds documents.
- Time: 1 game second = 20 simulated seconds. The game loop calls `world.step(0.1..0.25)`.

## Shared UI (`js/ui/kit.js`, `css/base.css`, done)
`UI.el add clear btn icon switch menuOn justLongPressed table tree tabs`. Use the CSS tokens; support light and dark.

## Shell (`js/shell/*`, `css/shell.css`) provides
- `B.Icons.svg(name,size)` → SVG string. Names (all required): `logo start search explorer folder folder-open file file-text file-image file-pdf file-xlsx file-docx file-pptx file-exe file-dll file-zip file-ps1 file-html file-config file-enc drive pc network recycle terminal taskmgr shield shield-ok shield-warn shield-bad firewall eventvwr regedit services taskschd mail browser notepad settings xdr book server dc web backup honeypot user users key lock wifi volume volume-off battery bell pause play fast gear close min max restore back forward up refresh cut copy paste rename delete new sort view more check warn error info chevron link attach flag bug isolate patch scan kill block camera calc power keyboard map clock trophy skull heart plus minus filter`.
- `B.Apps.register({id,name,icon,w,h,single,pin,mount(win,args)})`; `B.Shell.open(id,args)` → win. `single:true` focuses the existing window and calls `win.onArgs(args)` if set.
- `win`: `{id,app,el,body,setTitle(t),setIcon,close(),focus(),onClose(fn),every(ms,fn) (auto-cleared; not called while minimised),onArgs}`. `win.body` is a flex column, height 100%.
- `B.Shell.menu(x,y,[{label,icon,fn,disabled,danger}|'-'])`, `B.Shell.dialog({title,text,icon,buttons:['OK','Cancel'],input})` → Promise<{button,value}>, `B.Shell.toast({app,icon,title,text,sev,onclick})`, `B.Shell.uac({program,publisher})` → Promise<bool>.
- `B.Shell.boot(world)`, `B.Shell.teardown()`, `B.Shell.lock()`, `B.Shell.world`, `B.Shell.theme(v)`, `B.Shell.osk(targetInput|null)`, `B.Shell.setWallpaper(name)`.
- `B.act(name,params)`: calls `world.act`, toasts failures, plays a sound, returns the result.
- Apps in this package: `explorer notepad mail browser settings calc`.

## Defender apps (`js/apps/*`, `js/core/shellcmd.js`, `css/apps.css`) provides
- App ids: `terminal taskmgr security eventvwr regedit services taskschd xdr`. All accept `args.host` and show a "Connect to another computer" picker; title includes the host when remote.
- Deep links: `taskmgr {host,pid}`, `eventvwr {host,channel,uid}`, `regedit {host,path,name}`, `services {host,name}`, `taskschd {host,path}`, `xdr {tab,host,alert}`; `explorer {host,path,select}`; `mail {id}`.
- `B.UIEvidence.open(host,kind,ref)` opens the right app at the right item. `B.UIEvidence.analyze(host,kind,ref)` runs analysis and shows the report card.
- `B.ShellCmd.create(world,hostId,{mode:'ps'|'cmd'})` → `{prompt(),run(line)->{out:[{t,c}],clear,exit,mode,cwd},complete(line),history}` pure logic, Node-testable.

## Attacker (`js/attack/*`) provides
- `B.Techniques[tid] = {id,name,tactic,formerly?}`; `B.Threats[tid]` = AV-style names.
- `new B.Attacker(world,cfg)` pushes itself on `world.systems`. cfg: `{skill 0..1, speed, stealth 0..1, noise, ops (parallel operators), objective:'ransomware'|'exfil'|'domain'|'wipe'|'miner'|'mailtheft', entry:[...], allow:[tids]|null, infra:{domains,phish,reentry}, adapt 0..1, taunt 0..1, script?}`.
  `status()` → `{footholds:[{host,integrity,c2}], phase, progress 0..1, objective, evicted, dark, infraLeft}`; must call `world.finish({win:true,kind:'evicted'...})` when it has no way back, and `world.finish({win:false,kind,reason,tid,data})` on objective.
- `new B.Ambient(world,{level})`: benign activity and false positives. `new B.Bot(world,{skill 0..1})`: plays the defender through `world.act` using only player-visible information.

## Content and game (`js/content/*`, `js/game/*`, `css/game.css`) provides
- `B.Lessons[tid] = {what, how, sees:[...], stops:[...], real, former?}`; `B.Levels=[{id,n,name,brief,hosts,missing:{host:[{kb,title,vector}]},attacker,ambient,shift,unlock,coach,goals,twist,setup?(world)}]`; `B.Emails`, `B.Content.seedHost`.
- `B.Game`: menu, campaign, endless, HUD, coach (tutorial), red chat, endings, debrief+replay, save. `B.Audio`: `play(name)`, `threat(0..1)`, `mute`, `volume`. `B.Audio.play` names: `click open close notify alert-low alert-high alert-critical job-done detect wrong kill type win lose login boot isolate say tick`.

## Attacker mode (`js/attack/player.js`, `js/attack/defender.js`, `js/red/*`, `css/red.css`) provides
- `B.Player extends B.Attacker`: the same techniques with the planner switched off. `menu()` lists every move with its state and reason, `launch(ctx,{pace,opt,compose})` starts one, `stop(op)`, `rent()`, `setSleep(v)`, `odds(mail)`, `preview(mail)`, `tally()`. `trained` is the set of cleared lessons; `launch` refuses anything outside it, whatever the UI does.
- `B.RedShell` (`js/attack/redshell.js`, headless): the terminal. `create(player,{run,launch})` → `run(line)→{out,clear}`, `onAsync(lines)`, `step()`, `complete(line)`, `ideas()`, `prompt()`, `how(ctx,{opt,compose})` = the lines that start a move. Every move in `Player.menu()` needs a line, tests check it. Real commands run in a `ShellCmd` session with `as:{user,lvl,home}`. Invented tools live in `TOOLS`; no real tool names, switches or hints at them there. `js/red/term.js` is the screen.
- `B.Defender extends B.Bot`: cl4ude as analyst. Same rule as for the bot: only what a player could see, changes only through `world.act`. Emits `say{mood,text}` and `did{t,kind,text}`; `alarm` 0..1, `now`.
- Live mode: `Defender.consult()` asks `this.advisor` (tests) or `B.Live.guard(brief, moves)` every 25 s. `brief()` is the analyst's desk, `options()` the offered steps. `Live.reply` answers for whichever side cl4ude plays. `Game.setLive(on, say, side)` is the only place that switches it on by click.
- `B.Range`: one module per lesson, `start(id)`, `judge(run,def,ctx,opt)` (true or the reason why that choice misses the point), `done(run)`. `B.Ops`: the ten operations, `Ops.free(o)`, `Ops.start(op,seed,trained)`.
- `B.Red`: `hub range lesson practise quiz ops brief freeOp start over end` and the console `mount unmount tick pause`. `js/red/console.js` has its own loop and removes every listener in `unmount`.
- Saved under `red: {trained, ops, runs}`; merging two devices keeps the union.
- The world reports results from the defender's side: `over.win === false` means the player won.
- Class names in `css/red.css` share one page with the desktop. Prefix new ones (`r…`) and check for clashes.
