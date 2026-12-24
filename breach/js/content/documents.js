/* Believable documents for user profiles and shares. Runs from Seed.build through B.Content.seedHost(host, rng); fewer than 200 files per host. */
(function (G) {
  'use strict';
  const B = G.BREACH = G.BREACH || {}; const C = B.Content = B.Content || {};
  const N = '\r\n', T = (...l) => l.join(N) + N;

  /** Text shown for Office files, which have no real binary content: the app displays it as a preview. */
  const PROFILE = {
    'analyst': [
      ['Desktop\\READ ME FIRST.txt', T('WELCOME TO THE SOC', '==================', '', 'You are the SOC. There used to be two of us, then I got a job with weekends.', '', '1. Bastion XDR is where alerts arrive. Start there.', '2. Every admin tool can connect to another computer. You never have to stand up.', '3. Analyze before you kill. svchost.exe has done nothing wrong. Usually.', '4. Killing a process is not the same as removing it. Look for what starts it.', '5. If Tomas calls: yes, it was his script. No, do not isolate him. Not at first.', '', 'Good luck', 'Your predecessor', '', 'P.S. The third drawer has biscuits.')],
      ['Documents\\Playbook - phishing.txt', T('PHISHING PLAYBOOK v4', '', '[ ] Read the headers: SPF, DKIM, DMARC, real domain', '[ ] Purge the mail from ALL mailboxes', '[ ] Who opened it? Check the process tree on that machine', '[ ] Kill the child process, quarantine the file', '[ ] Persistence: Run keys, tasks, services, WMI', '[ ] Block domain and address at the edge', '[ ] Reset the user if a login page was involved', '[ ] Tell the person who reported it that they did well. This is a control, too.')],
      ['Documents\\Playbook - ransomware.txt', T('RANSOMWARE PLAYBOOK v2', '', 'Before encryption you normally see: shadow copies deleted, backup services stopped,', 'security tools switched off. That is your last call.', '', '1. Isolate FIRST. Think afterwards.', '2. Protect BK-01. Without backups the rest of this page is short.', '3. Find the account being used and reset it.', '4. Restore only when the attacker is out. Otherwise you restore twice.', '', 'Phone number of the insurance: on paper, in the safe, for obvious reasons.')],
      ['Documents\\event-ids.txt', T('THE ONES I ACTUALLY USE', '', '4624  logon        type 2 console, 3 network, 10 RDP', '4625  failed logon', '4672  admin logon', '4688  process created (Sysmon 1 is nicer)', '4698  scheduled task created', '4720  user created     4732  added to group', '7045  service installed (System log)', '1102  audit log cleared. There is no innocent 1102', '4104  PowerShell script block', '', 'Sysmon: 1 process, 3 network, 8 remote thread, 10 process access,', '11 file, 13 registry, 19-21 WMI, 22 DNS')]
    ],
    'd.okafor': [
      ['Desktop\\TODO.txt', T('- close Q3 (done)', '- rate cards 2027 (Gwen asks daily)', '- find whoever merged the cells in "Fuel_Hedging_Positions"', '- goose: cost centre 4711?', '- holiday 27.10. to 2.11.')],
      ['Documents\\Payment run October.csv', T('date;supplier;invoice;amount_eur;status', '2026-10-05;Freightline Software GmbH;88197;4310.00;paid', '2026-10-07;Nordpalett;Q3-DEP;2184.00;disputed', '2026-10-09;Rheinblick Canteen;1009;1877.40;paid', '2026-10-12;Feed & Seed;0312;14.20;approved (goose)', '2026-10-16;Coldstore Systems Ltd;20261;990.00;open')],
      ['Documents\\Rules for spreadsheets.txt', T('1. No merged cells.', '2. No merged cells.', '3. A colour is not a data type.', '4. One sheet, one table.', '5. "final_v2_NEW_final" is a cry for help.', '6. See rule 1.')],
      ['Documents\\Supplier call-back list.txt', T('Bank details changed? CALL. Use the number from the OLD invoice.', '', 'Freightline   +49 30 5550 114', 'Nordpalett    +47 22 555 018', 'Coldstore     +44 20 7946 0133')],
      ['Downloads\\Invoice_88197.pdf', null, 118234], ['Downloads\\Deposit_Statement_Q3.xlsx', null, 44210], ['Documents\\Q3 reconciliation.xlsx', null, 318204], ['Pictures\\no_merged_cells_poster.png', null, 921300]
    ],
    'l.marchetti': [
      ['Desktop\\Cake rota.csv', T('week;monday;wednesday;friday', '41;Lucia (lemon);Noor (trial shift);Dayo (carrot, no icing: "decorative")', '42;-;Ren (NOT biscuits by the pallet);Tomas (must be edible)', '43;Gwen (ordered in);Lucia (plum);open')],
      ['Documents\\Interview notes - dispatcher.txt', T('Candidate 1: very good. Afraid of birds.', 'Candidate 2: asked whether we have a table football. We do not. Left.', 'Candidate 3 (N. Haddad): calm, quick, fixed our projector unasked. HIRE.')],
      ['Documents\\Wellbeing plan 2027 DRAFT.txt', T('- Yoga in warehouse B (Ren: "between the racks?")', '- Quiet room without printer', '- Talk to Tomas about talking to people', '- Goose viewing hours, supervised')],
      ['Documents\\Fire drill evaluation.txt', T('Time to clear the building: 6 min 40 s', 'Forklifts used in evacuation: 1', 'Persons who went back for their coffee: 4', 'Persons who went back for the cake: 9')],
      ['Documents\\Absence_October.csv', T('name;from;to;type', 'Okafor D.;2026-10-27;2026-11-02;holiday', 'Nakamura R.;2026-10-12;2026-10-12;goose')],
      ['Downloads\\menu_week42.pdf', null, 66120], ['Pictures\\summer party 2026\\IMG_0417.jpg', null, 3812044], ['Pictures\\summer party 2026\\IMG_0421 (Brenda decorated).jpg', null, 4120331], ['Documents\\Onboarding checklist.docx', null, 51200]
    ],
    't.brandt': [
      ['Desktop\\passwords.txt', T('DELETE THIS FILE (T., March)', 'DELETE THIS FILE (T., June)', '', 'switch-floor2    admin / see label on the switch', 'kevin (printer)  admin / admin', 'svc-backup       Coldst0re-2019  <- rotate!!', 'camera dock 4    goose / goose', '', 'domain admin: NOT in here. I am not completely mad.')],
      ['Documents\\Kevin - incident log.txt', T('03.02.  offline. No cause.', '19.03.  prints 214 empty pages at 03:12. No job in the queue.', '02.05.  offline during the auditor\'s visit. Coincidence?', '11.08.  works perfectly while I am watching.', '14.10.  offline. Green button pressed by persons unknown.')],
      ['Documents\\Admin notes.txt', T('- WEB-01: patch window is Sunday. It has been Sunday for some weeks now.', '- DC-01: do not touch in the daytime', '- BK-01: verify at 06:00, check the catalogue by hand on Mondays', '- sign out of admin sessions!!! (I mean me)')],
      ['Documents\\scripts\\disk-report.ps1', T('# Free space on all servers. Harmless, no matter what the XDR says.', '$servers = "FS-01","BK-01","WEB-01","DC-01"', 'foreach ($s in $servers) { Get-CimInstance Win32_LogicalDisk -ComputerName $s | Select-Object PSComputerName, DeviceID, FreeSpace }')],
      ['Documents\\scripts\\wake-kevin.ps1', T('# Restarts the spooler. Does not help. Feels good.', 'Restart-Service Spooler')],
      ['Downloads\\coldstore-agent-9.1-notes.pdf', null, 210044], ['Documents\\network\\rack-plan.vsdx', null, 402112]
    ],
    'Administrator': [['Desktop\\Server notes.txt', T('This server is managed by IT. Change requests by ticket.', 'If you are reading this and you are not Tomas, please log off.', 'If you are Tomas: please log off.')]]
  };

  const SHARE = {
    Finance: [['Read me - naming of files.txt', T('YYYY-MM_subject_version.xlsx', '', 'Not: "copy of copy (3)". The one who does this knows who they are.')], ['Payment_Calendar_2026.csv', T('month;run_1;run_2', 'october;05;16', 'november;04;18', 'december;03;14')], ['Archive\\2025_Annual_Accounts.pdf', null, 5204112], ['Archive\\2025_Audit_Letter.pdf', null, 812004], ['Goose_Feed_Budget.xlsx', null, 14820], ['Customs_Guarantee_2026.pdf', null, 230110]],
    HR: [['Rota_Reception_W42.csv', T('day;early;late', 'mon;Petra;Samir', 'tue;Petra;Samir', 'wed;Samir;Petra', 'thu;Petra;-', 'fri;Samir;Petra')], ['Policies\\Remote_Work.docx', null, 74112], ['Policies\\Animals_on_Premises_DRAFT.docx', null, 41200], ['Applications\\2026-09\\Haddad_Noor.pdf', null, 288100], ['Works_Council_Minutes_September.docx', null, 60133]],
    Operations: [['Forklift_Log_Brenda.csv', T('date;hours;note', '2026-10-05;6.5;fine', '2026-10-07;7.0;squeaks', '2026-10-09;0;inspection. We miss her', '2026-10-13;8.0;new pump, lifts like in her youth')], ['Dock_Schedule_W42.csv', T('dock;mon;tue;wed;thu;fri', '1;x;x;x;x;x', '2;x;-;x;x;x', '3;x;x;x;x;-', '4;GOOSE;GOOSE;GOOSE;GOOSE;GOOSE', '5;x;x;x;x;x')], ['Minutes_Morning_Meeting_14-10.txt', T('Present: Ren, Samir, early shift', '1. 214 consignments today, two of them with dangerous goods', '2. Dock 4 remains closed', '3. Someone fed Geraldine schnitzel. Please do not', '4. Scanner 7 speaks Chinese and is now called Marco')], ['Packing_Lists\\HP-40702.pdf', null, 91338], ['Packing_Lists\\HP-40771.pdf', null, 88410], ['Pallet_Balance_Q3.xlsx', null, 60221]],
    IT: [['Password_Vault_Migration.txt', T('Status: 61 of 64 entries are in the vault.', 'Missing: the ones in people\'s heads, the ones on people\'s monitors,', 'and the one on Tomas\' desktop, which he will delete "today".')], ['Change_Calendar.csv', T('date;system;change;owner', '2026-10-15;TMS;API keys;t.brandt', '2026-10-18;WEB-01;updates (postponed x4);t.brandt', '2026-10-25;DC-01;health check;t.brandt')], ['Licences_2026.xlsx', null, 33120], ['old\\printserver_2019.zip', null, 18220114]],
    Executive: [['Agenda_Board_Meeting.txt', T('1. Figures', '2. HARBOUR (confidential, no documents in the hallway printer again)', '3. "are we secure" (G. Pryce)', '4. Goose')], ['Strategy_2027_OnePage.pdf', null, 190221]]
  };

  const RL = { 'HALDEN\\d.okafor': 'Finance', 'HALDEN\\l.marchetti': 'HR', 'HALDEN\\r.nakamura': 'Operations', 'HALDEN\\t.brandt': 'IT', 'HALDEN\\g.pryce': 'Executive' };
  const OWNER = {}; for (const k in RL) OWNER[RL[k]] = k;

  C.seedHost = function (h, r) {
    const w = h.world, put = (p, content, size, owner) => { const o = { t: w.ago(r.int(90, 60 * 24 * 60)), owner }; if (content != null) o.content = content; else o.size = Math.round(size * r.float(0.96, 1.04)); if (!h.fs.exists(p)) h.fs.write(p, o); };
    const who = h.user || (h.role !== 'workstation' ? 'Administrator' : null);
    for (const [p, c, s] of PROFILE[who] || []) put(`C:\\Users\\${who}\\${p}`, c, s, h.user ? 'HALDEN\\' + who : 'BUILTIN\\Administrators');
    if (h.role === 'server') for (const d in SHARE) for (const [p, c, s] of SHARE[d]) put(`C:\\Shares\\${d}\\${p}`, c, s, OWNER[d]);
    if (h.role === 'web') { put('C:\\inetpub\\wwwroot\\tracking\\robots.txt', T('User-agent: *', 'Disallow: /uploads/', '# please, really')); put('C:\\Users\\Administrator\\Documents\\deployment.txt', T('1. Copy build to wwwroot', '2. Recycle TrackingPool', '3. Open the page. If it is white: see step 1', '', 'Updates for this server: Sunday. Some Sunday.')); }
    if (h.role === 'backup') put('C:\\Users\\Administrator\\Documents\\restore-test.txt', T('Last restore test: 2026-08-30, FS-01, 1 h 52 min, OK', 'Next one due: 2026-10-31', '', 'A backup without a restore test is a rumour.'));
    if (h.role === 'dc') put('C:\\Users\\Administrator\\Documents\\domain-admins.txt', T('Domain Admins, as of 01.10.:', '  adm.brandt', '', 'That is all. Please keep it that way.'));
    if (h.role === 'honeypot') { put('C:\\Shares\\IT\\server_accounts_OLD.xlsx', null, 28110); put('C:\\Shares\\Finance\\bank_tokens_backup.zip', null, 611200); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
