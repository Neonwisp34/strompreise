# Techniques simulated in BREACH

85 techniques from MITRE ATT&CK Enterprise **v20.2**. Each one changes the simulated machines (files, registry, processes, tasks, accounts, connections, event logs) and leaves the evidence listed here. Nothing contains working attack code: command lines are cut with `‹…›`.

IDs retired by MITRE since v19 are shown under their current number with the old one in brackets.

## Initial Access

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1078.002 | Valid Accounts: Domain Accounts | Using a real domain account that belongs to someone else. No malware is needed when you have the keys. | Security 4624 and 4672: an administrator session on a machine that admin never touches. Security 4648: one account using another account's credentials | Shift 6 | Walk in with a stolen password |
| T1133 | External Remote Services | Walking in through the VPN, remote desktop gateway or other door you built for staff. | Security 4624 from the VPN address range at a strange hour or from a strange place. The same account active on two machines at once | Shift 6 | Walk in with a stolen password |
| T1190 | Exploit Public-Facing Application | Breaking in through software you deliberately put on the internet. No user has to click anything. | Sysmon 1: the IIS worker w3wp.exe starting cmd.exe or powershell.exe. A web server has no reason to open a shell. Sysmon 11: new script files in the web root or the uploads folder | Shift 5 | Break into the public web server |
| T1195.002 | Supply Chain Compromise: Compromise Software Supply Chain | The malicious code arrives inside a genuine, signed update from a supplier you trust. | A signed, known application that suddenly makes new network connections (Sysmon 3 and 22). The updater writes files that do not match the vendor's usual list (Sysmon 11) | Shift 10 | Through the supplier's update |
| T1566.001 | Phishing: Spearphishing Attachment | An email with a file attached that does something its name does not mention. Still the cheapest way into most companies. | Mail: look-alike sender domain, SPF/DKIM/DMARC failure in the headers, a macro-enabled or double-extension attachment. Sysmon 11: a file written under Outlook's cache or Downloads, carrying a Mark of the Web (ZoneId=3) | Shift 1 | Attachment with a macro, A program dressed as a document |
| T1566.002 | Phishing: Spearphishing Link | A phishing mail whose payload is a link, usually to a sign-in page that belongs to somebody else. | Mail: the link text says one domain and the target says another. Sysmon 22: a DNS query for a domain nobody in the company has visited before | Shift 3 | A link instead of an attachment, Fake sign-in page |

## Execution

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1047 | Windows Management Instrumentation | Windows Management Instrumentation used to start processes on this machine or on a remote one. | Sysmon 1: any shell whose parent is WmiPrvSE.exe. Security 4624 type 3 at the same second, naming the source machine | Shift 7 | Start something through WMI |
| T1059.001 | Command and Scripting Interpreter: PowerShell | PowerShell used as the attacker's toolbox. It is on every Windows machine, signed by Microsoft and wonderfully capable. | PowerShell/Operational 4104: the script block text, logged after it has been decoded. Sysmon 1: hidden window, encoded command, or a parent such as Word | Shift 1 | PowerShell in memory |
| T1059.003 | Command and Scripting Interpreter: Windows Command Shell | The old command prompt, cmd.exe, running the attacker's commands and batch files. | Sysmon 1 or Security 4688: cmd.exe with /c and an unusual parent such as w3wp.exe, WmiPrvSE.exe or rundll32.exe. Bursts of whoami, net and ipconfig from the same parent | Later shifts, endless | Which updates are missing? |
| T1059.005 | Command and Scripting Interpreter: Visual Basic | Visual Basic in its three disguises: Office macros, VBScript files and HTML applications. | Sysmon 1: WINWORD.EXE or EXCEL.EXE starting a shell, wscript.exe or rundll32.exe. Sysmon 7: an Office process loading the VBA engine for a document from the internet | Later shifts, endless | Attachment with a macro |
| T1204.002 | User Execution: Malicious File | A person opens the file. That is the entire technique, and it is why it works. | Sysmon 1: a process whose parent is explorer.exe or an Office program and whose path is Downloads, Temp or AppData. The file's Zone.Identifier stream says it came from the internet | Shift 1 | Attachment with a macro, A program dressed as a document |
| T1204.004 | User Execution: Malicious Copy and Paste | The victim is talked into pasting the attacker's command into the Run box, usually to prove they are human. Often called ClickFix. | Sysmon 1: a shell or mshta.exe started by explorer.exe just after a browser visit. Registry: the RunMRU key under HKCU keeps what was typed into the Run box | Shift 3 | Fake "prove you are human" page |
| T1569.002 | System Services: Service Execution | Running something by turning it into a Windows service for a moment, often on another machine. | System 7045 and Security 4697: a new service with a random name or a binary in an odd place. Sysmon 1: a process whose parent is services.exe but which belongs to no product | Shift 4 | Copy yourself over and start |

