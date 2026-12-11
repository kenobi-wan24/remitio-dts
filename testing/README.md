# IT 14/L Second Laboratory Examination — testing package (Remitio DTS)

| Folder | Contents |
|---|---|
| `reports/IT14_Second_Laboratory_Examination_Report.docx` | **The consolidated submission** (Sections 1–5) |
| `test-cases/user_stories.json` | Draft user stories US-01..US-14 with acceptance criteria |
| `test-cases/test_cases.json` | Test case specifications TC-001..TC-052 (expected results written before execution) |
| `test-cases/test_cases_with_results.csv` | Same, with actual results / status / remarks — opens in Excel |
| `reports/results.json` | Round 1 results (before corrections) |
| `reports/results_round2.json` | Round 2: re-tests and regression TC-048..TC-052 (after corrections) |
| `reports/automated_run_*.txt` | PHPUnit runs before (138–139/151) and after (151/151) the corrections |
| `defects/defect_report.json` | DEF-001..DEF-004 with severity, fix and re-test status |
| `test-evidence/` | Screenshots from the running system (+ 2 CSV exports) |
| `test-data/` | Upload test files (10,240 KB and 10,241 KB boundary PDFs, etc.) |
| `tools/` | Scripts that drove headless Chrome through each test case and that build the report |

## Updating the report
Edit the JSON files (for example fill in a status after a manual check), then:

```
cd testing/tools
npm install          # first time only (installs the docx library here, not in the app)
node build_report.mjs
```

Fill in the group number, section and member names on the cover page in Word, then right-click the
table of contents → Update Field.

## Re-running the UI tests (optional)
They need a fresh QA database and the QA server on port 8001 (see the top of each `run_*.mjs`).
Running them again creates new records, so screenshots and IDs will differ from the submitted ones.

## Manual checks still for the group
- Gmail delivery of notification e-mails (TEST_CHECKLIST_REVISION2_NOTIFICATIONS.txt, EMAIL section).
- A real Restore of a backup — on a spare copy of the data only.
