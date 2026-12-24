/* Mail for Halden & Pryce: phishing campaign templates and the ordinary post they hide in.
   Everything is fictional. Phish: {kind, diff 0..1, dept, domain(attacker's), tells:[what gives it away]} on top of the world.mail shape.
   Running characters: Dayo hates merged cells, Lucia runs the cake rota, Tomas fights the printer on floor 2 ("Kevin"),
   Gwen writes one-line mails at dawn, Ren has a forklift called Brenda and a goose on dock 4. */
(function (G) {
  'use strict';
  const B = G.BREACH = G.BREACH || {};
  const PASS = { spf: 'pass', dkim: 'pass', dmarc: 'pass' }, FAIL = { spf: 'fail', dkim: 'none', dmarc: 'fail' }, SOFT = { spf: 'softfail', dkim: 'none', dmarc: 'fail' };
  const P = [], N = [];
  const phish = o => P.push(Object.assign({ attach: [], links: [], auth: PASS, tells: [] }, o));
  const att = (name, size, bad) => ({ name, size, bad }), link = (text, href, bad) => ({ text, href, bad });
  const MACRO = 'Macro-enabled document from outside', SCRIPT = 'Script file, not a document', DISGUISE = 'Double extension: this is a program', ISO = 'Disc image: its contents escape the Mark of the Web on older systems';

  /* ================================================= PHISH: attachments */
  phish({ kind: 'attachment', diff: 0.1, dept: 'Finance', domain: 'freightiine-billing.example', from: 'Freightline Billing <accounts@freightiine-billing.example>', subject: 'OVERDUE: Invoice 88213, final notice before service stop',
    body: 'Dear Customer,\n\nOur system show that invoice 88213 (EUR 4.812,60) is still not payed. Your access to Freightline TMS will be stopped TODAY at 17:00.\n\nPlease open the attached invoice. If you see a yellow bar, click "Enable Content" so that the amounts are calculated correct.\n\nKind regards\nAccounting Department\nFreightline Billing',
    attach: [att('Invoice_88213.docm', 84992, MACRO)], auth: FAIL, lookalike: 'freightiine-billing.example is not freightline.example', tells: ['The domain has a double i where the l should be', 'A deadline of today', 'It tells you to enable content'] });
  phish({ kind: 'attachment', diff: 0.15, dept: 'HR', domain: 'bewerbung-post.example', from: 'Jonas Keller <j.keller@bewerbung-post.example>', subject: 'Application: Warehouse Shift Lead (urgent, notice period ends)',
    body: 'Hello HR Team,\n\nplease find attached my CV for the position as shift lead. I have 11 years of experience with forklifts and people, in that order.\n\nThe file is protected for privacy reasons, the password is 1234.\n\nBest regards\nJonas Keller',
    attach: [att('CV_Jonas_Keller.pdf.exe', 412160, DISGUISE)], auth: SOFT, tells: ['A CV that ends in .exe is a very ambitious CV', 'Password in the same mail as the file'] });
  phish({ kind: 'attachment', diff: 0.3, dept: 'Finance', domain: 'halden-pryce.example', from: 'Gwen Pryce <g.pryce@halden-pryce.example>', replyTo: 'gwen.pryce.office@quickmail.example', subject: 'Payment today',
    body: 'Dayo,\n\nI am in meetings until 4 and cannot take calls. Please process the attached payment today, it relates to HARBOUR and is confidential, so do not discuss it with colleagues.\n\nConfirm when done.\n\nGwen',
    attach: [att('Payment_Instruction_HARBOUR.xlsm', 61440, MACRO)], auth: SOFT, lookalike: 'halden-pryce.example is not halden.example', tells: ['Wrong company domain', 'Replies go to a free mail address', 'Secrecy, urgency and "no calls" in one paragraph', 'Gwen has never written this many words'] });
  phish({ kind: 'attachment', diff: 0.35, dept: 'Operations', domain: 'basel-customs-desk.example', from: 'Customs Desk Basel <clearance@basel-customs-desk.example>', subject: 'Shipment HP-40771 held: missing declaration',
    body: 'Good morning,\n\nshipment HP-40771 (2 pallets, 640 kg) is held at Basel because form T1 is incomplete. Storage is charged at CHF 95 per started day.\n\nPlease complete the attached form and return it by 14:00.\n\nCustoms Desk Basel\nCounter hours 07:30 to 16:00',
    attach: [att('Declaration_HP-40771.hta', 28672, SCRIPT)], auth: PASS, tells: ['.hta is a program, not a form', 'First contact from this domain', 'The real customs broker writes in the portal'] });
  phish({ kind: 'attachment', diff: 0.45, dept: 'HR', domain: 'praxis-cert.example', from: 'Practice Dr. Aebi <praxis@praxis-cert.example>', subject: 'Certificate of incapacity, employee R. N.',
    body: 'Dear Ms Marchetti,\n\nattached you will find the certificate for your employee (initials R. N., for data protection reasons we do not write names in emails). Please open the file on a Windows computer.\n\nWith kind regards\nPractice Dr. Aebi',
    attach: [att('Certificate_RN.iso', 1310720, ISO)], auth: PASS, tells: ['Doctors do not send disc images', '"Open it on a Windows computer" is a system requirement, not a diagnosis'] });
  phish({ kind: 'attachment', diff: 0.55, dept: 'Finance', domain: 'nordpalett-group.example', from: 'Ingrid Solheim <i.solheim@nordpalett-group.example>', subject: 'RE: Pallet deposits Q3, corrected statement',
    body: 'Hi Dayo,\n\nyou were right, the credit for the 312 returned pallets was missing. Sorry about that. Corrected statement attached.\n\nThe sheet has our new calculation macro, so Excel may ask you once.\n\nHave a good Wednesday\nIngrid\n\n> On Tuesday, Dayo Okafor wrote:\n> Hi Ingrid, the deposit statement is short by 312 pallets. Also, please stop merging cells.',
    attach: [att('Deposit_Statement_Q3_corr.xlsm', 97280, MACRO)], auth: PASS, lookalike: 'The supplier writes from nordpalett.example, not nordpalett-group.example', tells: ['A real, stolen conversation with a new sender domain', 'The macro is announced in advance'] });
  phish({ kind: 'attachment', diff: 0.65, dept: 'IT', domain: 'coldstore-support.example', from: 'Coldstore Support <cases@coldstore-support.example>', subject: 'Case #55190: verification fails on set 2026-10-13',
    body: 'Hello Tomas,\n\nour telemetry shows a failed verification for DC-01_systemstate_2026-10-13. This is a known issue in agent 9.1 and is fixed with the attached hotfix. Run it on BK-01 with your admin account; no restart is needed.\n\nCase notes are in the archive.\n\nColdstore Support, second line',
    attach: [att('CS-hotfix-55190.zip', 2202009, 'Archive containing a program, sent by mail')], auth: PASS, lookalike: 'Coldstore writes from coldstore.example', tells: ['Vendors publish hotfixes in their portal, not by mail', 'It knows a file name that is only on BK-01, which is a second problem'] });

  /* ================================================= PHISH: links */
  phish({ kind: 'link', diff: 0.1, dept: 'any', domain: 'mail-quota-center.example', from: 'IT Helpdesk <no-reply@mail-quota-center.example>', subject: 'Your mailbox is 98% full!!!',
    body: 'Dear user,\n\nyour mailbox has reach the limit. To avoid the lost of messages, verify your account within 24 hours.\n\nThe IT Team',
    links: [link('Verify my mailbox', 'https://mail-quota-center.example/halden/login', 'External login page')], auth: FAIL, tells: ['Tomas has never used three exclamation marks', 'External domain for an internal service'] });
  phish({ kind: 'link', diff: 0.25, dept: 'Finance', domain: 'signlane-portal.example', from: 'Signature Service <notify@signlane-portal.example>', subject: 'G. Pryce has sent you a document to sign',
    body: 'Dayo Okafor,\n\nGwen Pryce has requested your signature:\n\n   Framework agreement carrier rates 2027.pdf\n\nThis request expires in 6 hours.',
    links: [link('Review document', 'https://signlane-portal.example/s/9f2c', 'Leads to a copy of your company\'s sign-in page')], auth: SOFT, tells: ['Not the signature service the company uses', 'Short expiry'] });
  phish({ kind: 'link', diff: 0.4, dept: 'HR', domain: 'halden-benefits.example', from: 'Benefits Portal <service@halden-benefits.example>', subject: 'Action needed: pension statement 2026 is ready',
    body: 'Dear Lucia,\n\nyour 2026 pension statement is ready. Sign in with your usual company account to read it.\n\nThe statement is available until 31 October.\n\nBenefits team',
    links: [link('halden.example/benefits', 'https://halden-benefits.example/sso', 'Text says halden.example, the target is another domain')], auth: PASS, lookalike: 'halden-benefits.example is not a Halden domain', tells: ['The link shows one address and goes to another', 'Lucia IS the benefits team'] });
  phish({ kind: 'link', diff: 0.5, dept: 'Operations', domain: 'track-hpl.example', from: 'Tracking Portal <alerts@track-hpl.example>', subject: 'Complaint with photos: HP-39985 damaged on delivery',
    body: 'Hello Ren,\n\nthe customer uploaded 7 photos of shipment HP-39985 and has rejected the delivery. Please comment within the day, otherwise the claim goes through automatically (EUR 11,400).\n\nPhotos and claim form in the portal.',
    links: [link('Open claim HP-39985', 'https://track-hpl.example/claims/39985', 'Look-alike of your own tracking portal')], auth: PASS, lookalike: 'The portal is tracking.halden.example', tells: ['Similar domain, registered this month', 'The number does not exist in the TMS'] });
  phish({ kind: 'link', diff: 0.7, dept: 'IT', domain: 'freightline-status.example', from: 'Freightline Status <status@freightline-status.example>', subject: 'API key rotation on 15 October, action for administrators',
    body: 'Hello,\n\nas announced in the release notes for 11.2, all API keys will be rotated on 15 October. Administrators please confirm the new key before 23:59 to avoid interruption of label printing.\n\nThank you\nFreightline Platform Team',
    links: [link('Confirm key', 'https://freightline-status.example/keys', 'Asks for the current key and an admin sign-in')], auth: PASS, lookalike: 'Freightline uses freightline.example', tells: ['A plausible date, a plausible reason, a domain that is slightly off', 'Rotation never requires the old key'] });
  phish({ kind: 'link', diff: 0.8, dept: 'Executive', domain: 'harbour-dataroom.example', from: 'Lenz & Partner <dataroom@harbour-dataroom.example>', subject: 'HARBOUR: updated term sheet in the data room',
    body: 'Dear Ms Pryce,\n\nthe revised term sheet (clause 7, earn-out) is in the data room. We suggest a short call on Thursday before it goes to the other side.\n\nKind regards\nM. Lenz',
    links: [link('Open data room', 'https://harbour-dataroom.example/enter', 'Sign-in page with a forwarded session')], auth: PASS, tells: ['The project name is internal, so something has leaked already', 'The law firm has its own domain and this is not it'] });

  /* ================================================= PHISH: ClickFix */
  phish({ kind: 'clickfix', diff: 0.25, dept: 'HR', domain: 'talent-documents.example', from: 'ApplicantShare <share@talent-documents.example>', subject: '3 candidates have shared documents with you',
    body: 'Hi Lucia,\n\nthree applicants for "Dispatcher, night shift" have shared their documents.\n\nIf the preview does not load, follow the short verification on the page.',
    links: [link('View documents', 'https://talent-documents.example/verify', 'Page asks you to paste a command into Run')], auth: PASS, tells: ['"Press Win+R, then Ctrl+V, then Enter" is not a CAPTCHA', 'The company\'s applicant tool is a different one'] });
  phish({ kind: 'clickfix', diff: 0.35, dept: 'Finance', domain: 'pdf-viewer-fix.example', from: 'E-Invoice Network <delivery@pdf-viewer-fix.example>', subject: 'E-invoice cannot be displayed (error 0x80070643)',
    body: 'An e-invoice was sent to you but could not be displayed on your device.\n\nRepair the viewer in three steps, it takes less than a minute.',
    links: [link('Repair viewer', 'https://pdf-viewer-fix.example/steps', 'Page asks you to paste a command into Run')], auth: SOFT, tells: ['A website cannot repair your computer', 'Error codes in a subject line are decoration'] });
  phish({ kind: 'clickfix', diff: 0.5, dept: 'Operations', domain: 'carrier-timeslots.example', from: 'Ramp Booking <noreply@carrier-timeslots.example>', subject: 'Time slot 14:30 not confirmed, dock 4',
    body: 'Ren,\n\nyour slot today at 14:30, dock 4, could not be confirmed because the browser check failed. Please repeat the check so that the driver is not sent away.',
    links: [link('Repeat browser check', 'https://carrier-timeslots.example/check', 'Page asks you to paste a command into Run')], auth: PASS, tells: ['The booking tool is part of the TMS', 'Dock 4 is closed. There is a goose'] });
  phish({ kind: 'clickfix', diff: 0.6, dept: 'IT', domain: 'driver-hub.example', from: 'InkFleet Support <tickets@driver-hub.example>', subject: 'Re: Floor 2 printer offline, ticket 7741',
    body: 'Hello Tomas,\n\nwe have reproduced the fault with your model. The page below shows the command that clears the stuck driver. Paste it into an elevated terminal and the queue will start again.\n\nInkFleet Support',
    links: [link('Driver reset for model C-450', 'https://driver-hub.example/c450', 'Asks for a pasted command with admin rights')], auth: PASS, tells: ['Tomas never opened a ticket. Kevin is a private matter', 'Pasting vendor commands blind is how vendors become ex-vendors'] });

  /* ================================================= PHISH: MFA */
  phish({ kind: 'mfa', diff: 0.3, dept: 'Executive', domain: 'halden-security.example', from: 'IT Security <security@halden-security.example>', subject: 'You will receive several sign-in requests, please approve',
    body: 'Dear Ms Pryce,\n\nwe are migrating the authenticator tonight. You will receive several requests on your phone. Please approve one of them so that your account is transferred.\n\nIT Security',
    auth: SOFT, lookalike: 'halden-security.example is not a Halden domain', tells: ['IT never asks you to approve a request you did not start', 'External domain'] });
  phish({ kind: 'mfa', diff: 0.5, dept: 'IT', domain: 'mfa-sync.example', from: 'Authenticator Service <notice@mfa-sync.example>', subject: 'Unusual number of requests: how to stop them',
    body: 'Hello,\n\nwe noticed an unusual number of requests to your device. To stop them, approve the next request once and then select "This was me".\n\nThe service resets itself afterwards.',
    auth: PASS, tells: ['Approving is the opposite of stopping', 'The sender knows about the requests because the sender sends them'] });
  phish({ kind: 'mfa', diff: 0.65, dept: 'Finance', domain: 'halden-helpdesk.example', from: 'Tomas Brandt <t.brandt@halden-helpdesk.example>', subject: 'quick thing',
    body: 'hi dayo, moving your account to the new vpn now, your phone will buzz. approve it, takes 2 sec.\n\nt.',
    auth: PASS, lookalike: 'halden-helpdesk.example is not halden.example', tells: ['The tone is right, the domain is not', 'Tomas announces nothing. Tomas simply reboots things'] });

  /* ================================================= PHISH: internal (from a stolen mailbox) */
  phish({ kind: 'internal', diff: 0.6, dept: 'Finance', domain: null, from: 'Lucia Marchetti <l.marchetti@halden.example>', subject: 'Bonus list, please check your line',
    body: 'Hi Dayo,\n\ncould you check your department\'s lines before it goes to Gwen? You need to enable editing AND content, the sheet pulls numbers from payroll.\n\nThanks!\nLucia',
    attach: [att('Bonus_2026_Finance.xlsm', 118784, MACRO)], auth: PASS, tells: ['Real sender, passes every check: only the content is wrong', 'Lucia signs every mail with something about cake'] });
  phish({ kind: 'internal', diff: 0.7, dept: 'IT', domain: null, from: 'Dayo Okafor <d.okafor@halden.example>', subject: 'macro does not work again',
    body: 'Hi Tomas,\n\nthe rate card macro crashes on my side. Can you try it on yours? You have to run it as admin.\n\nDayo',
    attach: [att('RateCard_Tool_v9.xlsm', 204800, MACRO)], auth: PASS, tells: ['"Run it as admin" is what the attacker needs, not Dayo', 'Dayo would have written three paragraphs about version control'] });
  phish({ kind: 'internal', diff: 0.8, dept: 'HR', domain: null, from: 'Ren Nakamura <r.nakamura@halden.example>', subject: 'Accident report dock 4',
    body: 'Lucia,\n\nincident with the goose, minor injury (mine). Report attached, please file it today for the insurance.\n\nRen',
    attach: [att('Accident_Report_Dock4.docm', 73728, MACRO)], auth: PASS, tells: ['Terribly believable', 'A report template that suddenly needs macros'] });
  phish({ kind: 'internal', diff: 0.9, dept: 'IT', domain: null, from: 'Gwen Pryce <g.pryce@halden.example>', subject: 'laptop',
    body: 'slow again. fix enclosed from the hotel it guy. run it for me please\n\ng',
    attach: [att('SpeedFix.zip', 1887436, 'Archive containing a program')], auth: PASS, tells: ['Exactly her style, which is the problem', 'Hotel IT guys do not write software'] });

  /* ================================================= BENIGN */
  const H = '@halden.example', Y = 'analyst' + H, ALL = 'all-staff' + H;
  const mail = (from, to, subject, body, o) => N.push(Object.assign({ from, to, subject, body, attach: [], links: [], auth: PASS }, o));
  const DAYO = 'Dayo Okafor <d.okafor' + H + '>', LUCIA = 'Lucia Marchetti <l.marchetti' + H + '>', TOMAS = 'Tomas Brandt <t.brandt' + H + '>', GWEN = 'Gwen Pryce <g.pryce' + H + '>', REN = 'Ren Nakamura <r.nakamura' + H + '>';

  mail(LUCIA, ALL, 'Cake rota, week 42', 'Good morning everyone!\n\nWednesday is Ren. Ren, a pallet of biscuits past its date is not cake. We have been over this.\n\nThursday: Dayo. Friday: Tomas (please not a "raspberry pie" that turns out to be a computer again).\n\nWarmly\nLucia');
  mail(TOMAS, ALL, 'Kevin', 'The printer on floor 2 is offline. It has not been turned off, it has not been unplugged, it has simply decided.\n\nUse floor 1. Do not press the green button. I know what happens when you press the green button.\n\nT.');
  mail(TOMAS, ALL, 'Re: Kevin', 'Somebody pressed the green button.\n\nT.');
  mail(DAYO, Y, 'Merged cells', 'Hello,\n\nis there a way to detect merged cells across the file share and alert on them? I would classify it as a security incident. Severity: high.\n\nDayo');
  mail(REN, ALL, 'Dock 4 closed', 'Dock 4 stays closed until further notice. The goose has laid eggs behind the ramp and the vet says we may not move her.\n\nTrucks to dock 5. Do not make eye contact.\n\nRen');
  mail(REN, ALL, 'Brenda', 'Brenda is back from inspection with a new hydraulic pump. She is lifting 2.5 t again.\n\nFor new colleagues: Brenda is a forklift.\n\nRen');
  mail(GWEN, Y, 'security', 'are we secure\n\ng');
  mail(GWEN, Y, 're: security', 'board asks the same. a yes would be nice\n\ng');
  mail(GWEN, ALL, 'October', 'best september in 11 years. thank you. cake is on me friday\n\ng');
  mail(LUCIA, ALL, 'Re: October', 'What Gwen means is that she will pay. The baking is still on the rota. Tomas, that is you.\n\nLucia');
  mail(TOMAS, Y, 'Handover', 'You have the console today. Notes:\n\n1. The inventory tool runs at 9:30 and looks scary. It is not.\n2. Backups verified at 6:00, all green.\n3. I use PowerShell on servers. Please do not isolate me. Again.\n\nT.');
  mail(TOMAS, Y, 'My admin session', 'I left an admin session open on WS-IT-03 because I am in the middle of something. Yes, I know. I wrote the policy.\n\nT.');
  mail(TOMAS, ALL, 'Password policy', 'A password must have 14 characters. "Halden2026!Halden2026!" has 22 and is still not a good password. You know who you are. All nine of you.\n\nT.');
  mail(DAYO, 'g.pryce' + H, 'Month end', 'Gwen,\n\nmonth end is closed. All accounts reconciled except for one item of 14.20, described as "goose feed". I await an explanation from Operations.\n\nDayo');
  mail(REN, 'd.okafor' + H, 'Re: Month end', 'Dayo,\n\n14.20 is feed for the goose. If she is fed, she does not bite. A bitten driver costs 340 per day. I consider this hedging.\n\nRen');
  mail(DAYO, 'r.nakamura' + H, 'Re: Re: Month end', 'Approved. Please use the correct cost centre next time. There now is one.\n\nDayo');
  mail(LUCIA, ALL, 'Fire drill on Thursday', 'Dear all,\n\non Thursday at 10:30 there is a fire drill. Please leave the building by the marked routes. Ren, the forklift is not a marked route.\n\nWarmly\nLucia');
  mail(LUCIA, Y, 'Your onboarding, last item', 'Hi!\n\nthe only thing missing in your file is a photo and your cake preference. The second one is mandatory.\n\nWarmly\nLucia');
  mail(LUCIA, ALL, 'Lost property', 'Found in the canteen: one grey scarf, one phone charger, one labelled key ("NOT THE SERVER ROOM"). Please collect from my desk. Tomas, I assume the key is yours.\n\nLucia');
  mail('Freightline Service <service@freightline.example>', ALL, 'Planned maintenance on Sunday, 02:00 to 04:00', 'Dear customers,\n\non Sunday between 02:00 and 04:00 the Freightline TMS will be unavailable. No action is needed.\n\nYour Freightline team', { links: [link('Status page', 'https://status.freightline.example')] });
  mail('Freightline Billing <billing@freightline.example>', 'd.okafor' + H, 'Invoice 88197', 'Dear Mr Okafor,\n\nplease find attached invoice 88197 for September. Payable within 30 days.\n\nKind regards\nFreightline Software GmbH', { attach: [att('Invoice_88197.pdf', 118234)] });
  mail('Ingrid Solheim <i.solheim@nordpalett.example>', 'd.okafor' + H, 'Pallet deposits Q3', 'Hi Dayo,\n\nthe deposit statement for Q3 is attached. I took the merged cells out. Mostly.\n\nBest\nIngrid', { attach: [att('Deposit_Statement_Q3.xlsx', 44210)] });
  mail('Coldstore <reports@coldstore.example>', 't.brandt' + H, 'Backup report 13 October: 5 of 5 sets OK', 'FS-01 incremental: OK\nDC-01 system state: OK\nWEB-01: OK (unchanged)\nVerification: OK\n\nNext run: today 22:00');
  mail('Bastion XDR <digest@bastion-xdr.example>', Y, 'Weekly digest: 3 alerts, 0 incidents', 'Last week your sensors processed 41.2 million events.\n\nThree alerts were closed as harmless. All three were Tomas.', { links: [link('Open the console', 'https://console.bastion-xdr.example')] });
  mail('Newsdesk Logistics <daily@newsdesk.example>', ALL, 'Diesel down 2%, Rhine up 40 cm', 'Today in logistics: the Rhine is navigable again, diesel is slightly cheaper and a container ship is stuck somewhere, as is tradition.', { links: [link('Read more', 'https://www.newsdesk.example/today')] });
  mail('Customs broker Linder & Frey <import@linderfrey.example>', 'r.nakamura' + H, 'HP-40702 cleared', 'Good morning,\n\nHP-40702 has been cleared and can be collected from 11:00.\n\nLinder & Frey', { attach: [att('Clearance_HP-40702.pdf', 91338)] });
  mail('Canteen Rheinblick <menu@rheinblick.example>', ALL, 'Menu for week 42', 'Wednesday: lentil curry\nThursday: schnitzel (veal or celery)\nFriday: "Chef\'s surprise". The surprise is fish.');
  mail(TOMAS, ALL, 'Reminder: update restart tonight', 'Workstations restart at 20:00 for updates. Save your work. "I had 40 tabs open" is not a ticket.\n\nT.');
  mail(DAYO, ALL, 'Expense reports', 'Expense reports are due on Friday. Please use the template. Not last year\'s template. Not your own template. The template.\n\nDayo', { attach: [att('Expense_Template_2026.xlsx', 28344)] });
  mail(REN, Y, 'camera at the ramp', 'Hi,\n\nthe camera at dock 4 shows a goose for 23 hours a day. Is that a security event? If yes, she has been at it since Monday.\n\nRen');
  mail(REN, 't.brandt' + H, 'scanner', 'Scanner 7 shows Chinese characters since this morning. It still scans. I have named it Marco.\n\nRen');
  mail(TOMAS, 'r.nakamura' + H, 'Re: scanner', 'Language setting. Hold F2 for five seconds. Goodbye Marco.\n\nT.');
  mail(REN, 't.brandt' + H, 'Re: Re: scanner', 'We have decided to keep Marco.\n\nRen');
  mail(LUCIA, 'd.okafor' + H, 'Your holiday request', 'Hi Dayo,\n\napproved! 27 October to 2 November. Please hand over the invoice run to someone, and please do not take a laptop along. I will check.\n\nWarmly\nLucia');
  mail(LUCIA, ALL, 'New colleague in dispatch', 'On 1 November Noor Haddad starts in dispatch. Please give her a warm welcome and do not show her the goose on the first day.\n\nWarmly\nLucia');
  mail(GWEN, 'd.okafor' + H, 'rate cards', 'where are the 2027 rate cards\n\ng');
  mail(DAYO, 'g.pryce' + H, 'Re: rate cards', 'Gwen,\n\nFinance share, Customer_Rate_Cards_2026.xlsx, sheet "2027 DRAFT". Please do not download it to your desktop again. There are now eleven versions and one of them is on an iPad.\n\nDayo', { links: [link('\\\\FS-01\\Finance', 'file://FS-01/Finance')] });
  mail('Halden IT Ticketing <tickets' + H + '>', Y, 'Ticket 7702 closed: "computer makes noise"', 'Solution: it was a wasp.\n\nClosed by: t.brandt');
  mail('Halden IT Ticketing <tickets' + H + '>', 't.brandt' + H, 'New ticket 7738: "the internet is slow"', 'Reported by: g.pryce\nPriority: set by requester to "yes"');
  mail('Routefinder <service@routefinder.example>', 'r.nakamura' + H, 'Roadworks on the A3 until 28 October', 'Your saved routes are affected by roadworks between junctions 5 and 7. Expected delay: 12 minutes.', { links: [link('Show alternative', 'https://maps.routefinder.example/a3')] });
  mail('Helvar Insurance <service@helvar-insurance.example>', 'l.marchetti' + H, 'Your question: animal-related injuries on company premises', 'Dear Ms Marchetti,\n\nthank you for your question. Bites by wild birds are covered. We would, however, be interested in the background.\n\nKind regards');
  mail(DAYO, Y, 'Invoice from a new supplier', 'Hi,\n\nI got an invoice from a supplier I know, but the bank details have changed. I called them, using the number from the old invoice, and it is correct: they really have a new bank.\n\nJust so you know that I do listen.\n\nDayo');
  mail(TOMAS, Y, 'vulnerability scan', 'I am running the monthly scan from WS-IT-03 at some point today. If something knocks on every port, it is me. If something knocks on every port twice, it is not me.\n\nT.');
  mail('Cantonal Veterinary Office <office@veterinary.example>', 'r.nakamura' + H, 'Greylag goose, your report of Monday', 'Dear R. Nakamura,\n\nthe animal is breeding and protected. Expected duration: 28 days. Please do not give it a name, this makes the later relocation harder.');
  mail(REN, ALL, 'Name for the goose', 'The vote is over. Her name is Geraldine. 41 votes, one abstention (Dayo, on principle).\n\nRen');
  mail(TOMAS, ALL, 'Phishing test results', 'Last month 6 of 74 people clicked the test mail. That is better than last year. One person replied and wished me a nice day. One person paid.\n\nT.');
  mail(LUCIA, Y, 'Suspicious mail?', 'Hi,\n\nI got a message saying that my mailbox is full. It is full, but I still did not click. Do I get a sticker?\n\nWarmly\nLucia');
  mail('Office Supply Direct <orders@office-supply.example>', 'l.marchetti' + H, 'Order 20331 has shipped', 'Your order (1 x whiteboard, 2 x stapler, 40 x sticker "I did not click") has left our warehouse.');

  /* ================================================= player actions, seeding */
  const E = B.Emails = { phish: P, benign: N };
  /** Put a believable amount of old post into the mailboxes before the shift starts. Skips if something else already did. */
  /* Templates in the attacker's own format (js/attack/attacker.js, B.Phish.fill): `v` is the lure variant, {first} {full} {ref} {ship} {link} are filled in,
     and the sender's domain comes from the attacker's infrastructure. They fit any employee, because the attacker picks the person. */
  const L = (v, diff, name, box, subject, body, o) => Object.assign({ v, kind: v === 'clickfix' ? 'clickfix' : v === 'link' || v === 'harvest' ? 'link' : 'attachment', diff, dept: 'any', live: true, name, box, subject, body, from: `${name} <${box}@{domain}>` }, o);
  E.phish.push(
    L('macro', 0.1, 'Freightline Billing', 'accounts', 'OVERDUE: Invoice {ref}, final notice before service stop', 'Dear Customer,\n\nOur system show that invoice {ref} is still not payed. Your access will be stopped TODAY at 17:00.\n\nPlease open the attached invoice. If you see a yellow bar, click "Enable Content" so that the amounts are calculated correct.\n\nKind regards\nAccounting Department', { attach: ['Invoice_{ref}.docm'] }),
    L('macro', 0.35, 'Ingrid Solheim', 'i.solheim', 'RE: Pallet deposits Q3, corrected statement', 'Hi {first},\n\nyou were right, the credit for the 312 returned pallets was missing. Sorry about that. Corrected statement attached.\n\nThe sheet has our new calculation macro, so Excel may ask you once.\n\nHave a good Wednesday\nIngrid\n\n> On Tuesday you wrote:\n> The deposit statement is short by 312 pallets. Also, please stop merging cells.', { attach: ['Deposit_Statement_Q3_corr.xlsm'] }),
    L('macro', 0.25, 'Gwen Pryce', 'g.pryce', 'Before 4 please', '{first},\n\nI am in meetings until 4 and cannot take calls. Please check the attached figures today. It relates to HARBOUR and is confidential, so do not discuss it with colleagues.\n\nIf the page is blurred, enable content.\n\nGwen', { attach: ['Figures_HARBOUR.xlsm', 'HARBOUR_{ref}.docm'] }),
    L('macro', 0.3, 'Tender Desk', 'tender', 'Request for quotation: 14 pallets Basel to Rotterdam', 'Hello {first},\n\nplease find our request for quotation attached. Volumes and pickup windows are in the table, which only shows once you enable content.\n\nWe decide this afternoon.\n\nTender Desk', { attach: ['RFQ_{ref}.docm'] }),
    L('exe', 0.12, 'Jonas Keller', 'j.keller', 'Application: Warehouse Shift Lead (urgent, notice period ends)', 'Hello {first},\n\nI was told you are the right person. Please find attached my CV for the position as shift lead. I have 11 years of experience with forklifts and people, in that order.\n\nBest regards\nJonas Keller', { attach: ['CV_Jonas_Keller.pdf.exe'] }),
    L('exe', 0.1, 'Parcel Desk', 'dispatch', 'Delivery {ship} could not be completed', 'Dear {first},\n\na delivery addressed to you is held at our depot. Open the attached label to choose a new date. After 24 hours it goes back to the sender.\n\nParcel Desk', { attach: ['Label_{ship}.pdf.exe', 'Delivery_note_{ref}.pdf.exe'] }),
    L('exe', 0.2, 'Parking Enforcement', 'notice', 'Photo of your vehicle, reference {ref}', 'Dear {first},\n\nyour vehicle blocked an ambulance entrance this morning. The photo is attached. You may object within 24 hours.\n\nParking Enforcement', { attach: ['Photo_{ref}.jpg.pdf.exe'] }),
    L('hta', 0.35, 'Customs Desk Basel', 'clearance', 'Shipment {ship} held: missing declaration', 'Good morning {first},\n\nshipment {ship} (2 pallets, 640 kg) is held at Basel because form T1 is incomplete. Storage is charged at CHF 95 per started day.\n\nPlease complete the attached form and return it by 14:00.\n\nCustoms Desk Basel\nCounter hours 07:30 to 16:00', { attach: ['Declaration_{ship}.hta'] }),
    L('hta', 0.3, 'HR Portal', 'hr-portal', 'Please confirm your holiday balance', 'Hello {first},\n\nyour remaining holiday for 2026 does not match our records. Please open the attached form and confirm it before Friday, otherwise the days will lapse.\n\nHR Portal', { attach: ['Holiday_form_{ref}.hta'] }),
    L('hta', 0.45, 'Facility Services', 'keys', 'New door badges: your form', 'Hello {first},\n\nthe badge readers will be replaced on Monday. Anyone without a completed form will need to ring the bell, which is broken.\n\nThe form opens in your browser.\n\nFacility Services', { attach: ['Badge_form.hta'] }),
    L('link', 0.4, 'Customs Service Desk', 'customs', 'Customs hold on shipment {ship}', 'Hello {first},\n\nshipment {ship} is on hold because a declaration is missing. You need our viewer to open the file:\n\n{link}\n\nStorage fees start tomorrow.\n\nCustoms Service Desk', { link: 'Open declaration {ship}', path: '/files/viewer' }),
    L('link', 0.5, 'Claims Portal', 'claims', 'Complaint with photos: {ship} damaged on delivery', 'Hello {first},\n\nthe customer uploaded 7 photos of shipment {ship} and has rejected the delivery. Please comment within the day, otherwise the claim goes through automatically (EUR 11,400).\n\n{link}', { link: 'Open claim {ship}', path: '/claims' }),
    L('link', 0.3, 'Signature Service', 'notify', 'G. Pryce has sent you a document to sign', '{full},\n\nGwen Pryce has requested your signature:\n\n   Framework agreement carrier rates 2027.pdf\n\n{link}\n\nThis request expires in 6 hours.', { link: 'Review document', path: '/s' }),
    L('clickfix', 0.35, 'E-Invoice Network', 'delivery', 'E-invoice {ref} cannot be displayed (error 0x80070643)', 'Hello {first},\n\nan e-invoice was sent to you but could not be displayed on your device.\n\n{link}\n\nThree steps on the page, it takes less than a minute.', { link: 'Repair viewer', path: '/steps' }),
    L('clickfix', 0.3, 'Document Exchange', 'share', '{full}, a document is waiting for you', 'Hello {first},\n\na partner shared a document with you. To keep robots out, the page asks for a short verification before it opens:\n\n{link}\n\nThe link works for two hours.', { link: 'View shared document', path: '/verify' }),
    L('clickfix', 0.5, 'Ramp Booking', 'noreply', 'Time slot 14:30 not confirmed, dock 4', '{first},\n\nyour slot today at 14:30, dock 4, could not be confirmed because the browser check failed. Please repeat the check so that the driver is not sent away.\n\n{link}', { link: 'Repeat browser check', path: '/check' }),
    L('harvest', 0.15, 'IT Service', 'it-service', 'Your password expires today', 'Hello {first},\n\nyour password expires today at 17:00. Keep your current one by signing in here:\n\n{link}\n\nIf you do nothing you will lose access to mail and the file shares.\n\nIT Service', { link: 'Keep my current password', path: '/signin' }),
    L('harvest', 0.4, 'Benefits Portal', 'service', 'Your pension statement 2026 is ready', 'Dear {first},\n\nyour 2026 pension statement is ready. Sign in with your usual company account to read it:\n\n{link}\n\nThe statement is available until 31 October.\n\nBenefits team', { link: 'halden.example/benefits', path: '/sso' }),
    L('harvest', 0.1, 'IT Helpdesk', 'no-reply', 'Your mailbox is 98% full!!!', 'Dear user,\n\nyour mailbox has reach the limit. To avoid the lost of messages, verify your account within 24 hours.\n\n{link}\n\nThe IT Team', { link: 'Verify my mailbox', path: '/quota' }),
    L('macro', 0.6, '', '', 'Can you check my lines before it goes to Gwen?', 'Hi {first},\n\ncould you check your lines before it goes to Gwen? You need to enable editing AND content, the sheet pulls numbers from payroll.\n\nThanks!\n{from}', { kind: 'internal', internal: true, attach: ['Bonus_2026_check.xlsm'] }),
    L('macro', 0.7, '', '', 'does this macro work for you', 'Hi {first},\n\nthe rate card macro crashes on my side. Can you try it on yours? Just enable content and wait.\n\n{from}', { kind: 'internal', internal: true, attach: ['RateCard_Tool_v9.xlsm'] }),
    L('macro', 0.8, '', '', 'Incident report, dock 4', '{first},\n\nthe goose again. Report attached, please add what you saw before the insurance calls. It is an old template, so it asks for content.\n\n{from}', { kind: 'internal', internal: true, attach: ['Incident_Report_Dock4.docm'] })
  );

  E.seedInbox = function (w, n) {
    if (w._inbox || w.mail.some(m => m.benign)) return; w._inbox = true;
    const r = B.U.rng((w.seed ^ 0x1f3d5b79) >>> 0), mine = N.filter(m => m.to === Y || m.to === ALL); let i = 0; const start = w.now().getTime();
    for (const m of r.shuffle(mine).slice(0, n || 9)) { i++; w.mail.push(Object.assign({}, m, { id: 'mb' + i, t: new Date(start - (i * 23 + r.int(2, 18)) * 60000), quarantined: false, read: i > 3, benign: true })); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