## Persistence

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1053.005 | Scheduled Task/Job: Scheduled Task | A scheduled task that restarts the malware on a timer or at logon. | Security 4698 and TaskScheduler 106: a task was registered. Read who did it and what it runs. Task Scheduler: an action pointing at a user folder or a shell with arguments | Shift 2 | Start on a schedule |
| T1098 | Account Manipulation | Changing an existing account so that it keeps working for the attacker: extra groups, extra keys, extra rights. | Security 4732 or 4728: a member was added to a security-enabled group. An account whose rights do not fit the job title | Shift 11 | Promote a stolen account |
| T1136.001 | Create Account: Local Account | Creating a new local account as a spare key. | Security 4720: a user account was created, followed by 4732: added to Administrators. A local user nobody can explain, created today | Shift 11 | An account of your own |
| T1505.003 | Server Software Component: Web Shell | A small script left on a web server that runs commands for whoever knows its address. | Sysmon 11: a new .aspx or .ashx in the web root, written by w3wp.exe itself. Sysmon 1: w3wp.exe starting cmd.exe | Shift 5 | A page that takes orders |
| T1543.003 | Create or Modify System Process: Windows Service | Installing the implant as a Windows service, or pointing an existing service at it. | System 7045: a service was installed. On a server this should be rare and boring. Services: no description, no publisher, binary outside Program Files or System32 | Shift 5 | Install yourself as a service |
| T1546.003 | Event Triggered Execution: Windows Management Instrumentation Event Subscription | A WMI event subscription: "when this happens, run that". Invisible in Task Scheduler, Services and the Run keys. | Sysmon 19, 20 and 21: filter, consumer and binding created. WMI-Activity 5861: a permanent subscription was registered | Shift 7 | A trigger in the WMI repository |
| T1546.008 | Event Triggered Execution: Accessibility Features | Replacing an accessibility tool, such as Sticky Keys, so that five taps on Shift at the lock screen open something else. | Sysmon 11: sethc.exe or utilman.exe rewritten in System32. Analysis: the file's hash or signature does not match the Windows original | Shift 10 | Sticky Keys as a back door |
| T1546.012 | Event Triggered Execution: Image File Execution Options Injection | A registry setting for debugging that makes Windows start a different program whenever a certain one is launched. | Sysmon 13: a Debugger value under ...\Image File Execution Options\. Registry Editor: that key exists for a program nobody here debugs | Shift 3 | A "debugger" for a normal program |
| T1547.001 | Boot or Logon Autostart Execution: Registry Run Keys / Startup Folder | A registry value or Startup shortcut that launches the implant at every sign-in. The oldest trick that still pays. | Sysmon 13: a value set under ...\CurrentVersion\Run or RunOnce. Registry Editor: an entry pointing at AppData, Temp or ProgramData | Shift 1 | Start with the user |

## Privilege Escalation

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1068 | Exploitation for Privilege Escalation | Using a bug in Windows or a driver to jump from ordinary user to SYSTEM. | Sysmon 1: a SYSTEM process with a parent that runs as a normal user. Sysmon 6: an odd driver loaded | Later shifts, endless | Use a missing update |
| T1548.002 | Abuse Elevation Control Mechanism: Bypass User Account Control | Going from "admin with a prompt" to "admin without a prompt" by abusing programs Windows elevates automatically. | Sysmon 13: unusual values under HKCU\Software\Classes, such as ms-settings. Sysmon 1: a High integrity process whose parent is fodhelper.exe or eventvwr.exe | Shift 3 | Skip the "allow changes?" prompt |

