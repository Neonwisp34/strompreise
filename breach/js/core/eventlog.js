/* Event channels and templates using real provider names, event IDs, field names and message layouts. */
(function (G) {
  'use strict';
  const B = G.BREACH;
  const SEC = 'Security', SYS = 'System', APP = 'Application', SM = 'Microsoft-Windows-Sysmon/Operational', PS = 'Microsoft-Windows-PowerShell/Operational',
    WD = 'Microsoft-Windows-Windows Defender/Operational', TS = 'Microsoft-Windows-TaskScheduler/Operational', FW = 'Microsoft-Windows-Windows Firewall With Advanced Security/Firewall',
    RDP = 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational', WMI = 'Microsoft-Windows-WMI-Activity/Operational', DNS = 'Microsoft-Windows-DNS-Client/Operational';
  const CH = { SEC, SYS, APP, SM, PS, WD, TS, FW, RDP, WMI, DNS };
  const AUD = 'Microsoft-Windows-Security-Auditing', SMP = 'Microsoft-Windows-Sysmon', DEFP = 'Microsoft-Windows-Windows Defender';
  /* key: [channel, eventId, provider, level, taskCategory, headline, field layout]. Fields print as "Label:\tvalue", '#Section' prints a heading. */
  const T = {
    logon: [SEC, 4624, AUD, 'Information', 'Logon', 'An account was successfully logged on.', ['#Subject', 'Security ID=SubjectUserSid', 'Account Name=SubjectUserName', '#Logon Information', 'Logon Type=LogonType', 'Elevated Token=ElevatedToken', '#New Logon', 'Account Name=TargetUserName', 'Account Domain=TargetDomainName', 'Logon ID=TargetLogonId', '#Process Information', 'Process Name=ProcessName', '#Network Information', 'Workstation Name=WorkstationName', 'Source Network Address=IpAddress', 'Source Port=IpPort', '#Detailed Authentication Information', 'Logon Process=LogonProcessName', 'Authentication Package=AuthenticationPackageName', 'Key Length=KeyLength']],
    logonFail: [SEC, 4625, AUD, 'Information', 'Logon', 'An account failed to log on.', ['#Logon Information', 'Logon Type=LogonType', '#Account For Which Logon Failed', 'Account Name=TargetUserName', 'Account Domain=TargetDomainName', '#Failure Information', 'Failure Reason=FailureReason', 'Status=Status', 'Sub Status=SubStatus', '#Network Information', 'Workstation Name=WorkstationName', 'Source Network Address=IpAddress', 'Source Port=IpPort', '#Detailed Authentication Information', 'Authentication Package=AuthenticationPackageName']],
    logoff: [SEC, 4634, AUD, 'Information', 'Logoff', 'An account was logged off.', ['#Subject', 'Account Name=TargetUserName', 'Logon ID=TargetLogonId', 'Logon Type=LogonType']],
    explicitCreds: [SEC, 4648, AUD, 'Information', 'Logon', 'A logon was attempted using explicit credentials.', ['#Subject', 'Account Name=SubjectUserName', '#Account Whose Credentials Were Used', 'Account Name=TargetUserName', '#Target Server', 'Target Server Name=TargetServerName', '#Process Information', 'Process Name=ProcessName']],
    privLogon: [SEC, 4672, AUD, 'Information', 'Special Logon', 'Special privileges assigned to new logon.', ['#Subject', 'Account Name=SubjectUserName', 'Privileges=PrivilegeList']],
    objAccess: [SEC, 4663, AUD, 'Information', 'File System', 'An attempt was made to access an object.', ['#Subject', 'Account Name=SubjectUserName', '#Object', 'Object Type=ObjectType', 'Object Name=ObjectName', '#Process Information', 'Process Name=ProcessName', '#Access Request Information', 'Accesses=AccessList']],
    dirAccess: [SEC, 4662, AUD, 'Information', 'Directory Service Access', 'An operation was performed on an object.', ['#Subject', 'Account Name=SubjectUserName', 'Account Domain=SubjectDomainName', '#Object', 'Object Server=ObjectServer', 'Object Type=ObjectType', '#Operation', 'Accesses=AccessList', 'Properties=Properties']],
    proc: [SEC, 4688, AUD, 'Information', 'Process Creation', 'A new process has been created.', ['#Creator Subject', 'Account Name=SubjectUserName', '#Process Information', 'New Process ID=NewProcessId', 'New Process Name=NewProcessName', 'Token Elevation Type=TokenElevationType', 'Creator Process ID=ProcessId', 'Creator Process Name=ParentProcessName', 'Process Command Line=CommandLine']],
    svcInstall: [SEC, 4697, AUD, 'Information', 'Security System Extension', 'A service was installed in the system.', ['#Subject', 'Account Name=SubjectUserName', '#Service Information', 'Service Name=ServiceName', 'Service File Name=ServiceFileName', 'Service Start Type=ServiceStartType', 'Service Account=ServiceAccount']],
    taskNew: [SEC, 4698, AUD, 'Information', 'Other Object Access Events', 'A scheduled task was created.', ['#Subject', 'Account Name=SubjectUserName', '#Task Information', 'Task Name=TaskName', 'Task Content=TaskContent']],
    taskDel: [SEC, 4699, AUD, 'Information', 'Other Object Access Events', 'A scheduled task was deleted.', ['#Subject', 'Account Name=SubjectUserName', '#Task Information', 'Task Name=TaskName']],
    userNew: [SEC, 4720, AUD, 'Information', 'User Account Management', 'A user account was created.', ['#Subject', 'Account Name=SubjectUserName', '#New Account', 'Account Name=TargetUserName', 'Account Domain=TargetDomainName']],
    userEnable: [SEC, 4722, AUD, 'Information', 'User Account Management', 'A user account was enabled.', ['#Subject', 'Account Name=SubjectUserName', '#Target Account', 'Account Name=TargetUserName']],
    pwReset: [SEC, 4724, AUD, 'Information', 'User Account Management', "An attempt was made to reset an account's password.", ['#Subject', 'Account Name=SubjectUserName', '#Target Account', 'Account Name=TargetUserName']],
    userDisable: [SEC, 4725, AUD, 'Information', 'User Account Management', 'A user account was disabled.', ['#Subject', 'Account Name=SubjectUserName', '#Target Account', 'Account Name=TargetUserName']],
    groupAdd: [SEC, 4732, AUD, 'Information', 'Security Group Management', 'A member was added to a security-enabled local group.', ['#Subject', 'Account Name=SubjectUserName', '#Member', 'Account Name=MemberName', '#Group', 'Group Name=TargetUserName']],
    lockout: [SEC, 4740, AUD, 'Information', 'User Account Management', 'A user account was locked out.', ['#Account That Was Locked Out', 'Account Name=TargetUserName', '#Additional Information', 'Caller Computer Name=TargetDomainName']],
    tgt: [SEC, 4768, AUD, 'Information', 'Kerberos Authentication Service', 'A Kerberos authentication ticket (TGT) was requested.', ['#Account Information', 'Account Name=TargetUserName', '#Network Information', 'Client Address=IpAddress', '#Additional Information', 'Ticket Encryption Type=TicketEncryptionType']],
    tgs: [SEC, 4769, AUD, 'Information', 'Kerberos Service Ticket Operations', 'A Kerberos service ticket was requested.', ['#Account Information', 'Account Name=TargetUserName', '#Service Information', 'Service Name=ServiceName', '#Network Information', 'Client Address=IpAddress', '#Additional Information', 'Ticket Options=TicketOptions', 'Ticket Encryption Type=TicketEncryptionType']],
    ntlm: [SEC, 4776, AUD, 'Information', 'Credential Validation', 'The computer attempted to validate the credentials for an account.', ['Authentication Package=PackageName', 'Logon Account=TargetUserName', 'Source Workstation=Workstation', 'Error Code=Status']],
    share: [SEC, 5140, AUD, 'Information', 'File Share', 'A network share object was accessed.', ['#Subject', 'Account Name=SubjectUserName', '#Network Information', 'Source Address=IpAddress', '#Share Information', 'Share Name=ShareName', 'Share Path=ShareLocalPath']],
    shareFile: [SEC, 5145, AUD, 'Information', 'Detailed File Share', 'A network share object was checked to see whether client can be granted desired access.', ['#Subject', 'Account Name=SubjectUserName', '#Network Information', 'Source Address=IpAddress', '#Share Information', 'Share Name=ShareName', 'Relative Target Name=RelativeTargetName']],
    logClear: [SEC, 1102, 'Microsoft-Windows-Eventlog', 'Information', 'Log clear', 'The audit log was cleared.', ['#Subject', 'Account Name=SubjectUserName', 'Domain Name=SubjectDomainName']],
    logClearSys: [SYS, 104, 'Microsoft-Windows-Eventlog', 'Information', 'Log clear', 'The {Channel} log file was cleared.', []],
    svcNew: [SYS, 7045, 'Service Control Manager', 'Information', 'None', 'A service was installed in the system.', ['Service Name=ServiceName', 'Service File Name=ImagePath', 'Service Type=ServiceType', 'Service Start Type=StartType', 'Service Account=AccountName']],
    svcState: [SYS, 7036, 'Service Control Manager', 'Information', 'None', 'The {ServiceName} service entered the {State} state.', []],
    svcCrash: [SYS, 7034, 'Service Control Manager', 'Error', 'None', 'The {ServiceName} service terminated unexpectedly.  It has done this 1 time(s).', []],
    svcStartType: [SYS, 7040, 'Service Control Manager', 'Information', 'None', 'The start type of the {ServiceName} service was changed from {From} to {To}.', []],
    shutdown: [SYS, 1074, 'User32', 'Information', 'None', 'The process {Process} has initiated the restart of computer {Computer} on behalf of user {User} for the following reason: {Reason}', []],
    boot: [SYS, 6005, 'EventLog', 'Information', 'None', 'The Event log service was started.', []],
    kernelPower: [SYS, 41, 'Microsoft-Windows-Kernel-Power', 'Critical', '(63)', 'The system has rebooted without cleanly shutting down first.', []],
    dhcp: [SYS, 50036, 'Microsoft-Windows-DHCP-Client', 'Information', 'Service State Event', 'DHCPv4 client service is started', []],
    gpo: [SYS, 1502, 'Microsoft-Windows-GroupPolicy', 'Information', 'None', 'The Group Policy settings for the computer were processed successfully. New settings from {Count} Group Policy objects were detected and applied.', []],
    wuInstall: [SYS, 19, 'Microsoft-Windows-WindowsUpdateClient', 'Information', 'Windows Update Agent', 'Installation Successful: Windows successfully installed the following update: {Title}', []],
    dcom: [SYS, 10016, 'Microsoft-Windows-DistributedCOM', 'Warning', 'None', 'The application-specific permission settings do not grant Local Activation permission for the COM Server application to the user {User} SID from address LocalHost (Using LRPC).', []],
    appCrash: [APP, 1000, 'Application Error', 'Error', '(100)', 'Faulting application name: {App}, faulting module name: {Module}, exception code: {Code}', []],
    vss: [APP, 8224, 'VSS', 'Information', 'None', 'The VSS service is shutting down due to idle timeout.', []],
    msi: [APP, 1033, 'MsiInstaller', 'Information', 'None', 'Windows Installer installed the product. Product Name: {Product}. Product Version: {Version}. Manufacturer: {Vendor}. Installation success or error status: 0.', []],
    secCenter: [APP, 15, 'SecurityCenter', 'Information', 'None', 'Updated Windows Defender status successfully to {State}.', []],
    smProc: [SM, 1, SMP, 'Information', 'Process Create (rule: ProcessCreate)', 'Process Create:', ['UtcTime', 'ProcessId', 'Image', 'Company', 'CommandLine', 'CurrentDirectory', 'User', 'IntegrityLevel', 'Hashes', 'ParentProcessId', 'ParentImage', 'ParentCommandLine']],
    smTime: [SM, 2, SMP, 'Information', 'File creation time changed (rule: FileCreateTime)', 'File creation time changed:', ['UtcTime', 'ProcessId', 'Image', 'TargetFilename', 'CreationUtcTime', 'PreviousCreationUtcTime']],
    smNet: [SM, 3, SMP, 'Information', 'Network connection detected (rule: NetworkConnect)', 'Network connection detected:', ['UtcTime', 'ProcessId', 'Image', 'User', 'Protocol', 'Initiated', 'SourceIp', 'SourcePort', 'DestinationIp', 'DestinationHostname', 'DestinationPort']],
    smDriver: [SM, 6, SMP, 'Information', 'Driver loaded (rule: DriverLoad)', 'Driver loaded:', ['UtcTime', 'ImageLoaded', 'Hashes', 'Signed', 'Signature']],
    smImage: [SM, 7, SMP, 'Information', 'Image loaded (rule: ImageLoad)', 'Image loaded:', ['UtcTime', 'ProcessId', 'Image', 'ImageLoaded', 'Hashes', 'Signed', 'Signature']],
    smThread: [SM, 8, SMP, 'Information', 'CreateRemoteThread detected (rule: CreateRemoteThread)', 'CreateRemoteThread detected:', ['UtcTime', 'SourceProcessId', 'SourceImage', 'TargetProcessId', 'TargetImage', 'StartAddress', 'StartModule']],
    smAccess: [SM, 10, SMP, 'Information', 'Process accessed (rule: ProcessAccess)', 'Process accessed:', ['UtcTime', 'SourceProcessId', 'SourceImage', 'TargetProcessId', 'TargetImage', 'GrantedAccess', 'CallTrace']],
    smFile: [SM, 11, SMP, 'Information', 'File created (rule: FileCreate)', 'File created:', ['UtcTime', 'ProcessId', 'Image', 'TargetFilename', 'CreationUtcTime', 'User']],
    smReg: [SM, 13, SMP, 'Information', 'Registry value set (rule: RegistryEvent)', 'Registry value set:', ['EventType', 'UtcTime', 'ProcessId', 'Image', 'TargetObject', 'Details', 'User']],
    smStream: [SM, 15, SMP, 'Information', 'File stream created (rule: FileCreateStreamHash)', 'File stream created:', ['UtcTime', 'ProcessId', 'Image', 'TargetFilename', 'Contents']],
    smPipe: [SM, 17, SMP, 'Information', 'Pipe Created (rule: PipeEvent)', 'Pipe Created:', ['UtcTime', 'ProcessId', 'PipeName', 'Image']],
    smWmiF: [SM, 19, SMP, 'Information', 'WmiEventFilter activity detected (rule: WmiEvent)', 'WmiEventFilter activity detected:', ['UtcTime', 'Operation', 'User', 'Name', 'Query']],
    smWmiC: [SM, 20, SMP, 'Information', 'WmiEventConsumer activity detected (rule: WmiEvent)', 'WmiEventConsumer activity detected:', ['UtcTime', 'Operation', 'User', 'Name', 'Type', 'Destination']],
    smWmiB: [SM, 21, SMP, 'Information', 'WmiEventConsumerToFilter activity detected (rule: WmiEvent)', 'WmiEventConsumerToFilter activity detected:', ['UtcTime', 'Operation', 'User', 'Consumer', 'Filter']],
    smDns: [SM, 22, SMP, 'Information', 'Dns query (rule: DnsQuery)', 'Dns query:', ['UtcTime', 'ProcessId', 'QueryName', 'QueryStatus', 'QueryResults', 'Image']],
    smDel: [SM, 23, SMP, 'Information', 'File Delete archived (rule: FileDelete)', 'File Delete archived:', ['UtcTime', 'ProcessId', 'User', 'Image', 'TargetFilename', 'Hashes']],
    smTamper: [SM, 25, SMP, 'Information', 'Process Tampering (rule: ProcessTampering)', 'Process Tampering:', ['UtcTime', 'ProcessId', 'Image', 'Type']],
    psBlock: [PS, 4104, 'Microsoft-Windows-PowerShell', 'Warning', 'Execute a Remote Command', 'Creating Scriptblock text (1 of 1):', ['=ScriptBlockText', 'ScriptBlock ID=ScriptBlockId', 'Path=Path']],
    psStart: [PS, 40961, 'Microsoft-Windows-PowerShell', 'Information', 'PowerShell Console Startup', 'PowerShell console is starting up', []],
    avDetect: [WD, 1116, DEFP, 'Warning', 'None', 'Microsoft Defender Antivirus has detected malware or other potentially unwanted software.', ['Name=ThreatName', 'ID=ThreatID', 'Severity=SeverityName', 'Category=CategoryName', 'Path=Path', 'Detection Source=SourceName', 'User=User', 'Process Name=ProcessName']],
    avAction: [WD, 1117, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus has taken action to protect this machine from malware or other potentially unwanted software.', ['Name=ThreatName', 'Severity=SeverityName', 'Path=Path', 'Action=ActionName']],
    avScanStart: [WD, 1000, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus scan has started.', ['Scan Type=ScanType', 'User=User']],
    avScanEnd: [WD, 1001, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus scan has finished.', ['Scan Type=ScanType', 'Scan Time=Duration']],
    avSig: [WD, 2000, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus security intelligence version updated.', ['Current security intelligence Version=Current', 'Previous security intelligence Version=Previous']],
    avRtOff: [WD, 5001, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus Real-time Protection scanning for malware and other potentially unwanted software was disabled.', []],
    avRtOn: [WD, 5000, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus Real-time Protection scanning for malware and other potentially unwanted software was enabled.', []],
    avConfig: [WD, 5007, DEFP, 'Information', 'None', 'Microsoft Defender Antivirus Configuration has changed. If this is an unexpected event you should review the settings as this may be the result of malware.', ['Old value=Old', 'New value=New']],
    avTamper: [WD, 5013, DEFP, 'Information', 'None', 'Tamper Protection blocked a change to Microsoft Defender Antivirus.', ['Value=Value']],
    taskReg: [TS, 106, 'Microsoft-Windows-TaskScheduler', 'Information', 'Task registered', 'User "{User}" registered Task Scheduler task "{TaskName}"', []],
    taskUpd: [TS, 140, 'Microsoft-Windows-TaskScheduler', 'Information', 'Task registration updated', 'User "{User}" updated Task Scheduler task "{TaskName}"', []],
    taskGone: [TS, 141, 'Microsoft-Windows-TaskScheduler', 'Information', 'Task registration deleted', 'User "{User}" deleted Task Scheduler task "{TaskName}"', []],
    taskRun: [TS, 200, 'Microsoft-Windows-TaskScheduler', 'Information', 'Action started', 'Task Scheduler launched action "{Action}" in instance "{Instance}" of task "{TaskName}".', []],
    taskDone: [TS, 201, 'Microsoft-Windows-TaskScheduler', 'Information', 'Action completed', 'Task Scheduler successfully completed task "{TaskName}" , instance "{Instance}" , action "{Action}" with return code 0.', []],
    fwAdd: [FW, 2097, 'Microsoft-Windows-Windows Firewall With Advanced Security', 'Information', 'None', 'A rule has been added to the Windows Defender Firewall exception list.', ['Rule Name=RuleName', 'Direction=Direction', 'Action=Action', 'Local Ports=LocalPorts', 'Remote Addresses=RemoteAddresses', 'Modifying Application=ModifyingApplication']],
    fwDel: [FW, 2052, 'Microsoft-Windows-Windows Firewall With Advanced Security', 'Information', 'None', 'A rule has been deleted in the Windows Defender Firewall exception list.', ['Rule Name=RuleName', 'Modifying Application=ModifyingApplication']],
    fwState: [FW, 2003, 'Microsoft-Windows-Windows Firewall With Advanced Security', 'Information', 'None', 'A Windows Defender Firewall setting in the {Profile} profile has changed.', ['New Setting=Setting', 'Value=Value', 'Modifying Application=ModifyingApplication']],
    rdpOn: [RDP, 21, 'Microsoft-Windows-TerminalServices-LocalSessionManager', 'Information', 'None', 'Remote Desktop Services: Session logon succeeded:', ['User=User', 'Session ID=SessionID', 'Source Network Address=Address']],
    rdpOff: [RDP, 23, 'Microsoft-Windows-TerminalServices-LocalSessionManager', 'Information', 'None', 'Remote Desktop Services: Session logoff succeeded:', ['User=User', 'Session ID=SessionID']],
    wmiPersist: [WMI, 5861, 'Microsoft-Windows-WMI-Activity', 'Information', 'None', 'Namespace = //./root/subscription; Eventfilter = {Filter}; Consumer = {Consumer}; PossibleCause = {Cause}', []]
  };

  let seq = 0;
  class EventLog {
    constructor(host) { this.host = host; this.ch = {}; for (const c of Object.values(CH)) this.ch[c] = []; this.rec = {}; this.enabled = true; this.max = 1500; }
    /** Append by template key. opts: {t:Date, _mal:artifactId, tid} (ground truth is hidden from the UI) */
    log(key, data = {}, opts = {}) {
      const tp = T[key]; if (!tp) throw new Error('Unknown event template ' + key);
      const [channel, id, provider, level, task, head, layout] = tp;
      if (!this.enabled && channel !== SYS) return null;
      const t = opts.t || this.host.world.now();
      if (channel === SM && !data.UtcTime) data = Object.assign({ UtcTime: B.U.iso(t) }, data);
      this.rec[channel] = (this.rec[channel] || 41200 + (channel.length * 977) % 9000) + 1;
      const e = { uid: ++seq, rec: this.rec[channel], t, channel, id, provider, level, task, computer: this.host.fqdn, user: data._user || (channel === SM ? 'SYSTEM' : 'N/A'), data, key, head, layout, _mal: opts._mal || null, _tid: opts.tid || null };
      const a = this.ch[channel]; a.push(e); if (a.length > this.max) a.splice(0, 200);
      if (!opts.t) this.host.world.em.emit('event', { host: this.host, e });
      return e;
    }
    /** Full text the way Event Viewer's General tab shows it. */
    static message(e) {
      const v = k => e.data[k] === undefined || e.data[k] === '' ? '-' : e.data[k];
      let s = e.head.replace(/\{(\w+)\}/g, (_, k) => v(k));
      if (e.layout.length) {
        const sm = e.channel === SM; s += sm ? '' : '\n';
        for (const l of e.layout) {
          if (l[0] === '#') { s += (s.endsWith('\n') ? '' : '\n') + '\n' + l.slice(1) + ':'; continue; }
          if (l[0] === '=') { s += '\n' + v(l.slice(1)) + '\n'; continue; }
          const i = l.indexOf('='); const lab = i < 0 ? l : l.slice(0, i), k = i < 0 ? l : l.slice(i + 1);
          if (sm) { if (e.data[k] !== undefined) s += '\n' + lab + ': ' + v(k); } else s += '\n\t' + lab + ':' + (lab.length < 16 ? '\t\t' : '\t') + v(k);
        }
      }
      return s;
    }
    static xml(e) {
      const x = B.U.esc; return `<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">\n  <System>\n    <Provider Name="${x(e.provider)}" />\n    <EventID>${e.id}</EventID>\n    <Level>${{ Critical: 1, Error: 2, Warning: 3, Information: 4 }[e.level]}</Level>\n    <TimeCreated SystemTime="${e.t.toISOString()}" />\n    <EventRecordID>${e.rec}</EventRecordID>\n    <Channel>${x(e.channel)}</Channel>\n    <Computer>${x(e.computer)}</Computer>\n  </System>\n  <EventData>\n${Object.entries(e.data).filter(([k]) => k[0] !== '_').map(([k, v]) => `    <Data Name="${x(k)}">${x(v)}</Data>`).join('\n')}\n  </EventData>\n</Event>`;
    }
    channel(c) { return this.ch[c] || []; }
    all() { return [].concat(...Object.values(this.ch)).sort((a, b) => a.t - b.t || a.uid - b.uid); }
    clear(c) { const n = this.ch[c].length; this.ch[c] = []; return n; }
  }
  EventLog.CH = CH; EventLog.T = T; B.EventLog = EventLog;
})(typeof globalThis !== 'undefined' ? globalThis : window);
