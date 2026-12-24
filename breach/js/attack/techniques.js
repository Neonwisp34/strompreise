/* ATT&CK Enterprise v20.2 subset used by the attacker. Names and tactics are copied from MITRE's STIX data.
   Line format: id|name|parent technique|tactics (first = the role it plays in this game). */
(function (G) {
  'use strict';
  const B = G.BREACH;
  const SRC = `
    T1566.001|Spearphishing Attachment|Phishing|Initial Access
    T1566.002|Spearphishing Link|Phishing|Initial Access
    T1190|Exploit Public-Facing Application||Initial Access
    T1133|External Remote Services||Initial Access,Persistence
    T1078.002|Domain Accounts|Valid Accounts|Initial Access,Stealth,Persistence,Privilege Escalation
    T1195.002|Compromise Software Supply Chain|Supply Chain Compromise|Initial Access
    T1534|Internal Spearphishing||Lateral Movement
    T1204.002|Malicious File|User Execution|Execution
    T1204.004|Malicious Copy and Paste|User Execution|Execution
    T1059.001|PowerShell|Command and Scripting Interpreter|Execution
    T1059.003|Windows Command Shell|Command and Scripting Interpreter|Execution
    T1059.005|Visual Basic|Command and Scripting Interpreter|Execution
    T1569.002|Service Execution|System Services|Execution
    T1047|Windows Management Instrumentation||Execution
    T1547.001|Registry Run Keys / Startup Folder|Boot or Logon Autostart Execution|Persistence,Privilege Escalation
    T1053.005|Scheduled Task|Scheduled Task/Job|Persistence,Execution,Privilege Escalation
    T1543.003|Windows Service|Create or Modify System Process|Persistence,Privilege Escalation
    T1546.003|Windows Management Instrumentation Event Subscription|Event Triggered Execution|Persistence,Privilege Escalation
    T1546.008|Accessibility Features|Event Triggered Execution|Persistence,Privilege Escalation
    T1546.012|Image File Execution Options Injection|Event Triggered Execution|Persistence,Privilege Escalation
    T1136.001|Local Account|Create Account|Persistence
    T1505.003|Web Shell|Server Software Component|Persistence
    T1098|Account Manipulation||Persistence,Privilege Escalation
    T1548.002|Bypass User Account Control|Abuse Elevation Control Mechanism|Privilege Escalation
    T1068|Exploitation for Privilege Escalation||Privilege Escalation
    T1134.001|Token Impersonation/Theft|Access Token Manipulation|Stealth,Privilege Escalation
    T1055.001|Dynamic-link Library Injection|Process Injection|Stealth,Privilege Escalation
    T1055.012|Process Hollowing|Process Injection|Stealth,Privilege Escalation
    T1036.005|Match Legitimate Resource Name or Location|Masquerading|Stealth
    T1036.004|Masquerade Task or Service|Masquerading|Stealth
    T1218.011|Rundll32|System Binary Proxy Execution|Stealth
    T1218.005|Mshta|System Binary Proxy Execution|Stealth
    T1027.010|Command Obfuscation|Obfuscated Files or Information|Stealth
    T1070.004|File Deletion|Indicator Removal|Stealth
    T1070.006|Timestomp|Indicator Removal|Stealth
    T1564.001|Hidden Files and Directories|Hide Artifacts|Stealth
    T1574.001|DLL|Hijack Execution Flow|Stealth,Execution
    T1685|Disable or Modify Tools||Defense Impairment
    T1685.005|Clear Windows Event Logs|Disable or Modify Tools|Defense Impairment
    T1685.001|Disable or Modify Windows Event Log|Disable or Modify Tools|Defense Impairment
    T1686.003|Windows Host Firewall|Disable or Modify System Firewall|Defense Impairment
    T1112|Modify Registry||Defense Impairment,Persistence
    T1003.001|LSASS Memory|OS Credential Dumping|Credential Access
    T1003.002|Security Account Manager|OS Credential Dumping|Credential Access
    T1003.003|NTDS|OS Credential Dumping|Credential Access
    T1003.006|DCSync|OS Credential Dumping|Credential Access
    T1110.003|Password Spraying|Brute Force|Credential Access
    T1621|Multi-Factor Authentication Request Generation||Credential Access
    T1555.003|Credentials from Web Browsers|Credentials from Password Stores|Credential Access
    T1552.001|Credentials In Files|Unsecured Credentials|Credential Access
    T1558.003|Kerberoasting|Steal or Forge Kerberos Tickets|Credential Access
    T1082|System Information Discovery||Discovery
    T1033|System Owner/User Discovery||Discovery
    T1018|Remote System Discovery||Discovery
    T1046|Network Service Discovery||Discovery
    T1087.002|Domain Account|Account Discovery|Discovery
    T1135|Network Share Discovery||Discovery
    T1518.001|Security Software Discovery|Software Discovery|Discovery
    T1021.001|Remote Desktop Protocol|Remote Services|Lateral Movement
    T1021.002|SMB/Windows Admin Shares|Remote Services|Lateral Movement
    T1021.006|Windows Remote Management|Remote Services|Lateral Movement
    T1550.002|Pass the Hash|Use Alternate Authentication Material|Lateral Movement
    T1210|Exploitation of Remote Services||Lateral Movement
    T1570|Lateral Tool Transfer||Lateral Movement
    T1071.001|Web Protocols|Application Layer Protocol|Command and Control
    T1071.004|DNS|Application Layer Protocol|Command and Control
    T1008|Fallback Channels||Command and Control
    T1105|Ingress Tool Transfer||Command and Control
    T1219|Remote Access Tools||Command and Control
    T1571|Non-Standard Port||Command and Control
    T1005|Data from Local System||Collection
    T1039|Data from Network Shared Drive||Collection
    T1074.001|Local Data Staging|Data Staged|Collection
    T1560.001|Archive via Utility|Archive Collected Data|Collection
    T1114.001|Local Email Collection|Email Collection|Collection
    T1041|Exfiltration Over C2 Channel||Exfiltration
    T1048.003|Exfiltration Over Unencrypted Non-C2 Protocol|Exfiltration Over Alternative Protocol|Exfiltration
    T1567.002|Exfiltration to Cloud Storage|Exfiltration Over Web Service|Exfiltration
    T1490|Inhibit System Recovery||Impact
    T1489|Service Stop||Impact
    T1486|Data Encrypted for Impact||Impact
    T1491.001|Internal Defacement|Defacement|Impact
    T1496.001|Compute Hijacking|Resource Hijacking|Impact
    T1485|Data Destruction||Impact
    T1531|Account Access Removal||Impact
  `;
  /** Sub-techniques that existed under another ID before v19. Shown in lessons so old write-ups still make sense. */
  const FORMER = { 'T1685': 'T1562.001', 'T1685.001': 'T1562.002', 'T1685.005': 'T1070.001', 'T1686.003': 'T1562.004', 'T1574.001': 'T1574.002' };
  const T = B.Techniques = {};
  for (const line of SRC.trim().split('\n')) {
    const [id, name, parent, tac] = line.trim().split('|'), tactics = tac.split(',');
    T[id] = { id, name, parent, full: parent ? parent + ': ' + name : name, tactic: tactics[0], tactics };
    if (FORMER[id]) T[id].formerly = FORMER[id];
  }
  /** Antivirus-style detection names. All families are invented for the game. */
  B.Threats = {
    'T1204.002': 'Trojan:Win32/Glasswren.A!ml', 'T1204.004': 'Trojan:PowerShell/Pastejack.B', 'T1566.001': 'TrojanDownloader:O97M/Glasswren.C', 'T1566.002': 'Trojan:HTML/Glasswren.F', 'T1195.002': 'Trojan:Win32/Tainted.Upd',
    'T1059.001': 'Behavior:Win32/HiddenShell.A', 'T1059.005': 'TrojanDownloader:VBS/Glasswren.D', 'T1218.011': 'Trojan:Win64/Glasswren.L!dll', 'T1218.005': 'Trojan:HTML/Glasswren.H', 'T1574.001': 'Trojan:Win64/SideQuest.A!dll',
    'T1055.012': 'Behavior:Win32/HollowMoth.A', 'T1055.001': 'Behavior:Win32/HollowMoth.B', 'T1036.005': 'Trojan:Win32/Glasswren.M!masq', 'T1105': 'HackTool:Win32/Tinlantern.K', 'T1570': 'HackTool:Win32/Tinlantern.S', 'T1569.002': 'HackTool:Win32/SvcHopper.A',
    'T1003.001': 'HackTool:Win64/Tinlantern.D', 'T1003.002': 'HackTool:Win64/Tinlantern.H', 'T1003.003': 'HackTool:Win64/Tinlantern.N', 'T1003.006': 'HackTool:Win64/Echochamber.A', 'T1558.003': 'HackTool:MSIL/Roastmarten.A', 'T1068': 'Exploit:Win64/Stepladder.A',
    'T1505.003': 'Backdoor:ASP/Paperclip.A', 'T1543.003': 'Trojan:Win32/Glasswren.V!svc', 'T1053.005': 'Trojan:Win32/Glasswren.T!task', 'T1547.001': 'Trojan:Win32/Glasswren.R!run', 'T1546.003': 'Trojan:Win32/Glasswren.W!wmi', 'T1219': 'PUA:Win32/HelpBeam', 'T1071.001': 'Trojan:Win32/Glasswren.A!ml', 'T1071.004': 'Trojan:Win32/Glasswren.Q!dns',
    'T1486': 'Ransom:Win64/BreachCrypt.A', 'T1490': 'Behavior:Win32/ShadowKill.A', 'T1485': 'DoS:Win64/Blankslate.A', 'T1496.001': 'Trojan:Win64/Gravelpit.CoinMiner', 'T1567.002': 'HackTool:Win64/Skylift.A', 'T1048.003': 'HackTool:Win64/Skylift.B', 'T1560.001': 'Behavior:Win32/Staging.A', 'T1074.001': 'Behavior:Win32/Staging.B'
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