## Stealth

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1027.010 | Obfuscated Files or Information: Command Obfuscation | Scrambling a command line so that neither people nor simple rules can read it. | Sysmon 1: long encoded arguments or a forest of carets and quotes. PowerShell 4104: the same script after decoding | Shift 8 | PowerShell in memory |
| T1036.004 | Masquerading: Masquerade Task or Service | Giving a malicious task or service a respectable name and description. | System 7045 or Security 4698 with a Microsoft-sounding name and a binary in ProgramData. The author says Microsoft Corporation, but the action points at a user folder | Later shifts, endless | A task with a borrowed name |
| T1036.005 | Masquerading: Match Legitimate Resource Name or Location | Naming malware after something you trust, or putting it in a folder you skip. | Task Manager: a Windows process name running from outside System32. Analysis: no publisher signature on a "Microsoft" file | Later shifts, endless | A file name nobody looks at twice |
| T1055.001 | Process Injection: Dynamic-link Library Injection | Loading a malicious DLL into someone else's process, so that the bad code runs under a good name. | Sysmon 8: CreateRemoteThread from a program that has no business doing it. Sysmon 10: a process opened with write access just before | Later shifts, endless | A thread in somebody else's process |
| T1055.012 | Process Injection: Process Hollowing | Starting a legitimate program frozen, replacing its contents and letting it run. Right name, right path, wrong brain. | Sysmon 25: process tampering, image is replaced. svchost.exe with a parent other than services.exe | Shift 12 | An emptied process |
| T1070.004 | Indicator Removal: File Deletion | Deleting the tools after use, so that you find an empty folder and a feeling. | Sysmon 23: file deletion, including the name and hash. Sysmon 11 followed by 23 for the same path within minutes | Later shifts, endless | Take your tools with you |
| T1070.006 | Indicator Removal: Timestomp | Changing a file's dates so that it looks as old as its neighbours. | Sysmon 2: a process changed a file's creation time. Analysis: created after it was modified, which does not happen to honest files | Later shifts, endless | Turn back the clock |
| T1134.001 | Access Token Manipulation: Token Impersonation/Theft | Stealing the identity badge of another process and wearing it. | Sysmon 10: one process opening another that runs under a different account. Security 4624 type 9 or 4672 without a matching sign-in by a person | Shift 5 | Borrow SYSTEM's badge |
| T1218.005 | System Binary Proxy Execution: Mshta | mshta.exe runs small HTML applications outside the browser and outside the browser's safety rules. | Sysmon 1: mshta.exe with a web address or a file from Downloads. Sysmon 3: mshta.exe connecting outwards | Later shifts, endless | A web form that is a program |
| T1218.011 | System Binary Proxy Execution: Rundll32 | Having rundll32.exe, a signed Microsoft program, run the attacker's DLL. | Sysmon 1: rundll32.exe with a DLL from AppData, Temp or ProgramData. rundll32.exe with no arguments at all, or with a network connection (Sysmon 3) | Shift 8 | Let Windows run it |
| T1564.001 | Hide Artifacts: Hidden Files and Directories | Setting the hidden or system attribute so that Explorer does not show the file. | Explorer with "Hidden items" switched on, or a directory listing that includes hidden files. Sysmon 1: attrib.exe with the hidden flag | Shift 7 | Invisible in Explorer |
| T1574.001 (was T1574.002) | Hijack Execution Flow: DLL | Placing a malicious DLL where a legitimate program will look for one of its own. | Sysmon 7: an unsigned DLL loaded by a signed program. A well-known program running from an unusual folder, together with one DLL | Shift 10 | A library in the right folder, Ride on a signed program |

