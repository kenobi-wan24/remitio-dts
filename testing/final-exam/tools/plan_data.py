# WBS, rates and risk data for the IT 14/L final exam workbook.
PM, LD, QA = 'Project Manager / Business Analyst', 'Lead Developer / System Designer', 'Developer / QA Tester'
C, P, N = 'Completed', 'In Progress', 'Not Started'
ROLES = [(PM, 45000), (LD, 55000), (QA, 35000)]   # monthly salary basis carried over from the group's Laboratory Exam 1 estimate

# phase -> [(group code, group name, [(code, work package, deliverable, role, hours, share of day, [dependencies], status, commit date, remarks)])]
WBS = [
 ('1', 'Project Initiation and Management', [
  ('1.1', 'Project initiation', [
   ('1.1.1', 'Define scope, objectives and team roles', 'Scope statement', PM, 12, 1, [], C, '', ''),
   ('1.1.2', 'Prepare schedule, WBS and cost estimate', 'WBS and cost estimate', PM, 8, 1, ['1.1.1'], C, '', 'Updated again for this examination')]),
  ('1.2', 'Monitoring and control', [
   ('1.2.1', 'Hold weekly meetings and monitor progress', 'Meeting minutes', PM, 42, .05, ['1.1.2'], P, '', 'Runs until turnover'),
   ('1.2.2', 'Control risks, scope and panel revisions', 'Risk register and revision checklists', PM, 32, .04, ['1.1.2'], P, '', 'Runs until turnover. Revisions 1 and 2 are done'),
   ('1.2.3', 'Manage the Git repository', 'GitHub repository', LD, 14, .025, ['4.1.1'], P, '', 'Runs until turnover')])]),
 ('2', 'Requirements Analysis', [
  ('2.1', 'Requirements gathering', [
   ('2.1.1', 'Interview the Lawyer/Owner and staff', 'Interview notes', PM, 24, 1, ['1.1.2'], C, '', ''),
   ('2.1.2', 'Document the current manual process', 'Process description (Chapter 2)', PM, 20, 1, ['2.1.1'], C, '', '')]),
  ('2.2', 'Requirements specification', [
   ('2.2.1', 'Specify client, case and document requirements', 'Functional requirements', PM, 40, 1, ['2.1.2'], C, '', ''),
   ('2.2.2', 'Specify tracking, file and version requirements', 'Functional requirements', PM, 32, 1, ['2.2.1'], C, '', ''),
   ('2.2.3', 'Specify access, report and backup requirements', 'Functional and non-functional requirements', PM, 28, 1, ['2.2.2'], C, '', '')]),
  ('2.3', 'Requirements validation', [
   ('2.3.1', 'Review the requirements with the client', 'Reviewed requirements (Chapter 3)', PM, 8, 1, ['2.2.3'], C, '', ''),
   ('2.3.2', 'Update the user stories and backlog', '28 prioritized user stories', PM, 16, 1, ['4.7.1'], C, '', 'Done for this examination')])]),
 ('3', 'System Design', [
  ('3.1', 'Architecture and database', [
   ('3.1.1', 'Design the system architecture', 'Architecture diagram', LD, 16, 1, ['2.2.2'], C, '', 'Laravel 12, MySQL/MariaDB, one office computer'),
   ('3.1.2', 'Design the database', 'ERD and data dictionary', LD, 28, 1, ['3.1.1'], C, '', '')]),
  ('3.2', 'Process and interface design', [
   ('3.2.1', 'Design the screens', 'Wireframes', PM, 32, 1, ['2.3.1'], C, '', ''),
   ('3.2.2', 'Design the document workflow and statuses', 'Workflow diagram (9 statuses)', LD, 24, 1, ['3.1.2'], C, '', 'Changed to Workflow v2 and v3'),
   ('3.2.3', 'Design access control and confidentiality', 'Role and permission matrix', LD, 16, 1, ['3.2.2'], C, '', ''),
   ('3.2.4', 'Design backup and recovery', 'Backup procedure', LD, 12, 1, ['3.2.3'], C, '', '')]),
  ('3.3', 'Design approval', [
   ('3.3.1', 'Review the design', 'Reviewed design', PM, 8, 1, ['3.2.1', '3.2.4'], C, '', '')])]),
 ('4', 'System Development', [
  ('4.1', 'Foundation', [
   ('4.1.1', 'Set up Laravel, database and Git', 'Working project setup', LD, 16, 1, ['3.3.1'], C, '2026-09-24', ''),
   ('4.1.2', 'Build sign in and session control', 'Sign in module', LD, 24, 1, ['4.1.1'], C, '2026-09-24', ''),
   ('4.1.3', 'Build user accounts, roles and access', 'Users module', LD, 36, 1, ['4.1.2'], C, '2026-10-10', 'Lawyer role added in Revision 1')]),
  ('4.2', 'Clients and cases', [
   ('4.2.1', 'Build client records, duplicate check and valid IDs', 'Clients module', QA, 44, 1, ['4.1.1'], C, '2026-10-12', ''),
   ('4.2.2', 'Build case records, closing and archiving', 'Cases module', QA, 36, 1, ['4.2.1'], C, '2026-10-21', 'Archive added after the panel review')]),
  ('4.3', 'Documents and tracking', [
   ('4.3.1', 'Build document recording, parties and duplicate check', 'Documents module', LD, 40, 1, ['4.1.3'], C, '2026-10-02', 'DEF-005 corrected'),
   ('4.3.2', 'Build the document workflow', 'Workflow steps', LD, 56, 1, ['4.3.1'], C, '2026-10-02', ''),
   ('4.3.3', 'Build the permanent tracking history', 'Tracking History', LD, 24, 1, ['4.3.2'], C, '2026-09-24', 'DEF-006 corrected'),
   ('4.3.4', 'Build file upload and version control', 'Files & Versions', QA, 36, 1, ['4.2.2', '4.3.1'], C, '2026-12-11', 'Version fix DEF-003 included'),
   ('4.3.5', 'Build the Notarial Register', 'Notarial Register', QA, 24, 1, ['4.3.4'], C, '2026-10-10', '')]),
  ('4.4', 'Search, dashboard and reports', [
   ('4.4.1', 'Build global search', 'Search page', QA, 16, 1, ['4.3.5'], C, '2026-09-29', 'DEF-007 corrected'),
   ('4.4.2', 'Build the dashboard and action queue', 'Dashboard', QA, 24, 1, ['4.4.1'], C, '2026-10-10', ''),
   ('4.4.3', 'Build reports and CSV export', 'Reports module', QA, 24, 1, ['4.4.2'], C, '2026-09-30', '')]),
  ('4.5', 'Administration and recovery', [
   ('4.5.1', 'Build Deleted records and restore', 'Deleted records', QA, 12, 1, ['4.4.3'], C, '2026-10-10', ''),
   ('4.5.2', 'Build document type settings', 'Document Types page', QA, 8, 1, ['4.5.1'], C, '2026-10-01', ''),
   ('4.5.3', 'Build the Activity Log', 'Activity Log', LD, 20, 1, ['4.3.3'], C, '2026-10-01', ''),
   ('4.5.4', 'Build backup and restore', 'Backup & Restore page', LD, 32, 1, ['4.5.3'], C, '2026-10-01', '')]),
  ('4.6', 'Features added by revisions', [
   ('4.6.1', 'Build bell and email notifications', 'Notifications', LD, 32, 1, ['4.5.4'], C, '2026-12-11', 'Real Gmail delivery is not yet tested'),
   ('4.6.2', 'Build confidential records', 'Confidential access rules', LD, 24, 1, ['4.6.1'], C, '2026-10-10', ''),
   ('4.6.3', 'Build urgency and On Hold', 'Priority card', QA, 20, 1, ['4.5.2'], C, '2026-10-10', ''),
   ('4.6.4', 'Build out-of-office tracking', 'Out of Office list', QA, 16, 1, ['4.6.3'], C, '2026-10-10', ''),
   ('4.6.5', 'Build document archive and unarchive', 'Archive step', QA, 12, 1, ['4.6.4'], C, '2026-10-21', '')]),
  ('4.7', 'Integration', [
   ('4.7.1', 'Review the code and integrate the modules', 'Integrated system (main branch)', LD, 24, 1, ['4.6.2', '4.6.5'], C, '2026-12-11', '')])]),
 ('5', 'Testing and Quality Assurance', [
  ('5.1', 'Test preparation', [
   ('5.1.1', 'Prepare the test cases', '73 test cases', QA, 24, 1, ['4.6.5'], C, '', ''),
   ('5.1.2', 'Prepare a separate test copy and data', 'Test environment', QA, 8, 1, ['5.1.1', '4.7.1'], C, '', '')]),
  ('5.2', 'Test execution', [
   ('5.2.1', 'Run functional tests', 'Results and screenshots', QA, 32, 1, ['5.1.2'], C, '', ''),
   ('5.2.2', 'Run integration and security tests', 'Results and screenshots', QA, 24, 1, ['5.2.1'], C, '', ''),
   ('5.2.3', 'Maintain and run the automated tests', '155 automated tests', QA, 24, 1, ['5.2.2'], C, '2026-12-11', '')]),
  ('5.3', 'Defect correction', [
   ('5.3.1', 'Correct DEF-001 to DEF-003', 'Corrected code', LD, 16, 1, ['5.2.2'], C, '2026-12-11', ''),
   ('5.3.2', 'Re-test the corrections', 'Re-test results', QA, 12, 1, ['5.3.1', '5.2.3'], C, '2026-12-11', ''),
   ('5.3.3', 'Correct DEF-005 to DEF-008', 'Corrected code', LD, 12, 1, ['5.3.2'], C, '', 'Found and corrected in this examination'),
   ('5.3.4', 'Re-test the corrections and run regression', 'Re-test results', QA, 8, 1, ['5.3.3'], C, '', '73 of 73 test cases passed')]),
  ('5.4', 'Acceptance', [
   ('5.4.1', 'Conduct user acceptance testing', 'Signed UAT form', PM, 24, 1, ['5.3.4'], N, '', 'CONFIRM: change if already done')])]),
 ('6', 'Deployment and Turnover', [
  ('6.1', 'Installation', [
   ('6.1.1', 'Install the system on the office computer', 'Installed system', LD, 16, 1, ['5.4.1'], N, '', 'CONFIRM: change if already installed'),
   ('6.1.2', 'Create the real accounts and remove demo accounts', 'Active user accounts', LD, 6, 1, ['6.1.1'], N, '', ''),
   ('6.1.3', 'Schedule daily backup and off-computer copy', 'Scheduled task and backup copy', LD, 6, 1, ['6.1.2'], N, '', 'backup-dts.bat is ready')]),
  ('6.2', 'Data loading', [
   ('6.2.1', 'Encode the existing paper records', 'Loaded records', QA, 32, 1, ['6.1.2'], N, '', ''),
   ('6.2.2', 'Check the loaded records', 'Verified records', PM, 8, 1, ['6.2.1'], N, '', '')]),
  ('6.3', 'Training', [
   ('6.3.1', 'Write the user guide', 'User guide', PM, 20, 1, ['5.3.2'], N, '', ''),
   ('6.3.2', 'Train the Lawyer/Owner and staff', 'Attendance sheet', PM, 16, 1, ['6.2.2', '6.3.1'], N, '', '')]),
  ('6.4', 'Turnover', [
   ('6.4.1', 'Support the first week of use', 'Issue list', QA, 16, 1, ['6.3.2'], N, '', ''),
   ('6.4.2', 'Turn over the system and obtain sign-off', 'Signed turnover form', PM, 8, 1, ['6.4.1'], N, '', ''),
   ('6.4.3', 'Prepare the final workbook and presentation', 'Workbook and slides', PM, 20, 1, ['5.3.2'], P, '', 'Slides are made; presentation is pending')])]),
]

