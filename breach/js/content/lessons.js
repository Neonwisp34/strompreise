/* One lesson per ATT&CK (Enterprise v20.2) technique in the game, written from the defender's chair.
   {what, how, sees:[evidence and where to look], stops:[mitigations; the "In game:" line names the action], real?, former?} */
(function (G) {
  'use strict';
  const B = G.BREACH = G.BREACH || {};
  const L = B.Lessons = {};
  const add = (id, what, how, sees, stops, real, former) => { L[id] = { what, how, sees, stops, real: real || null }; if (former) L[id].former = former; };

  /* ------------------------------------------------ Initial access */
  add('T1566.001', 'An email with a file attached that does something its name does not mention. Still the cheapest way into most companies.',
    'The sender borrows a routine you already have, such as an invoice, a CV or a customs form, so opening the file feels like work. The file carries a macro, a script or a disc image; the first click only opens it, the second one ("Enable content") runs it.',
    ['Mail: look-alike sender domain, SPF/DKIM/DMARC failure in the headers, a macro-enabled or double-extension attachment', 'Sysmon 11: a file written under Outlook\'s cache or Downloads, carrying a Mark of the Web (ZoneId=3)', 'Sysmon 1 or Security 4688: WINWORD.EXE or EXCEL.EXE as the parent of a shell'],
    ['Block macros in files from the internet (Office does this by default since 2022, unless someone "fixed" it)', 'Attachment sandboxing, and enforcing DMARC on incoming mail', 'In game: analyze the message, then purge it from every mailbox and block the sender. One copy left behind is one more click.'],
    'Emotet spread for years through Word attachments, often sent as replies inside real, stolen email threads.');
  add('T1566.002', 'A phishing mail whose payload is a link, usually to a sign-in page that belongs to somebody else.',
    'The page copies a login the target uses daily and forwards whatever is typed. Links pass attachment scanners because there is no attachment, only a sentence and some urgency.',
    ['Mail: the link text says one domain and the target says another', 'Sysmon 22: a DNS query for a domain nobody in the company has visited before', 'Security 4624 shortly afterwards, from an address that user has never worked from'],
    ['Phishing-resistant MFA (passkeys, FIDO2): the credential only works on the real domain', 'Rewriting and checking links at click time', 'In game: purge the mail, block the domain at the edge, then reset the password of whoever clicked.'],
    'In 2016 a fake Google security warning with a shortened link gave attackers the mailbox of a US presidential campaign chairman.');
  add('T1190', 'Breaking in through software you deliberately put on the internet. No user has to click anything.',
    'A bug in a web application or appliance lets a crafted request do more than the developer intended. The attacker\'s code then runs as the web server\'s own account.',
    ['Sysmon 1: the IIS worker w3wp.exe starting cmd.exe or powershell.exe. A web server has no reason to open a shell', 'Sysmon 11: new script files in the web root or the uploads folder', 'The web log C:\\inetpub\\logs\\LogFiles: odd requests just before that'],
    ['Patch internet-facing systems first, and quickly', 'Keep the web server in its own network segment with a low-privilege account', 'In game: XDR > Hosts, open WEB-01 and install the missing update. After that the exploit is off the menu.'],
    'Equifax, 2017: an Apache Struts flaw with a patch already available for two months exposed data on about 147 million people.');
  add('T1133', 'Walking in through the VPN, remote desktop gateway or other door you built for staff.',
    'Remote access services are meant to accept strangers\' connections as long as the password fits. With a valid password and no second factor, the intruder looks like a colleague working from home.',
    ['Security 4624 from the VPN address range at a strange hour or from a strange place', 'The same account active on two machines at once', 'XDR: a sign-in from a source this user has never used'],
    ['MFA on every remote access path, without exceptions for "just this one account"', 'Disable accounts nobody uses', 'In game: enforce MFA for the user, reset the password and block the source address.'],
    'Colonial Pipeline, 2021: the way in was an old VPN account with a leaked password and no MFA.');
  add('T1078.002', 'Using a real domain account that belongs to someone else. No malware is needed when you have the keys.',
    'Every sign-in is technically legitimate, so tools that look for bad files see nothing. What gives it away is context: this person, that machine, this hour.',
    ['Security 4624 and 4672: an administrator session on a machine that admin never touches', 'Security 4648: one account using another account\'s credentials', 'Several hosts receiving sign-ins from one workstation within minutes'],
    ['Separate admin accounts that never log on to ordinary workstations', 'Short-lived privileges and MFA', 'In game: reset the account\'s credentials, then log off its sessions. Resetting alone does not end a session that is already open.'],
    'The 2013 Target breach began with network credentials stolen from a heating and refrigeration contractor.');
  add('T1195.002', 'The malicious code arrives inside a genuine, signed update from a supplier you trust.',
    'The attacker compromises the vendor\'s build or update system and lets the vendor do the distribution. Your own patching process installs it, politely and on schedule.',
    ['A signed, known application that suddenly makes new network connections (Sysmon 3 and 22)', 'The updater writes files that do not match the vendor\'s usual list (Sysmon 11)', 'The same odd behaviour on every machine that has the product'],
    ['Outbound allow-lists for servers: update tools rarely need the whole internet', 'Test updates on a few machines first', 'In game: a valid signature is a fact, not a verdict. Analyze the behaviour, block the domain, stop the updater service.'],
    'SolarWinds Orion, 2020: a trojanised update went out to roughly 18,000 customers.');
  add('T1534', 'Phishing sent from inside the company, using a mailbox the attacker already controls.',
    'Mail from a colleague skips the external-sender banner, passes every authentication check and gets answered. The attacker reads old threads first, to match the tone.',
    ['Mail: a perfectly authenticated message with an unusual request or attachment', 'The sender\'s account active from a machine that is not theirs', 'The same message to many colleagues within a minute'],
    ['Scan internal mail as well, not only what crosses the border', 'Confirm odd requests by phone', 'In game: purge the message, then treat the sending account as stolen: reset it and check the owner\'s workstation.'],
    'In 2013 the Syrian Electronic Army used compromised Financial Times mailboxes to phish other Financial Times staff.');

  /* ------------------------------------------------ Execution */
  add('T1204.002', 'A person opens the file. That is the entire technique, and it is why it works.',
    'Operating systems do what the logged-in user asks. The attacker only has to make the request look like the user\'s own idea.',
    ['Sysmon 1: a process whose parent is explorer.exe or an Office program and whose path is Downloads, Temp or AppData', 'The file\'s Zone.Identifier stream says it came from the internet', 'Security 4688 with a path no installed program uses'],
    ['Application allow-listing: programs in user folders do not run', 'Removing local admin rights, so that one click costs less', 'In game: kill the process, then quarantine the file. Killing without quarantining is an invitation.'],
    'ILOVEYOU, May 2000: a script named LOVE-LETTER-FOR-YOU.TXT.vbs reached millions of machines in days.');
  add('T1204.004', 'The victim is talked into pasting the attacker\'s command into the Run box, usually to prove they are human. Often called ClickFix.',
    'A web page quietly puts text on the clipboard and shows three friendly steps. The user launches it personally, so there is no download and no attachment to scan.',
    ['Sysmon 1: a shell or mshta.exe started by explorer.exe just after a browser visit', 'Registry: the RunMRU key under HKCU keeps what was typed into the Run box', 'Sysmon 22: a lookup for a domain seen nowhere else in the company'],
    ['Disable the Run dialog and script hosts for people who never need them', 'One sentence of training: no real CAPTCHA asks you to press Win+R', 'In game: kill the child process, block the page\'s domain and purge the mail that led there.'],
    'ClickFix pages became one of the main delivery routes for the Lumma information stealer in 2024.');
  add('T1059.001', 'PowerShell used as the attacker\'s toolbox. It is on every Windows machine, signed by Microsoft and wonderfully capable.',
    'Scripts can run from memory without a file on disk, talk to the network and call almost any Windows function. The tell is not PowerShell itself but how it was started and by whom.',
    ['PowerShell/Operational 4104: the script block text, logged after it has been decoded', 'Sysmon 1: hidden window, encoded command, or a parent such as Word', 'Sysmon 3: powershell.exe with a live outbound connection'],
    ['Constrained Language Mode and script signing for ordinary users', 'Leave 4104 logging on and send it somewhere the attacker cannot delete it', 'In game: check the parent and the command line before killing. IT uses PowerShell too, and is touchy about it.'],
    'Emotet\'s macros used PowerShell to fetch the actual malware.');
  add('T1059.003', 'The old command prompt, cmd.exe, running the attacker\'s commands and batch files.',
    'It is a small, dull, dependable way to chain built-in tools. Implants often start it for a second per command, so you see many short-lived copies.',
    ['Sysmon 1 or Security 4688: cmd.exe with /c and an unusual parent such as w3wp.exe, WmiPrvSE.exe or rundll32.exe', 'Bursts of whoami, net and ipconfig from the same parent', 'Batch files in Temp or ProgramData'],
    ['Process creation logging with command lines switched on', 'Restrict shells for service accounts', 'In game: the shell is the symptom. Analyze its parent and remove that.'],
    'WannaCry used cmd.exe to run the Windows tools that delete shadow copies.');
  add('T1059.005', 'Visual Basic in its three disguises: Office macros, VBScript files and HTML applications.',
    'A macro is a program living inside a document. Once allowed, it has the same rights as the person reading the document and can start other programs.',
    ['Sysmon 1: WINWORD.EXE or EXCEL.EXE starting a shell, wscript.exe or rundll32.exe', 'Sysmon 7: an Office process loading the VBA engine for a document from the internet', 'A .docm or .xlsm that arrived by mail'],
    ['Block internet macros by policy and allow only signed ones', 'Attack surface reduction: stop Office from creating child processes', 'In game: kill the child process first, then quarantine the document it came from.'],
    'Melissa, 1999: a Word macro that mailed itself to the first 50 contacts and overloaded mail servers worldwide.');
  add('T1569.002', 'Running something by turning it into a Windows service for a moment, often on another machine.',
    'The Service Control Manager starts programs as SYSTEM and accepts requests over the network from administrators. Create a service, start it, delete it: the program ran with the highest rights around.',
    ['System 7045 and Security 4697: a new service with a random name or a binary in an odd place', 'Sysmon 1: a process whose parent is services.exe but which belongs to no product', 'Security 5145: access to the ADMIN$ share just before'],
    ['Block inbound SMB between workstations', 'Unique local admin passwords on every machine (LAPS)', 'In game: Services, analyze the stranger, delete it. Then look at the machine it came from.'],
    'NotPetya used the legitimate PsExec tool, which works this way, to spread inside company networks.');
  add('T1047', 'Windows Management Instrumentation used to start processes on this machine or on a remote one.',
    'WMI is the management plumbing of Windows. An administrator can ask it to create a process on another computer without copying anything there first.',
    ['Sysmon 1: any shell whose parent is WmiPrvSE.exe', 'Security 4624 type 3 at the same second, naming the source machine', 'Security 4672: the sign-in had administrator rights'],
    ['Limit remote WMI to management stations with the host firewall', 'Fewer accounts with admin rights everywhere', 'In game: kill the child, then find the source address in the 4624 event and treat that host as compromised.'],
    'NotPetya used WMI together with stolen credentials when its other spreading methods failed.');

  /* ------------------------------------------------ Persistence */
  add('T1547.001', 'A registry value or Startup shortcut that launches the implant at every sign-in. The oldest trick that still pays.',
    'Windows reads a handful of Run keys at logon and starts everything listed there. A normal user can write to their own key, so no admin rights are needed.',
    ['Sysmon 13: a value set under ...\\CurrentVersion\\Run or RunOnce', 'Registry Editor: an entry pointing at AppData, Temp or ProgramData', 'A shortcut in the user\'s Startup folder that nobody made'],
    ['Alert on new autoruns; there are few honest ones per week', 'Application control on user-writable folders', 'In game: delete the value in Registry Editor. Kill the process only and it is back after the next sign-in.'],
    'Emotet added its downloaded payload to the current user\'s Run key.');
  add('T1053.005', 'A scheduled task that restarts the malware on a timer or at logon.',
    'Task Scheduler is meant for exactly this: run a program later, repeatedly, even as SYSTEM. Attackers hide theirs among the hundred that Windows ships with.',
    ['Security 4698 and TaskScheduler 106: a task was registered. Read who did it and what it runs', 'Task Scheduler: an action pointing at a user folder or a shell with arguments', 'TaskScheduler 200: the action started, neatly on the minute'],
    ['Restrict who may create tasks on servers', 'Compare tasks against a known-good list', 'In game: Task Scheduler on the affected host, analyze, delete. Then kill what it already started.'],
    'TrickBot kept itself alive with a scheduled task.');
  add('T1543.003', 'Installing the implant as a Windows service, or pointing an existing service at it.',
    'Services start at boot, run as SYSTEM and restart when they crash. It needs admin rights, so seeing one means the attacker already has them.',
    ['System 7045: a service was installed. On a server this should be rare and boring', 'Services: no description, no publisher, binary outside Program Files or System32', 'Sysmon 13: a changed ImagePath under ...\\Services\\'],
    ['Allow-listing for service binaries', 'Alert on every 7045 outside a change window', 'In game: stop the service, delete it, then quarantine the file it pointed to. Deleting alone only marks a running service.'],
    'Conficker ran as a service with a made-up name inside a shared svchost.exe process.');
  add('T1546.003', 'A WMI event subscription: "when this happens, run that". Invisible in Task Scheduler, Services and the Run keys.',
    'It has three parts: a filter (the trigger), a consumer (the command) and a binding that joins them. All of it lives in the WMI repository, not in any place people normally look.',
    ['Sysmon 19, 20 and 21: filter, consumer and binding created', 'WMI-Activity 5861: a permanent subscription was registered', 'A process that keeps returning with WmiPrvSE.exe as its parent and no autorun in sight'],
    ['Baseline the subscriptions: most machines have one or none', 'Collect Sysmon 19 to 21 centrally', 'In game: XDR host page, or the terminal: list the subscriptions and remove the stranger.'],
    'APT29\'s POSHSPY backdoor, described in 2017, stored itself entirely in WMI.');
  add('T1546.008', 'Replacing an accessibility tool, such as Sticky Keys, so that five taps on Shift at the lock screen open something else.',
    'The logon screen starts these helpers as SYSTEM before anyone has signed in. Swap the helper and you have a console without a password, also over Remote Desktop.',
    ['Sysmon 11: sethc.exe or utilman.exe rewritten in System32', 'Analysis: the file\'s hash or signature does not match the Windows original', 'Sysmon 1: a shell started by winlogon.exe'],
    ['Network Level Authentication for RDP, so the logon screen is not shown to strangers', 'File integrity monitoring on System32', 'In game: quarantine the impostor or remove its registry entry; Windows puts the original back.'],
    'The Deep Panda group used the Sticky Keys trick to get back in over Remote Desktop.');
  add('T1546.012', 'A registry setting for debugging that makes Windows start a different program whenever a certain one is launched.',
    'Image File Execution Options lets a developer attach a debugger to a program by name. Name the implant as the "debugger" and every start of, say, notepad.exe starts the implant instead.',
    ['Sysmon 13: a Debugger value under ...\\Image File Execution Options\\', 'Registry Editor: that key exists for a program nobody here debugs', 'Sysmon 1: a process with a surprising child each time it is opened'],
    ['Alert on any new Debugger value on machines without developers', 'Admin rights only for people who need them', 'In game: delete the Debugger value in Registry Editor.'],
    'The SolarWinds intruders set such a value for dllhost.exe to start their second stage.');
  add('T1136.001', 'Creating a new local account as a spare key.',
    'A fresh account with a dull name and administrator membership survives password resets for everyone else. It is only on that machine, so the domain team never sees it.',
    ['Security 4720: a user account was created, followed by 4732: added to Administrators', 'A local user nobody can explain, created today', 'Security 4624 with the computer name as the domain'],
    ['Alert on 4720 on workstations; nobody creates local users by hand any more', 'Deny network sign-in for local accounts', 'In game: disable or delete the account on that host, then look for who made it.'],
    'A 2018 US government alert on attacks against the energy sector describes accounts created to blend in at each victim.');
  add('T1505.003', 'A small script left on a web server that runs commands for whoever knows its address.',
    'It looks like one more page among hundreds. Requests to it are ordinary web traffic on the port that must stay open, so the firewall helps the attacker rather than you.',
    ['Sysmon 11: a new .aspx or .ashx in the web root, written by w3wp.exe itself', 'Sysmon 1: w3wp.exe starting cmd.exe', 'The web log: one page that receives POST requests from a single address'],
    ['Read-only web roots: deployment writes, the application does not', 'File integrity monitoring on the site', 'In game: quarantine the script and install the patch. Remove only the shell and they upload a new one. Install only the patch and the shell that is already there keeps working.'],
    'In early 2021 attackers left web shells on tens of thousands of Exchange servers through the ProxyLogon flaws.');
  add('T1098', 'Changing an existing account so that it keeps working for the attacker: extra groups, extra keys, extra rights.',
    'Adding a harmless user to a powerful group is quieter than creating a new one. Everyone recognises the name, nobody checks the membership.',
    ['Security 4732 or 4728: a member was added to a security-enabled group', 'An account whose rights do not fit the job title', 'Security 4672 for someone who should never get special privileges'],
    ['Review privileged groups on a schedule, by a human', 'Time-limited group membership', 'In game: analyze the account, disable it or reset it, and check who made the change.']);

  /* ------------------------------------------------ Privilege escalation */
  add('T1548.002', 'Going from "admin with a prompt" to "admin without a prompt" by abusing programs Windows elevates automatically.',
    'A few Microsoft tools elevate silently because they are trusted. If such a tool reads a setting the ordinary user can write, that setting can decide what it starts, with full rights.',
    ['Sysmon 13: unusual values under HKCU\\Software\\Classes, such as ms-settings', 'Sysmon 1: a High integrity process whose parent is fodhelper.exe or eventvwr.exe', 'No consent prompt was shown to anyone'],
    ['Do not give daily accounts admin rights; then there is nothing to bypass', 'Set UAC to "Always notify"', 'In game: kill the elevated process and delete the registry value that redirected it.'],
    'The eventvwr.exe variant, published by a researcher in 2016, turned up in the Erebus ransomware months later.');
  add('T1068', 'Using a bug in Windows or a driver to jump from ordinary user to SYSTEM.',
    'The kernel and system services run with the highest rights. A flaw in how they handle a request from below lets the caller borrow those rights.',
    ['Sysmon 1: a SYSTEM process with a parent that runs as a normal user', 'Sysmon 6: an odd driver loaded', 'System log: unexplained crashes shortly before'],
    ['Patching. Truly, just patching', 'Microsoft\'s vulnerable driver blocklist', 'In game: XDR > Hosts shows which host lacks the update. Install it and this route closes for good.'],
    'Stuxnet carried several unknown Windows flaws, two of them for gaining higher privileges.');
  add('T1134.001', 'Stealing the identity badge of another process and wearing it.',
    'Every Windows process carries an access token that says who it is. With the right privilege, one process can duplicate a token from another and act as that user, no password involved.',
    ['Sysmon 10: one process opening another that runs under a different account', 'Security 4624 type 9 or 4672 without a matching sign-in by a person', 'A service account doing things only SYSTEM should do'],
    ['Remove the impersonation privilege from service accounts that do not need it', 'Keep admins off machines where strangers run code', 'In game: kill the thief and log off the session it borrowed from.'],
    'Token theft is a standard function in the widely abused Cobalt Strike toolkit.');

  /* ------------------------------------------------ Stealth */
  add('T1055.001', 'Loading a malicious DLL into someone else\'s process, so that the bad code runs under a good name.',
    'Windows allows one process to write into another and start a thread there. Task Manager then shows explorer.exe with nothing wrong except its behaviour.',
    ['Sysmon 8: CreateRemoteThread from a program that has no business doing it', 'Sysmon 10: a process opened with write access just before', 'Sysmon 7: an unsigned DLL in a signed Microsoft process'],
    ['Endpoint protection that watches behaviour rather than files', 'Attack surface reduction rules', 'In game: analyze the process and read its loaded modules. Kill the host process and remove whatever loads the DLL.'],
    'Stuxnet injected its main DLL into trusted running processes.');
  add('T1055.012', 'Starting a legitimate program frozen, replacing its contents and letting it run. Right name, right path, wrong brain.',
    'The process list, the file on disk and the signature are all genuine. Only the memory differs from the file, which is a question few people ask.',
    ['Sysmon 25: process tampering, image is replaced', 'svchost.exe with a parent other than services.exe', 'A Windows program talking to the internet that never does'],
    ['Memory scanning by endpoint protection', 'Rules on parent and child relationships', 'In game: Task Manager, check the parent, then analyze. The parent is a strong clue, although it can be spoofed (T1134.004).'],
    'TrickBot hollowed out svchost.exe to hide its modules.');
  add('T1036.005', 'Naming malware after something you trust, or putting it in a folder you skip.',
    'People read names, not paths. svchost.exe in AppData is not svchost.exe, but at two in the afternoon with forty alerts open it looks fine.',
    ['Task Manager: a Windows process name running from outside System32', 'Analysis: no publisher signature on a "Microsoft" file', 'Two copies of a process that normally exists once, such as lsass.exe'],
    ['Detection rules that combine name, path and signer', 'Hash and signer allow-listing', 'In game: always read the path column. Then kill the process and quarantine the file.'],
    'The Carbanak gang named its malware svchost.exe.');
  add('T1036.004', 'Giving a malicious task or service a respectable name and description.',
    'Service lists are long and tedious, and the attacker counts on that. "Telemetry Update Helper" gets less attention than "xj3kq".',
    ['System 7045 or Security 4698 with a Microsoft-sounding name and a binary in ProgramData', 'The author says Microsoft Corporation, but the action points at a user folder', 'Created today, on a machine installed last spring'],
    ['Compare names against a known-good baseline', 'Require signed binaries for services', 'In game: judge the path, not the name. Analyze shows who signed the binary, or that nobody did.'],
    'WannaCry installed a service with the display name "Microsoft Security Center (2.0) Service".');
  add('T1218.011', 'Having rundll32.exe, a signed Microsoft program, run the attacker\'s DLL.',
    'rundll32 exists to load a DLL and call a function in it. Allow-lists let it through because Windows itself uses it all day.',
    ['Sysmon 1: rundll32.exe with a DLL from AppData, Temp or ProgramData', 'rundll32.exe with no arguments at all, or with a network connection (Sysmon 3)', 'An Office program or a script host as its parent'],
    ['Block outbound connections for rundll32 in the host firewall', 'Allow-list DLLs too, not only programs', 'In game: read the command line in Task Manager. Kill it and quarantine the DLL it names.'],
    'NotPetya was started as a DLL through rundll32.exe.');
  add('T1218.005', 'mshta.exe runs small HTML applications outside the browser and outside the browser\'s safety rules.',
    'It is an ageing, signed Windows program that executes script from a file or an address. Few companies need it. Attackers appreciate that it is still there.',
    ['Sysmon 1: mshta.exe with a web address or a file from Downloads', 'Sysmon 3: mshta.exe connecting outwards', 'Sysmon 1: mshta.exe as the parent of PowerShell'],
    ['Block mshta.exe outright. You will probably hear nothing about it', 'Attack surface reduction for script hosts', 'In game: kill it, kill its children, and block the domain it asked for.'],
    'FIN7 used mshta.exe in its campaigns against restaurants and retailers.');
  add('T1027.010', 'Scrambling a command line so that neither people nor simple rules can read it.',
    'Encoding, odd quoting, string pieces glued together at run time. The computer undoes all of it before executing, which is also where defenders can read it.',
    ['Sysmon 1: long encoded arguments or a forest of carets and quotes', 'PowerShell 4104: the same script after decoding', 'Command lines far longer than anything an administrator types'],
    ['Script block logging and the antimalware scan interface (AMSI), which see the decoded text', 'Alert on length and randomness', 'In game: open the matching 4104 event. The attacker did the decoding for you.'],
    'Emotet was notorious for heavily scrambled command lines that changed from week to week.');
  add('T1070.004', 'Deleting the tools after use, so that you find an empty folder and a feeling.',
    'Files are only needed until the program is in memory or the archive has left. Removing them costs nothing and breaks the simplest form of forensics.',
    ['Sysmon 23: file deletion, including the name and hash', 'Sysmon 11 followed by 23 for the same path within minutes', 'A process whose image file no longer exists'],
    ['Central logging: the event survives the file', 'Volume shadow copies', 'In game: hunt for the hash from the deletion event. It may still exist on another machine.'],
    'The SolarWinds intruders swapped legitimate files for their tools, ran them and put the originals back.');
  add('T1070.006', 'Changing a file\'s dates so that it looks as old as its neighbours.',
    'Investigators sort by date. A file that claims to be from last spring drops to the bottom of the list, below everything that changed today.',
    ['Sysmon 2: a process changed a file\'s creation time', 'Analysis: created after it was modified, which does not happen to honest files', 'An "old" file that no backup contains'],
    ['Collect Sysmon 2', 'Compare with the date in the file system journal, which is harder to edit', 'In game: sort by name instead of date, and let analysis check the timestamps.'],
    'Stuxnet gave its files the same timestamps as other files in the system folder.');
  add('T1564.001', 'Setting the hidden or system attribute so that Explorer does not show the file.',
    'It is a single checkbox, not encryption. It works because the default view hides such files and most people never change it.',
    ['Explorer with "Hidden items" switched on, or a directory listing that includes hidden files', 'Sysmon 1: attrib.exe with the hidden flag', 'Folders whose size does not match what you can see'],
    ['Show hidden files on every analyst\'s machine', 'Scan by content, not by visibility', 'In game: View > Hidden items in Explorer. Then quarantine what appears.'],
    'WannaCry set the hidden attribute on its own files.');
  add('T1574.001', 'Placing a malicious DLL where a legitimate program will look for one of its own.',
    'Programs search for libraries in a fixed order that often begins with their own folder. Put a file with the right name there and the signed program loads it itself.',
    ['Sysmon 7: an unsigned DLL loaded by a signed program', 'A well-known program running from an unusual folder, together with one DLL', 'Sysmon 11: a DLL written next to an application that was not being updated'],
    ['Installation folders that users cannot write to', 'Check signatures on loaded libraries', 'In game: analyze the process and look at its modules, then quarantine the DLL, not the innocent program.'],
    'PlugX is classically delivered as a genuine signed program with a malicious DLL next to it.', 'T1574.002 (DLL Side-Loading, merged)');

  /* ------------------------------------------------ Defense impairment */
  add('T1685', 'Switching off or crippling the security software before doing anything loud.',
    'With admin rights an attacker can try to stop real-time protection, add exclusions or unload a sensor. The silence that follows is itself a signal.',
    ['Defender 5001: real-time protection was disabled. 5007: configuration changed, such as a new exclusion', 'Defender 5013: Tamper Protection blocked an attempt', 'A host that stops reporting while it still answers on the network'],
    ['Tamper Protection on, managed from outside the machine', 'Alert when a sensor goes quiet', 'In game: Windows Security on the affected host: turn protection back on, remove the exclusion, then scan.'],
    'The RobbinHood ransomware of 2019 brought its own signed but vulnerable driver along to kill antivirus software.', 'T1562.001');
  add('T1685.005', 'Emptying the event logs. The digital equivalent of wiping the whiteboard and leaving the sponge.',
    'An administrator can clear a log at any time. It removes the history, and writes one last entry that says who did it.',
    ['Security 1102: the audit log was cleared, with the account name', 'System 104: another log was cleared', 'A log whose first entry is from ten minutes ago'],
    ['Forward events to another system in real time; then clearing the local copy achieves nothing', 'Alert on every 1102, without exception', 'In game: treat 1102 as an admission. That host is compromised and that account is stolen.'],
    'NotPetya cleared the Windows logs on every machine it encrypted.', 'T1070.001');
  add('T1685.001', 'Telling Windows to stop recording certain events, rather than deleting them afterwards.',
    'Stop the log service or change the audit policy and there is nothing to clean up later. It is quieter than clearing: there may be no last entry, only a gap.',
    ['A sudden gap in the Security log on a busy machine', 'Sysmon 1: auditpol.exe or wevtutil.exe with a disabling argument', 'System 7040: the start type of a service was changed'],
    ['Audit policy enforced centrally and re-applied', 'Alert on hosts that suddenly log less', 'In game: compare the last event time across hosts. The quiet one is not calm, it has been gagged.'],
    'The SolarWinds intruders switched off audit categories before they worked and restored them afterwards.', 'T1562.002');
  add('T1686.003', 'Adding a firewall rule or switching the host firewall off, to open a door for later.',
    'With admin rights, one new inbound rule is enough for remote access. A rule with a boring name can stay for years.',
    ['Firewall log 2097: a rule was added, and by which program', 'Firewall log 2003: a profile setting changed', 'Sysmon 1: netsh.exe adding a rule'],
    ['Firewall rules from central policy, with local rules ignored', 'A second firewall that the host cannot change', 'In game: Windows Security > Firewall on that host. Delete the rule and turn the firewall back on.'],
    'The SolarWinds intruders created firewall rules to limit certain outgoing traffic before scanning noisily.', 'T1562.004');
  add('T1112', 'Changing registry settings to weaken the system or to store things where nobody looks.',
    'Much of Windows\' behaviour hangs on single values. One change can make the system keep passwords in memory again, or show no warnings.',
    ['Sysmon 13: a security-relevant value changed, and by which program', 'WDigest\\UseLogonCredential set to 1: someone wants plain-text passwords in memory', 'Sysmon 1: reg.exe started by something that is not an administrator'],
    ['Settings enforced by Group Policy, which puts them back', 'Alerts for a short list of sensitive keys', 'In game: Registry Editor, delete or correct the value.'],
    'The "fileless" families Poweliks and Kovter kept their code in the registry instead of a file.');

  /* ------------------------------------------------ Credential access */
  add('T1003.001', 'Reading passwords and hashes out of the memory of LSASS, the process that handles sign-ins.',
    'Windows keeps credentials of everyone who is signed in, so that they need not type them again. An administrator process can open LSASS and read them. If an IT admin has a session there, so does the attacker, soon.',
    ['Sysmon 10: a process opened lsass.exe with memory-read rights (GrantedAccess such as 0x1010 or 0x1fffff)', 'Sysmon 11: a .dmp file in Temp', 'Sysmon 1: rundll32.exe with comsvcs.dll in its arguments'],
    ['Credential Guard and LSASS running as a protected process', 'Admins do not sign in to ordinary workstations', 'In game: kill the reader, then reset every account that had a session on that host. A honey credential here pays off nicely.'],
    'NotPetya carried a credential reader built on Mimikatz, and one admin session was often enough.');
  add('T1003.002', 'Copying the SAM database, which holds the password hashes of local accounts.',
    'The file is locked while Windows runs, but an administrator can export it from the registry or read it from a shadow copy. Cracking happens elsewhere, at leisure.',
    ['Sysmon 1: reg.exe saving the SAM and SYSTEM hives', 'Sysmon 11: hive files appearing in Temp or ProgramData', 'Security 4663: an object access on the hive'],
    ['A different local admin password on every machine (LAPS)', 'Disable the built-in administrator where possible', 'In game: quarantine the exported files before they leave and check which hosts share the local password.'],
    'The GALLIUM group dumped the SAM hive from telecom operators\' machines with a built-in Windows command.');
  add('T1003.003', 'Taking ntds.dit, the domain controller\'s database with the hashes of every account in the company.',
    'It is locked too, so the attacker creates a shadow copy or uses the server\'s own backup function and copies it from there. With it, every password in the domain has to be considered public.',
    ['Sysmon 1 on DC-01: ntdsutil.exe or vssadmin.exe outside a backup window', 'Sysmon 11: a copy of ntds.dit in an odd folder', 'Application log: unexpected shadow copy activity'],
    ['Very few people, and no other software, on domain controllers', 'Alert on every new shadow copy there', 'In game: isolate the machine the session came from, reset the admin account, then krbtgt.'],
    'A joint advisory in May 2023 described the group Volt Typhoon copying ntds.dit with built-in Windows tools.');
  add('T1003.006', 'Pretending to be a domain controller and asking the real one to replicate its passwords.',
    'Domain controllers copy secrets to each other by design. An account with replication rights can make the same request from any machine. Nothing is installed on the DC.',
    ['Security 4662 on DC-01: directory replication rights used by an account that is not a domain controller', 'Replication traffic from a workstation address', 'Security 4624 for that admin account just before'],
    ['Check who holds the replication rights; the list should be very short', 'Allow replication only between domain controllers on the network', 'In game: reset the abused account and krbtgt, and isolate the source. If krbtgt leaks, the domain is theirs.'],
    'Both the SolarWinds intruders and the Lapsus$ group used DCSync.');
  add('T1110.003', 'Trying one common password against many accounts, instead of many passwords against one.',
    'Lockout rules count failures per account. One attempt per person per hour stays below every limit, and in a large company somebody always chose Autumn2026!.',
    ['Security 4625 on many accounts from one source within a short time', 'Security 4776 or 4771 on the domain controller with the same pattern', 'One 4624 at the end of the series. That is the bad part'],
    ['Block common and leaked passwords', 'MFA, which turns a correct guess into nothing', 'In game: block the source address, and reset the one account that succeeded, not all of them.'],
    'In late 2023 Midnight Blizzard sprayed its way into an old Microsoft test account that had no MFA.');
  add('T1621', 'Sending login prompts to somebody\'s phone until they press Approve to make it stop.',
    'The attacker already has the password. The second factor then depends on a tired human at three in the morning, sometimes helped along by a message from "IT support".',
    ['XDR: a long series of push requests for one user', 'Security 4624 from an unknown address right after the series ends', 'A user who writes: "My phone keeps asking me something"'],
    ['Number matching or passkeys instead of a simple Approve button', 'A limit on prompts per hour', 'In game: the password is already gone. Reset it, block the source, then ask about the phone.'],
    'Uber, September 2022: a contractor accepted a prompt after a barrage and a message from a pretend IT colleague.');
  add('T1555.003', 'Reading the passwords that people saved in their browser.',
    'The browser can decrypt them for its user, so any program running as that user can, too. No admin rights, no noise, and the whole list in one go.',
    ['Security 4663 or Sysmon 10/11: a program that is not the browser touching "Login Data"', 'A copy of the browser database in Temp', 'Sign-ins to third-party services from new places afterwards'],
    ['A real password manager with its own lock', 'Policy that turns off saving passwords in the browser', 'In game: kill the reader, then reset the user\'s credentials. They probably used the same one twice.'],
    'RedLine Stealer was sold as a service for exactly this purpose.');
  add('T1552.001', 'Searching files for passwords somebody wrote down. The search is short.',
    'Scripts, configuration files, notes named passwords.txt. A simple text search over a file share finds more than any exploit.',
    ['Security 5145 or 4663: one account opening many documents in minutes', 'Sysmon 1: findstr.exe looking for "password"', 'A canary file being opened: a true positive by definition'],
    ['Secrets belong in a vault, not in a script', 'Search your own shares first; it is instructive', 'In game: delete such files where you find them, and plant a canary file in their place.'],
    'In the 2022 Uber breach the attacker reported finding admin credentials in a script on a network share.');
  add('T1558.003', 'Requesting Kerberos tickets for service accounts and cracking them offline.',
    'Any user may ask for a ticket to any service. It is encrypted with the service account\'s password, so a weak, never-changed password can be guessed at home, with no failed sign-in anywhere.',
    ['Security 4769 on DC-01 with ticket encryption type 0x17 (RC4) for service accounts', 'One user requesting tickets for many services in seconds', 'Later: a service account signing in from a workstation'],
    ['Long random passwords or managed service accounts (gMSA)', 'Disable RC4 for Kerberos', 'In game: reset svc-backup and svc-sql before they are cracked. You have a few minutes, not days.'],
    'The Wizard Spider group used Kerberoasting on the way to Ryuk ransomware.');

  /* ------------------------------------------------ Discovery */
  add('T1082', 'Finding out which machine this is: version, patches, hardware.',
    'The first thing any implant does is look around. The answers decide which exploit fits and whether this is worth continuing.',
    ['Sysmon 1: systeminfo.exe or hostname.exe with an odd parent', 'Several such commands within seconds', 'PowerShell 4104 reading computer details'],
    ['Hard to prevent, and therefore good to detect', 'Alert on bursts rather than on single commands', 'In game: discovery is an early warning. Follow the parent process while the attacker is still reading.']);
  add('T1033', 'Finding out who is signed in here, and how important they are.',
    'whoami is the traditional first word of an intruder. The user name shows whether there are admin rights to be had, and who else is logged on.',
    ['Sysmon 1: whoami.exe started by anything other than a person at a console', 'Security 4688 with quser.exe or query.exe', 'Such a command from SYSTEM, which should know who it is'],
    ['Alert on whoami.exe outside of IT', 'Do not leave admin sessions open on ordinary machines', 'In game: trace the parent process. Accountants do not wonder who they are, at least not on the command line.']);
  add('T1018', 'Listing the other computers on the network.',
    'Before moving, the attacker needs a map. The domain hands one to any user who asks politely.',
    ['Sysmon 1: net.exe, nltest.exe or ping.exe in a row', 'Many short connections from one workstation (Sysmon 3)', 'A decoy server receiving its first visitor'],
    ['Network segments that do not see each other', 'Decoys: nobody has a reason to look for them', 'In game: deploy a honeypot early. It is on the map the attacker is drawing.']);
  add('T1046', 'Checking which ports answer on which machine.',
    'Open ports show which services exist, and so which way in fits: 445 for files, 3389 for remote desktop, 5985 for remote management.',
    ['Sysmon 3: one process connecting to many hosts or ports within seconds', 'Connection attempts to machines that do not exist', 'Any contact with a honeypot'],
    ['Host firewalls between workstations', 'Network intrusion detection', 'In game: isolate the scanning host. A scan is a short pause before a decision.'],
    'WannaCry spent its short life scanning for machines that answered on port 445.');
  add('T1087.002', 'Listing domain accounts and groups to find out whose password is worth stealing.',
    'Active Directory is readable by all employees. Which accounts are Domain Admins, which are service accounts, who signed in where: it is all in the directory.',
    ['Sysmon 1: net.exe with the /domain switch from a non-IT machine', 'Security 4662: unusually many directory queries from one user', 'PowerShell 4104 with directory search functions'],
    ['Few admins, no forgotten service accounts', 'Decoy accounts that nobody should ask about', 'In game: note which admins have sessions where. The attacker is doing the same.'],
    'BloodHound, a tool that maps these relationships, appears in many ransomware investigations.');
  add('T1135', 'Looking for shared folders, because that is where the interesting files are.',
    'Every file server lists its shares on request. The attacker compares the list with what the stolen account may open.',
    ['Security 5140: one account opening several shares in a row', 'Sysmon 1: net.exe view against several servers', 'Access to shares outside the person\'s department'],
    ['Permissions by department, not "Everyone"', 'Access-based enumeration hides what you cannot open', 'In game: check 5140 on FS-01 and compare the account with the department.'],
    'Conti ransomware listed the network shares of a victim itself before encrypting them.');
  add('T1518.001', 'Checking which security software is running here before doing anything that might wake it.',
    'A list of running processes and services is enough. Depending on the answer the attacker changes tools, goes quiet or leaves.',
    ['Sysmon 1: tasklist.exe or a WMI query for antivirus products', 'PowerShell 4104 asking for the Defender status', 'Shortly afterwards: Defender 5001 or 5007'],
    ['Tamper Protection', 'Alert on queries about your own sensor', 'In game: expect an attempt to disable Defender next. Check that Tamper Protection is on.'],
    'The SolarWinds backdoor stayed asleep when it found certain security tools running.');

  /* ------------------------------------------------ Lateral movement */
  add('T1021.001', 'Remote Desktop: a full Windows session on another machine, with somebody else\'s password.',
    'It is a legitimate tool and used daily by IT, so the traffic is normal. Only the combination of user, source and target gives it away.',
    ['Security 4624 type 10 with the source address', 'TerminalServices 21: session logon succeeded', 'A workstation in Finance as the source of a server session'],
    ['RDP only through a jump host, with MFA', 'Network Level Authentication', 'In game: log off the session, reset the account, and look at the source machine.'],
    'The crew behind the SamSam ransomware moved through hospitals and cities by RDP.');
  add('T1021.002', 'Using the built-in administrative shares C$ and ADMIN$ to put files on other machines and start them.',
    'Every Windows computer has these shares for administrators. One stolen admin account opens them all, and file sharing is rarely blocked inside the network.',
    ['Security 5140 and 5145: ADMIN$ or C$ opened from a workstation', 'Security 4624 type 3 with an admin account, then System 7045 a moment later', 'Sysmon 11 on the target: a new program in C:\\Windows'],
    ['Block port 445 between workstations', 'Different local admin passwords everywhere', 'In game: isolate the source host. Then reset the admin account it used.'],
    'The Shamoon wiper copied itself to other machines through administrative shares.');
  add('T1021.006', 'Windows Remote Management: PowerShell on somebody else\'s server.',
    'WinRM is switched on by default on servers and accepts commands over port 5985. The remote side runs them in a process called wsmprovhost.exe.',
    ['Sysmon 1: wsmprovhost.exe as the parent of a shell', 'Security 4624 type 3 at the target', 'Sysmon 3: a connection to port 5985 from a machine that is not IT\'s'],
    ['Limit WinRM to management stations with the firewall', 'MFA for administrators', 'In game: add an inbound block for 5985 on the target, or isolate the source.'],
    'The SolarWinds intruders used PowerShell remoting to run commands on other systems.');
  add('T1550.002', 'Signing in with the password\'s hash instead of the password. Windows does not mind.',
    'In the older NTLM protocol, the hash is what proves your identity. Whoever has copied it does not need to crack anything.',
    ['Security 4624 type 3 with NTLM as the authentication package and key length 0, for an account that normally uses Kerberos', 'Security 4776 on the domain controller', 'The same admin on several hosts within seconds'],
    ['Restrict or disable NTLM', 'Put administrators into the Protected Users group', 'In game: a password reset changes the hash and makes the stolen one useless.'],
    'The GALLIUM group moved through telecom networks with stolen hashes.');
  add('T1210', 'Breaking into another machine inside the network through a flaw in one of its services. No password needed at all.',
    'A crafted request to file sharing or another network service makes the target run the attacker\'s code with the service\'s rights. Internal machines are often patched later than the ones facing the internet, because "nobody can reach them".',
    ['A SYSTEM process on the target that appears without any matching sign-in (no Security 4624)', 'System 7034: a network service crashed and restarted', 'Sysmon 3 on the source: connections to port 445 on several hosts'],
    ['Patch internal servers as seriously as external ones', 'Block port 445 between machines that do not need it', 'In game: XDR > Hosts, open the target, install the missing update, then isolate the source.'],
    'WannaCry, May 2017: the EternalBlue flaw in Windows file sharing had been patched two months earlier.');
  add('T1570', 'Copying tools from one machine inside the network to the next.',
    'Fetching everything from the internet again would be noticed at the border. Internal copies over file shares are not.',
    ['Security 5145: a program written to an administrative share', 'The same hash on several machines', 'Sysmon 11 with a network process as the author'],
    ['Restrict SMB between workstations', 'Hunt for hashes instead of names', 'In game: XDR > Hunt with the file\'s hash. It finds all copies in one job.'],
    'Olympic Destroyer copied itself from machine to machine during the opening of the 2018 Winter Games.');

  /* ------------------------------------------------ Command and control */
  add('T1071.001', 'The implant phones home over ordinary web traffic, because web traffic is always allowed.',
    'It asks a server for instructions at regular intervals, waits, and asks again. Each request looks harmless. The regularity does not: people are not that punctual.',
    ['Sysmon 3 and 22: the same process, the same destination, over and over', 'XDR > Network: a steady interval with small jitter', 'A domain registered last week that no colleague has visited'],
    ['Egress filtering with a proxy, blocking new domains', 'Beacon detection by interval', 'In game: block the domain and the address, then remove the process. Blocking alone makes it look for another way.'],
    'The SolarWinds backdoor disguised its web traffic as the product\'s own improvement programme.');
  add('T1071.004', 'Hiding commands and stolen data inside DNS lookups.',
    'DNS is nearly always allowed, even where the web is blocked. The data goes into long subdomain names and the answers into text records, a few bytes at a time.',
    ['Sysmon 22: many lookups with long, random-looking names under a single domain', 'A program making DNS queries it has no reason to make', 'A volume of TXT requests far beyond normal'],
    ['Only your own resolver may talk to the outside', 'Inspect length and randomness of queries', 'In game: enable DNS tunnel inspection in the XDR console, or sinkhole the parent domain.'],
    'The first contact of the SolarWinds backdoor was a DNS lookup that contained the victim\'s name in coded form.');
  add('T1008', 'A second and third way to call home, in case you block the first.',
    'Implants carry a list of alternatives: other domains, other ports, another protocol. The block you just placed is the signal to switch.',
    ['The same process with a new destination shortly after your block', 'A new domain with the same rhythm as the old one', 'DNS traffic where there was web traffic a minute ago'],
    ['Default deny for outgoing traffic, so the alternatives are blocked as well', 'Remove the implant instead of chasing its addresses', 'In game: a block buys time. Use it to kill the process and its persistence.'],
    'The takedown of Emotet in January 2021 needed several hundred servers to be seized, since any one of them could replace the others.');
  add('T1105', 'Downloading more tools once the first foothold works.',
    'The first program is small and unremarkable and mainly there to fetch the real one. It also allows the attacker to choose only what this network needs.',
    ['Sysmon 11: a program written by a shell or an Office process', 'Sysmon 1: certutil.exe or bitsadmin.exe with a web address', 'A Mark of the Web on a file in ProgramData'],
    ['Block direct downloads of programs at the proxy', 'Application allow-listing', 'In game: quarantine the new file and hunt for its hash on other hosts.'],
    'Emotet was rented out as a delivery service: it brought TrickBot, and TrickBot brought Ryuk.');
  add('T1219', 'Installing ordinary remote support software and using it as a back door.',
    'These tools are signed, well known and built to pass firewalls. Antivirus has no complaint, since thousands of IT departments use the same thing.',
    ['A new service or program from a remote support vendor that your IT does not use', 'System 7045 with that product name', 'Sysmon 22: lookups for the vendor\'s relay servers'],
    ['One approved product, all others blocked', 'Ask IT before you assume it was IT', 'In game: signed and still unwelcome. Analyze it, delete the service, block its relay domain.'],
    'A US advisory from January 2023 warned of criminals using legitimate remote management software against federal agencies.');
  add('T1571', 'Speaking a common protocol on an uncommon port, or the reverse.',
    'Some filters only inspect the usual ports. HTTPS on 8443 or 4444 slips past a check that only expects it on 443.',
    ['Sysmon 3: an outgoing connection to a high, unusual port', 'netstat: a program you know, on a port you do not', 'The port repeats across several hosts'],
    ['Outgoing traffic only on ports with a documented purpose', 'Firewalls that recognise protocols, not just numbers', 'In game: add an outbound block for that port in the host firewall. No accountant will miss 4444.'],
    'TrickBot often talked to its servers on ports 447 and 449.');

  /* ------------------------------------------------ Collection */
  add('T1005', 'Gathering files from the machine that has been compromised.',
    'Desktop, Documents and Downloads first. People keep more there than any policy allows.',
    ['Security 4663: one process reading many documents quickly', 'A steady rise in disk activity in Task Manager', 'Copies of documents in Temp or ProgramData'],
    ['Store less locally', 'Data loss prevention on endpoints', 'In game: reading leaves few traces, so watch for what follows: staging and archives.']);
  add('T1039', 'Gathering files from network shares, where the whole company keeps its valuables.',
    'With one stolen account the attacker reads everything that account may read. For the file server this is an ordinary user having a busy day.',
    ['Security 5145 on FS-01: hundreds of files from one account in a short time', 'Access at a time when that person is on holiday', 'A canary file being opened'],
    ['Rights by need, and a cleanup now and then', 'Alert on unusual read volume', 'In game: plant a canary file on FS-01. Reset the account that touches it.']);
  add('T1074.001', 'Collecting the loot in one folder before it goes out.',
    'One archive leaves faster than a thousand files. So for a few minutes everything sits in a single place, and that is a gift to you.',
    ['Sysmon 11: many files created in one folder under ProgramData or Temp', 'A folder that grows while nobody is using the machine', 'Hidden folders with recent dates'],
    ['Watch free space and unusual growth', 'Alert on bulk copies', 'In game: quarantine the staging files. No parcel, no theft.'],
    'In the 2013 Target breach, card data was first collected on a server inside the company.');
  add('T1560.001', 'Packing the stolen files with an ordinary archiver, usually with a password.',
    'Compression makes the transfer shorter and encryption makes it unreadable for content filters. 7-Zip is not suspicious; 7-Zip in ProgramData at noon is.',
    ['Sysmon 1: 7z.exe or rar.exe with a password argument', 'Sysmon 11: large .7z or .zip files outside user folders', 'High processor use by an archiver nobody started'],
    ['Allow archivers only from their proper folder', 'Block password-protected archives at the border', 'In game: kill the archiver and quarantine the archive. Then look at who is waiting for it.'],
    'Mandiant\'s 2013 report on APT1 describes data being packed into password-protected RAR archives before it left.');
  add('T1114.001', 'Copying mail straight from the user\'s own Outlook data files.',
    'Everything that is in the mailbox is also on the disk. It contains contracts, passwords and enough style to write the next convincing phishing mail.',
    ['Security 4663: a program other than Outlook reading .ost or .pst files', 'Copies of these files in unusual places', 'Sysmon 10: a foreign process opening OUTLOOK.EXE'],
    ['Limit how much mail is kept locally', 'Forbid .pst files', 'In game: kill the reader, reset the user, and expect phishing in that person\'s voice.'],
    'Emotet stole mail this way in order to reply inside real conversations.');

  /* ------------------------------------------------ Exfiltration */
  add('T1041', 'Sending the stolen data out through the connection the implant already has.',
    'No new destination, no new protocol. The only change is the volume: a connection that sent a few hundred bytes at a time suddenly sends megabytes.',
    ['XDR > Network: bytes out rising on a known beacon', 'Task Manager: network activity from a program that is normally idle', 'Sysmon 3: the usual destination, for an unusually long time'],
    ['Limits and alerts on outgoing volume', 'Cutting the C2 channel early, which cuts this too', 'In game: block the destination now, or isolate the host. Investigate afterwards.']);
  add('T1048.003', 'Sending data out by a plain, unencrypted side route such as FTP, plain web or DNS.',
    'A separate channel keeps the main one unobtrusive. Being unencrypted, it can be read by anyone looking, which presumes that someone is looking.',
    ['Sysmon 3: outgoing port 21 or 80 from a server that never does that', 'Sysmon 22: thousands of lookups under one domain', 'Proxy logs with a large upload'],
    ['Servers get no direct route to the internet', 'Outgoing FTP and foreign DNS blocked', 'In game: block the address, and for DNS switch on tunnel inspection.'],
    'The card data in the 2013 Target breach left the company by FTP.');
  add('T1567.002', 'Uploading the loot to a normal cloud storage service.',
    'The destination is a well-known provider that half the company uses. Encrypted, trusted, fast, and even with a progress bar.',
    ['A large upload to a cloud service from a server', 'Sysmon 1: a synchronisation tool such as rclone.exe, often renamed', 'Its configuration file next to it'],
    ['Allow one company tenant, not the whole provider', 'No cloud tools on servers', 'In game: kill the upload tool and block the storage domain. Checking the process beats checking the reputation here.'],
    'US authorities listed Rclone uploads to cloud storage among the habits of the Conti ransomware group.');

  /* ------------------------------------------------ Impact */
  add('T1490', 'Deleting shadow copies and backups, so that the ransom is the only way back.',
    'It is the last step before encryption and takes seconds. If you see it, you are not early, but you are not too late either.',
    ['Sysmon 1: vssadmin.exe, wbadmin.exe or bcdedit.exe with deleting arguments', 'Application log: shadow copy service active for no reason', 'The backup agent on BK-01 stopped, or its catalogue missing'],
    ['A backup that cannot be deleted from the network', 'Test the restore before you need it', 'In game: isolate the host at once. Encryption normally follows within a minute.'],
    'WannaCry and Ryuk both deleted shadow copies before asking for money.');
  add('T1489', 'Stopping services such as databases, mail and backup, to release their files or simply to do harm.',
    'A database file in use cannot be encrypted. So the attacker first stops everything that holds files open, often from a long list.',
    ['System 7036: many services stopping within seconds', 'Sysmon 1: net.exe or sc.exe with stop, dozens of times', 'Complaints from the warehouse before any alert'],
    ['Alert on stopped services on servers', 'Protect the services of security and backup products', 'In game: a row of stopped services is the drum roll. Isolate, then start them again.'],
    'Ryuk ran a script that stopped more than a hundred services before encrypting.');
  add('T1486', 'Encrypting the files and selling the key. The part everybody has heard of.',
    'Every file is read, encrypted and written back under a new name. Before that comes days of the quiet work described in all the other lessons.',
    ['Sysmon 11 in bulk: hundreds of files with a new extension', 'A ransom note in every folder', 'Disk activity at full load from a single process'],
    ['Offline backups, tested', 'Network segments that limit the spread', 'In game: isolate the host immediately, stop the process, then restore from BK-01, provided you kept it alive.'],
    'Norsk Hydro was hit in March 2019, refused to pay, ran plants by hand and told the public about it openly.');
  add('T1491.001', 'Changing wallpapers or sign-in messages so that everyone in the building knows.',
    'It has no technical purpose. It is there to frighten, to put pressure on the management and to make sure that the note is read.',
    ['Sysmon 13: the Wallpaper value changed for all users', 'A new image file in a public folder', 'The phone, ringing'],
    ['Wallpaper set by policy', 'A communication plan for the day it happens', 'In game: it marks the end of the attack, not the beginning. Contain first, redecorate later.'],
    'Sony Pictures, November 2014: staff arrived to find a red skeleton and a threat on their screens.');
  add('T1496.001', 'Using your computers to mine cryptocurrency on your electricity bill.',
    'The miner wants processor time and nothing else. It throttles itself while someone is working and prefers servers, where nobody hears the fan.',
    ['Task Manager: one process with constantly high CPU use', 'Sysmon 3: a permanent connection to a mining pool, often on an unusual port', 'Performance complaints without a cause'],
    ['Alerts on lasting high load', 'Outgoing filters for servers', 'In game: find what restarts the miner before you kill it. It is the least harmful guest, but someone let it in.'],
    'In 2018 researchers found a miner in a Tesla cloud environment whose console had no password.');
  add('T1485', 'Destroying data without any wish to be paid.',
    'Files are overwritten or disks made unbootable. It looks like ransomware for a moment, but there is no key and nobody to negotiate with.',
    ['Bulk deletion or overwriting (Sysmon 11 and 23)', 'Servers that restart and do not come back', 'Backup files disappearing first'],
    ['Backups that are out of reach', 'Few accounts that can reach every machine', 'In game: isolate the servers that still live, in order of value. DC-01 and BK-01 first.'],
    'Shamoon wiped around 30,000 workstations at Saudi Aramco in August 2012.');
  add('T1531', 'Locking the defenders out by changing passwords or disabling accounts.',
    'It wins time while something else is running. If the admin cannot sign in, the admin cannot stop anything.',
    ['Security 4724 and 4725: a series of resets and disabled accounts, none by the helpdesk', 'Security 4740: lockouts', 'Colleagues who cannot sign in, all at the same time'],
    ['Emergency accounts, kept offline', 'Alert when many accounts change at once', 'In game: re-enable the accounts, then reset the one that did it.'],
    'LockerGoga changed local passwords and logged users off before the victims could react.');
})(typeof globalThis !== 'undefined' ? globalThis : window);