## Defense Impairment

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1112 | Modify Registry | Changing registry settings to weaken the system or to store things where nobody looks. | Sysmon 13: a security-relevant value changed, and by which program. WDigest\UseLogonCredential set to 1: someone wants plain-text passwords in memory | Later shifts, endless | Make Windows remember passwords |
| T1685 (was T1562.001) | Disable or Modify Tools | Switching off or crippling the security software before doing anything loud. | Defender 5001: real-time protection was disabled. 5007: configuration changed, such as a new exclusion. Defender 5013: Tamper Protection blocked an attempt | Shift 8 | Weaken Microsoft Defender |
| T1685.001 (was T1562.002) | Disable or Modify Tools: Disable or Modify Windows Event Log | Telling Windows to stop recording certain events, rather than deleting them afterwards. | A sudden gap in the Security log on a busy machine. Sysmon 1: auditpol.exe or wevtutil.exe with a disabling argument | Later shifts, endless | Stop the log from being written |
| T1685.005 (was T1070.001) | Disable or Modify Tools: Clear Windows Event Logs | Emptying the event logs. The digital equivalent of wiping the whiteboard and leaving the sponge. | Security 1102: the audit log was cleared, with the account name. System 104: another log was cleared | Shift 8 | Wipe the event logs |
| T1686.003 (was T1562.004) | Disable or Modify System Firewall: Windows Host Firewall | Adding a firewall rule or switching the host firewall off, to open a door for later. | Firewall log 2097: a rule was added, and by which program. Firewall log 2003: a profile setting changed | Shift 8 | Open the machine's firewall |

## Credential Access

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1003.001 | OS Credential Dumping: LSASS Memory | Reading passwords and hashes out of the memory of LSASS, the process that handles sign-ins. | Sysmon 10: a process opened lsass.exe with memory-read rights (GrantedAccess such as 0x1010 or 0x1fffff). Sysmon 11: a .dmp file in Temp | Shift 4 | Passwords from memory |
| T1003.002 | OS Credential Dumping: Security Account Manager | Copying the SAM database, which holds the password hashes of local accounts. | Sysmon 1: reg.exe saving the SAM and SYSTEM hives. Sysmon 11: hive files appearing in Temp or ProgramData | Later shifts, endless | The local account store |
| T1003.003 | OS Credential Dumping: NTDS | Taking ntds.dit, the domain controller's database with the hashes of every account in the company. | Sysmon 1 on DC-01: ntdsutil.exe or vssadmin.exe outside a backup window. Sysmon 11: a copy of ntds.dit in an odd folder | Later shifts, endless | Copy the domain database |
| T1003.006 | OS Credential Dumping: DCSync | Pretending to be a domain controller and asking the real one to replicate its passwords. | Security 4662 on DC-01: directory replication rights used by an account that is not a domain controller. Replication traffic from a workstation address | Shift 11 | Ask the domain for every password |
| T1110.003 | Brute Force: Password Spraying | Trying one common password against many accounts, instead of many passwords against one. | Security 4625 on many accounts from one source within a short time. Security 4776 or 4771 on the domain controller with the same pattern | Shift 6 | One password against everybody, Spray from the inside |
| T1552.001 | Unsecured Credentials: Credentials In Files | Searching files for passwords somebody wrote down. The search is short. | Security 5145 or 4663: one account opening many documents in minutes. Sysmon 1: findstr.exe looking for "password" | Shift 4 | Passwords in text files |
| T1555.003 | Credentials from Password Stores: Credentials from Web Browsers | Reading the passwords that people saved in their browser. | Security 4663 or Sysmon 10/11: a program that is not the browser touching "Login Data". A copy of the browser database in Temp | Shift 3 | Saved browser passwords |
| T1558.003 | Steal or Forge Kerberos Tickets: Kerberoasting | Requesting Kerberos tickets for service accounts and cracking them offline. | Security 4769 on DC-01 with ticket encryption type 0x17 (RC4) for service accounts. One user requesting tickets for many services in seconds | Shift 11 | Crack a service account at home |
| T1621 | Multi-Factor Authentication Request Generation | Sending login prompts to somebody's phone until they press Approve to make it stop. | XDR: a long series of push requests for one user. Security 4624 from an unknown address right after the series ends | Shift 6 | Wear down the second factor |

