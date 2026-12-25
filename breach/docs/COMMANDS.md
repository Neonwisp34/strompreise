# BREACH — every command the attacker can type

Two kinds of thing live in the terminal.

- **Real** = a genuine, documented Windows/admin command. Same name and syntax as the real world. These are the "dual-use" commands admins type every day; learning them is the point.
- **Changed name** = an invented tool name. The **technique and the order of steps are real** (with the real MITRE ATT&CK ID), but the name is made up on purpose so nothing here is a working offensive command you could paste into a real machine.

Everything runs only inside the game. `man <name>` repeats this in-game; `todo` lists what you can do right now.

---

## Real Windows commands

These keep their real names because they're ordinary admin tools.

| Command | What it does | Why it's named that | ATT&CK |
|---|---|---|---|
| `whoami /all` | Shows the account you're running as, its groups and rights | "who am I" + `/all` for the full picture | T1033 |
| `systeminfo` | Windows build + installed updates (spot what's missing to exploit) | "system info" | T1082 |
| `Get-MpComputerStatus` | State of Microsoft Defender | **M**icrosoft **p**rotection status (PowerShell verb-noun) | T1518.001 |
| `net view` | Lists machines, or one machine's shared folders | the `net` family + "view" | T1135 / T1018 |
| `nltest /dclist:<domain>` | Lists the domain controllers | **n**et **l**ogon **test** (a real MS tool) | T1018 / T1482 |
| `net group "Domain Admins" /domain` | Shows/changes members of a domain group | `net` + "group" | T1069.002 |
| `net user <name> /random /add` | Shows or creates accounts | `net` + "user" | T1087 / T1136.001 |
| `net localgroup Administrators <name> /add` | Adds an account to a local group | `net` + "localgroup" | T1098 |
| `net stop <service>` | Stops a running service | `net` + "stop" | T1489 |
| `reg add HKCU\…\Run …` | Writes a registry value that runs at logon | `reg` = registry, `add` = write | T1547.001 |
| `schtasks /create /tn … /tr … /sc minute /mo 5` | Creates a scheduled task | **sch**eduled **tasks** | T1053.005 |
| `sc create <name> binPath= "…" start= auto` | Creates a Windows service (needs admin) | **s**ervice **c**ontrol | T1543.003 |
| `attrib +h +s "<file>"` | Hides a file (hidden + system) | "attributes" | T1564.001 |
| `del <file>` | Deletes a file | "delete" | T1070.004 |
| `findstr /s /i password *.txt *.ps1` | Searches files for a word | "find string" | T1552.001 |
| `robocopy <from> <to> /E` | Copies whole folders | **robo**ust file **copy** | T1039 / T1074 |
| `Enter-PSSession -ComputerName … -Credential …` | Opens PowerShell on another machine | PowerShell verb-noun; "PSSession" = PowerShell session | T1021.006 |
| `mstsc /v:<machine>` | Remote Desktop to another machine | **M**icro**s**oft **T**erminal **S**ervices **C**lient | T1021.001 |
| `tasklist /v`, `netstat -ano`, `arp -a`, `ipconfig`, `dir`, `type` | Look around: processes, connections, neighbours, network, files | all real Windows names | T1057 / T1049 / T1018 / T1016 |

---

## Made-up tools (real technique, invented name)

Names are deliberately harmless, memorable words — nothing a real tool is actually called.

### Get in
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `paperboat` | Your phishing desk: pick a person, a story and a sender, then send the lure | a paper boat = flimsy bait that floats in | Spearphishing Attachment **T1566.001** |
| `passalong` | Phishes a colleague from a mailbox you already hold | "pass it along" internally | Internal Spearphishing **T1534** |
| `sidegate` | Pokes a public web server until it runs your request | a side gate = a way in that isn't the front door | Exploit Public-Facing App **T1190** |
| `softrain` | Tries one common password against many accounts | a soft rain = one gentle drop on each, so nothing locks | Password Spraying **T1110.003** |
| `frontlatch` | Signs in from outside with a stolen password, like staff at home | the front latch opened with a borrowed key | External Remote Services **T1133** |
| `doorbell` | Spams MFA approval prompts until someone taps "yes" | ringing the doorbell until they answer | MFA Request Generation **T1621** |
| `crateswap` | Hides your code inside a supplier's software update | swapping the contents of a shipping crate | Supply Chain Compromise **T1195.002** |
| `helpbeam` | Installs a legit-looking remote-support app for quiet access | a fake "support beam" product name | Remote Access Software **T1219** |

### Look around
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `doorstep` | Scans the same ports on every machine | knocking on every doorstep | Network Service Discovery **T1046** |

*(The rest of recon uses the real commands above.)*

### Steal credentials
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `tinlantern` | Reads signed-in passwords out of memory (LSASS) | a little lantern peeking into a dark room | LSASS Memory **T1003.001** |
| `drawerkey` | Copies the local account store (SAM) | the key to the drawer of local accounts | Security Account Manager **T1003.002** |
| `jamjar` | Opens the browser's saved-password store | passwords kept in a jam jar | Credentials from Browsers **T1555.003** |
| `roastmarten` | Requests service-account tickets and cracks them offline | "roast" from **Kerberoast**; a marten is a sneaky critter | Kerberoasting **T1558.003** |
| `leakymemo` | Flips a setting so Windows keeps readable passwords in memory | a memo that leaks what it shouldn't | Modify Registry (WDigest) **T1112** |
| `understudy` | Pretends to be a second domain controller and asks for every password | an understudy stands in for the real actor | DCSync **T1003.006** |
| `photobooth` | Copies the whole Active Directory database from the controller | takes a frozen "snapshot" | NTDS **T1003.003** |

### Move to other machines
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `parcelpush` | Copies your implant to another machine and runs it as a service | pushing a parcel onto the next desk | SMB / Admin Shares **T1021.002** |
| `farbell` | Asks another machine's management service to launch your implant | ringing a bell far away | WMI Execution **T1047** |
| `crowfoot` | Uses an unpatched file-sharing hole — no password needed | a crowbar's foot, prying a door | Exploitation of Remote Services **T1210** |

*(`Enter-PSSession` and `mstsc` above are the real way to move with a stolen password.)*

### Get admin / SYSTEM
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `velvetrope` | Slips an admin program past the "allow changes?" prompt | walking past the velvet rope unchecked | Bypass UAC **T1548.002** |
| `stepladder` | Uses a missing update to climb to SYSTEM | a ladder up to the top | Exploit for Priv-Esc **T1068** |
| `badgeswap` | Borrows the identity (token) of a SYSTEM service | swapping ID badges | Token Impersonation **T1134.001** |
| `strayegg` | Drops a library where a privileged program will load it | a cuckoo's stray egg in another's nest | DLL Search-Order Hijack **T1574.001** |

### Stay in (persistence)
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `dripclock` | Builds a timer inside Windows' management database (3 parts) | a clock that drips on a schedule | WMI Event Subscription **T1546.003** |
| `bananapeel` | Names your implant as a program's "debugger" so it runs on launch | the trap underfoot when they open an app | IFEO Injection **T1546.012** |
| `fiveshift` | Swaps the lock-screen Sticky Keys helper for a shell | five taps of **Shift** | Accessibility Features **T1546.008** |
| `backroom` | Leaves an order-taking page on a web server | a hidden back room | Web Shell **T1505.003** |
| `secondwind` | Pulls a second implant onto the machine | a backup that gets back up | Ingress Tool Transfer **T1105** |
| `backlane` | Moves your session to another of your servers | slipping down a back lane | Fallback Channels **T1008** |

*(`reg add …Run`, `schtasks`, `sc create` above are the real persistence commands.)*

### Hide / evade
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `nightcap` | Makes the antivirus look away | puts the guard to sleep | Impair Defenses **T1685** |
| `mopbucket` | Empties the event logs | mopping up the mess | Clear Event Logs **T1685.005** |
| `hushpen` | Stops a machine writing logs at all | a pen that writes nothing; "hush" | Disable Event Logging **T1685.001** |
| `loosehinge` | Changes the firewall in your favour | a hinge left loose | Modify System Firewall **T1686.003** |
| `hermitcrab` | Moves your implant into another process | a hermit crab wearing another's shell | Process Injection **T1055.012 / .001** |
| `oldclock` | Backdates your files so they blend in | turning the clock back | Timestomp **T1070.006** |

*(`attrib` hides files and `del` removes tools — real, above.)*

### Collect & steal data
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `letterknife` | Copies a whole mailbox | a letter knife opening the post | Local Email Collection **T1114.001** |
| `tinbox` | Packs the loot into one encrypted archive | loot in a locked tin box | Archive via Utility **T1560.001** |
| `slowboat` | Sends the archive out over your existing channel | "a slow boat home" | Exfil Over C2 **T1041** |
| `skylift` | Uploads the archive to cloud storage | lifting it into the sky/cloud | Exfil to Cloud Storage **T1567.002** |
| `oldpipe` | Sends it out over old, unencrypted file transfer | an old pipe leaking out | Exfil Over Unencrypted Protocol **T1048.003** |

*(`robocopy` stages the files first — real, above.)*

### Destroy
| Tool | What it does | Why that name | Real technique |
|---|---|---|---|
| `cellarflood` | Destroys the catalogue a backup server needs to restore | flooding the cellar where backups live | Inhibit System Recovery **T1490** |
| `noshade` | Removes the older file versions Windows keeps (shadow copies) | no more **shadow** copies | Inhibit System Recovery **T1490** |
| `breachcrypt` | The game's ransomware: scrambles (simulated) files, leaves a note | **breach** + en**crypt** | Data Encrypted for Impact **T1486** |
| `blankslate` | Overwrites a server — no ransom, no way back | wipes it to a blank slate | Data Destruction **T1485** |
| `gravelpit` | Runs a coin miner on someone else's power | digging in a gravel pit | Resource Hijacking **T1496.001** |

*(`net stop` kills a service and `net user … /active:no` locks accounts out — real, above.)*

---

Every ATT&CK ID links out from its lesson in-game (**Read this technique on MITRE ATT&CK**). The weaponised names stay invented on purpose: you learn what each attack is, why it works and how it's caught, without walking away with a command that runs on a real machine.