# id, category, risk, WBS, stories, probability 1-5, impact 1-5, extra hours, role, strategy, prevention, contingency, trigger, status, remarks
RISKS = [
 ('R-01', 'Technical', 'A new revision may remove or break a finished feature, so users lose functions that already worked.', '4.7.1', 'US-07, US-14', 4, 4, 40, LD, 'Mitigate', 'Run the automated tests and the regression test cases before every commit.', 'Restore the last working commit from Git, then re-apply the new change.', 'An automated test fails after a change', 'Monitoring', 'Happened once: DEF-001. Corrected and re-tested.'),
 ('R-02', 'Technical', 'Automated tests do not run the page scripts, so a broken form may reach the users.', '5.2.3', 'US-08', 4, 4, 24, LD, 'Mitigate', 'Test every form in a real browser before release and check the browser console.', 'Correct the page, re-test it, and record the document under another type with a note until fixed.', 'A button does nothing when clicked', 'Monitoring', 'Happened: DEF-005, Add party button. Corrected and re-tested.'),
 ('R-03', 'Technical', 'The system time may differ from the office time, so the tracking history is not reliable as proof.', '4.3.3', 'US-12, US-20', 5, 3, 8, LD, 'Mitigate', 'Set the time zone to Asia/Manila and include a time check in every release test.', 'Correct the setting and note the 8-hour difference for records made before the fix.', 'A new entry shows a different time from the office clock', 'Monitoring', 'Happened: DEF-006. Corrected and re-tested.'),
 ('R-04', 'Security', 'A user may open confidential legal records that are not assigned to them.', '4.6.2', 'US-22, US-24', 2, 5, 40, LD, 'Mitigate', 'Check access on every page, search and file, and log every refused attempt.', 'Deactivate the account, review the Activity Log and inform the Lawyer/Owner.', '"Was refused access" entries in the Activity Log', 'Monitoring', 'TC-061 and TC-062 passed.'),
 ('R-05', 'Security', 'Demo accounts with a known password may stay active after installation.', '6.1.2', 'US-01, US-02', 3, 5, 16, LD, 'Avoid', 'Install without demo data and create real accounts with new passwords.', 'Deactivate the demo accounts and reset all passwords at once.', 'A remitio.test account is in the Users list', 'Open', 'Check during installation.'),
 ('R-06', 'Security', 'The public GitHub repository may expose source code or files that should be private.', '1.2.3', 'US-22', 3, 4, 16, LD, 'Mitigate', 'Keep .env, uploads and backups out of Git. Make the repository private after checking.', 'Remove the exposed file, change the affected passwords and clean the Git history.', 'A private file appears in a commit', 'Open', 'The repository is public as of Dec 2026. No .env file or backup is in it.'),
 ('R-07', 'Operational', 'The only office computer may fail, so all records and scanned files may be lost.', '6.1.3', 'US-21', 3, 5, 48, LD, 'Mitigate', 'Schedule a daily backup and keep a copy outside the computer.', 'Install the system on another computer and restore the latest backup.', 'No backup in the last 2 days', 'Open', 'Restore was tested (TC-058). The schedule is not yet set up.'),
 ('R-08', 'Operational', 'Staff may keep using notebooks and chat, so the tracking records become incomplete.', '6.3.2', 'US-11, US-23', 3, 4, 24, PM, 'Mitigate', 'Give hands-on training and a short user guide, and have the Lawyer/Owner require its use.', 'Visit the office again and encode the missing movements with the staff.', 'Documents with no movement for 7 days', 'Open', 'Training is not yet done.'),
 ('R-09', 'Operational', 'Old paper records may be encoded wrongly or twice.', '6.2.1', 'US-04, US-09', 3, 3, 24, QA, 'Mitigate', 'Use the duplicate warnings and check each batch against the folders.', 'Correct or delete the wrong record. An Administrator can restore it.', 'More than 2 errors in a batch of 20', 'Open', 'TC-016 and TC-026 passed.'),
 ('R-10', 'Operational', 'Email notifications may fail when there is no Internet or the Gmail password is wrong.', '4.6.1', 'US-23', 3, 2, 8, LD, 'Accept', 'Keep the bell notification inside the system and test Gmail during installation.', 'Use the bell list and Pending My Action until email works.', 'An email is not received within 10 minutes', 'Open', 'Only the bell was tested (TC-059).'),
 ('R-11', 'Scheduling', 'The Lawyer/Owner may not be available, so acceptance testing and sign-off are delayed.', '5.4.1', 'US-11, US-15', 4, 3, 24, PM, 'Mitigate', 'Book the dates 2 weeks ahead and prepare a 1-hour test script.', 'Test first with the secretary and get the owner\'s approval in a shorter meeting.', 'No confirmed date 1 week before', 'Open', ''),
 ('R-12', 'Scheduling', 'The client or panel may request more changes late in the project.', '1.2.2', 'US-17, US-26', 4, 3, 40, PM, 'Mitigate', 'Record each request, estimate it and agree on its priority before starting.', 'Move Could Have items to a later version.', 'A new request after testing starts', 'Monitoring', 'Happened in Revisions 1 and 2. Due dates were removed at the firm\'s request.'),
 ('R-13', 'Human Resource', 'A member may become sick or unavailable, and the others may not know that part of the code.', '4.3.2', 'US-11', 3, 4, 40, LD, 'Mitigate', 'Keep the code in GitHub, write setup notes and review each other\'s work.', 'Divide the tasks among the other members and move low-priority work.', 'A member misses 2 meetings', 'Monitoring', ''),
 ('R-14', 'Human Resource', 'The trained secretary may resign, so no one knows how to use the system.', '6.3.1', 'US-02', 2, 4, 16, PM, 'Mitigate', 'Train at least 2 people and leave a user guide.', 'Deactivate the old account and train the replacement with the guide.', 'Notice of resignation', 'Open', 'The user guide is not yet written.'),
 ('R-15', 'Financial', 'The work may take more hours than estimated, so the project cost increases.', '1.1.2', '', 3, 3, 60, PM, 'Mitigate', 'Compare planned and used hours every week.', 'Use the contingency reserve or reduce Could Have items.', 'Used hours are 10% above the plan', 'Monitoring', ''),
 ('R-16', 'Financial', 'The office may need to buy a scanner or a new computer that is not in the budget.', '6.1.1', 'US-13', 2, 3, 0, PM, 'Transfer', 'Check the office computer early and list the scanner as optional.', 'Use the existing scanner or a phone scanning app. The client decides on any purchase.', 'The computer does not meet the requirements', 'Open', 'Cost impact is the scanner price in Chapter 3.'),
]