## Discovery

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1018 | Remote System Discovery | Listing the other computers on the network. | Sysmon 1: net.exe, nltest.exe or ping.exe in a row. Many short connections from one workstation (Sysmon 3) | Later shifts, endless | Which machines are there? |
| T1033 | System Owner/User Discovery | Finding out who is signed in here, and how important they are. | Sysmon 1: whoami.exe started by anything other than a person at a console. Security 4688 with quser.exe or query.exe | Later shifts, endless | Who am I here? |
| T1046 | Network Service Discovery | Checking which ports answer on which machine. | Sysmon 3: one process connecting to many hosts or ports within seconds. Connection attempts to machines that do not exist | Later shifts, endless | Knock on every door |
| T1082 | System Information Discovery | Finding out which machine this is: version, patches, hardware. | Sysmon 1: systeminfo.exe or hostname.exe with an odd parent. Several such commands within seconds | Later shifts, endless | Which updates are missing? |
| T1087.002 | Account Discovery: Domain Account | Listing domain accounts and groups to find out whose password is worth stealing. | Sysmon 1: net.exe with the /domain switch from a non-IT machine. Security 4662: unusually many directory queries from one user | Shift 11 | Who holds the keys? |
| T1135 | Network Share Discovery | Looking for shared folders, because that is where the interesting files are. | Security 5140: one account opening several shares in a row. Sysmon 1: net.exe view against several servers | Later shifts, endless | Where are the files? |
| T1518.001 | Software Discovery: Security Software Discovery | Checking which security software is running here before doing anything that might wake it. | Sysmon 1: tasklist.exe or a WMI query for antivirus products. PowerShell 4104 asking for the Defender status | Later shifts, endless | What is protecting this machine? |

## Lateral Movement

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1021.001 | Remote Services: Remote Desktop Protocol | Remote Desktop: a full Windows session on another machine, with somebody else's password. | Security 4624 type 10 with the source address. TerminalServices 21: session logon succeeded | Later shifts, endless | Sign in like a person |
| T1021.002 | Remote Services: SMB/Windows Admin Shares | Using the built-in administrative shares C$ and ADMIN$ to put files on other machines and start them. | Security 5140 and 5145: ADMIN$ or C$ opened from a workstation. Security 4624 type 3 with an admin account, then System 7045 a moment later | Shift 4 | Copy yourself over and start |
| T1021.006 | Remote Services: Windows Remote Management | Windows Remote Management: PowerShell on somebody else's server. | Sysmon 1: wsmprovhost.exe as the parent of a shell. Security 4624 type 3 at the target | Later shifts, endless | A remote PowerShell session |
| T1210 | Exploitation of Remote Services | Breaking into another machine inside the network through a flaw in one of its services. No password needed at all. | A SYSTEM process on the target that appears without any matching sign-in (no Security 4624). System 7034: a network service crashed and restarted | Shift 5 | No password needed |
| T1534 | Internal Spearphishing | Phishing sent from inside the company, using a mailbox the attacker already controls. | Mail: a perfectly authenticated message with an unusual request or attachment. The sender's account active from a machine that is not theirs | Shift 6 | A mail from a colleague |
| T1550.002 | Use Alternate Authentication Material: Pass the Hash | Signing in with the password's hash instead of the password. Windows does not mind. | Security 4624 type 3 with NTLM as the authentication package and key length 0, for an account that normally uses Kerberos. Security 4776 on the domain controller | Shift 4 | The hash is enough |
| T1570 | Lateral Tool Transfer | Copying tools from one machine inside the network to the next. | Security 5145: a program written to an administrative share. The same hash on several machines | Shift 4 | Copy yourself over and start |

## Collection

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1005 | Data from Local System | Gathering files from the machine that has been compromised. | Security 4663: one process reading many documents quickly. A steady rise in disk activity in Task Manager | Later shifts, endless | Copy what is worth stealing |
| T1039 | Data from Network Shared Drive | Gathering files from network shares, where the whole company keeps its valuables. | Security 5145 on FS-01: hundreds of files from one account in a short time. Access at a time when that person is on holiday | Shift 9 | Empty a shared drive |
| T1074.001 | Data Staged: Local Data Staging | Collecting the loot in one folder before it goes out. | Sysmon 11: many files created in one folder under ProgramData or Temp. A folder that grows while nobody is using the machine | Shift 2 | Copy what is worth stealing |
| T1114.001 | Email Collection: Local Email Collection | Copying mail straight from the user's own Outlook data files. | Security 4663: a program other than Outlook reading .ost or .pst files. Copies of these files in unusual places | Shift 2 | Copy a mailbox |
| T1560.001 | Archive Collected Data: Archive via Utility | Packing the stolen files with an ordinary archiver, usually with a password. | Sysmon 1: 7z.exe or rar.exe with a password argument. Sysmon 11: large .7z or .zip files outside user folders | Shift 2 | Pack it with a password |

## Command and Control

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1008 | Fallback Channels | A second and third way to call home, in case you block the first. | The same process with a new destination shortly after your block. A new domain with the same rhythm as the old one | Shift 2 | A spare server |
| T1071.001 | Application Layer Protocol: Web Protocols | The implant phones home over ordinary web traffic, because web traffic is always allowed. | Sysmon 3 and 22: the same process, the same destination, over and over. XDR > Network: a steady interval with small jitter | Shift 1 | Calling home without a rhythm |
| T1071.004 | Application Layer Protocol: DNS | Hiding commands and stolen data inside DNS lookups. | Sysmon 22: many lookups with long, random-looking names under a single domain. A program making DNS queries it has no reason to make | Shift 9 | Talking through DNS |
| T1105 | Ingress Tool Transfer | Downloading more tools once the first foothold works. | Sysmon 11: a program written by a shell or an Office process. Sysmon 1: certutil.exe or bitsadmin.exe with a web address | Later shifts, endless | Bring in more tools, Calling home without a rhythm |
| T1219 | Remote Access Tools | Installing ordinary remote support software and using it as a back door. | A new service or program from a remote support vendor that your IT does not use. System 7045 with that product name | Shift 10 | A perfectly legal remote tool |
| T1571 | Non-Standard Port | Speaking a common protocol on an uncommon port, or the reverse. | Sysmon 3: an outgoing connection to a high, unusual port. netstat: a program you know, on a port you do not | Shift 7 | Web traffic on an unusual port |

## Exfiltration

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1041 | Exfiltration Over C2 Channel | Sending the stolen data out through the connection the implant already has. | XDR > Network: bytes out rising on a known beacon. Task Manager: network activity from a program that is normally idle | Later shifts, endless | Upload through the open channel |
| T1048.003 | Exfiltration Over Alternative Protocol: Exfiltration Over Unencrypted Non-C2 Protocol | Sending data out by a plain, unencrypted side route such as FTP, plain web or DNS. | Sysmon 3: outgoing port 21 or 80 from a server that never does that. Sysmon 22: thousands of lookups under one domain | Shift 9 | Plain old FTP |
| T1567.002 | Exfiltration Over Web Service: Exfiltration to Cloud Storage | Uploading the loot to a normal cloud storage service. | A large upload to a cloud service from a server. Sysmon 1: a synchronisation tool such as rclone.exe, often renamed | Shift 9 | Hide in the cloud |

## Impact

| ID | Technique | What it does in the game | Evidence to look for | Introduced | Red Team lesson |
|---|---|---|---|---|---|
| T1485 | Data Destruction | Destroying data without any wish to be paid. | Bulk deletion or overwriting (Sysmon 11 and 23). Servers that restart and do not come back | Shift 5 | Destroy without a ransom |
| T1486 | Data Encrypted for Impact | Encrypting the files and selling the key. The part everybody has heard of. | Sysmon 11 in bulk: hundreds of files with a new extension. A ransom note in every folder | Shift 8 | Ransomware |
| T1489 | Service Stop | Stopping services such as databases, mail and backup, to release their files or simply to do harm. | System 7036: many services stopping within seconds. Sysmon 1: net.exe or sc.exe with stop, dozens of times | Shift 12 | Stop what holds the files |
| T1490 | Inhibit System Recovery | Deleting shadow copies and backups, so that the ransom is the only way back. | Sysmon 1: vssadmin.exe, wbadmin.exe or bcdedit.exe with deleting arguments. Application log: shadow copy service active for no reason | Shift 12 | Destroy the backups first, Delete the shadow copies |
| T1491.001 | Defacement: Internal Defacement | Changing wallpapers or sign-in messages so that everyone in the building knows. | Sysmon 13: the Wallpaper value changed for all users. A new image file in a public folder | Shift 12 | Ransomware |
| T1496.001 | Resource Hijacking: Compute Hijacking | Using your computers to mine cryptocurrency on your electricity bill. | Task Manager: one process with constantly high CPU use. Sysmon 3: a permanent connection to a mining pool, often on an unusual port | Shift 7 | Somebody else's electricity |
| T1531 | Account Access Removal | Locking the defenders out by changing passwords or disabling accounts. | Security 4724 and 4725: a series of resets and disabled accounts, none by the helpdesk. Security 4740: lockouts | Later shifts, endless | Lock the administrators out |
