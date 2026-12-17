# Builds the IT 14/L final exam workbook from spec.json (stories, tests), results.json, plan_data.py and the screenshots.
# Run:  node export_spec.mjs  &&  python build_workbook.py
import io, json, math, os, re, sys
from datetime import date
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XImage
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from PIL import Image
from plan_data import WBS, RISKS, ROLES

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
J = lambda n: json.load(open(os.path.join(ROOT, n), encoding='utf-8'))
spec, res, ret = J('tools/spec.json'), J('results.json'), J('results_retest.json')   # first run, and full re-run after the corrections
stories, tests = spec['stories'], spec['tests']
OUT = os.path.join(ROOT, 'IT14_FinalLabExam_SECTION_TriDevs_RemitioDTS.xlsx')

NAVY, MID, LIGHT, YEL = '1F3864', 'D9E2F3', 'F2F5FA', 'FFF2CC'
thin = Side(style='thin', color='BFBFBF'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
fill = lambda c: PatternFill('solid', fgColor=c)
cf = lambda c: PatternFill('solid', fgColor=c, bgColor=c)   # conditional formats use the background colour
F = lambda **k: Font(name='Arial', size=k.pop('size', 10), **k)
wrap = lambda h='left', v='top', i=0: Alignment(wrap_text=True, horizontal=h, vertical=v, indent=i)
PESO, DATE, PCT = '"₱"#,##0', 'mmm d, yyyy', '0.0%'

wb = Workbook(); wb.remove(wb.active)
def sheet(name, widths, title, note=None, color=NAVY, portrait=False):
    ws = wb.create_sheet(name); ws.sheet_view.showGridLines = False; ws.sheet_properties.tabColor = color
    for i, w in enumerate(widths, 1): ws.column_dimensions[L(i)].width = w
    ws['A1'] = title; ws['A1'].font = F(size=14, bold=True, color=NAVY); ws.row_dimensions[1].height = 22
    if note:
        ws['A2'] = note; ws['A2'].font = F(size=9, italic=True, color='595959'); ws['A2'].alignment = wrap()
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(widths))
        ws.row_dimensions[2].height = 13 * math.ceil(len(note) / (sum(widths) * 1.1)) + 3
    ws.page_setup.orientation = 'portrait' if portrait else 'landscape'; ws.page_setup.paperSize = 9
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = ws.page_margins.right = .4; ws.page_margins.top = ws.page_margins.bottom = .5
    ws.oddFooter.center.text = '&A - page &P of &N'
    return ws
def put(ws, r, c, v, fmt=None, bold=False, h='left', bg=None, color=None, size=10, v_='top', indent=0, box=True):
    x = ws.cell(r, c, v); x.font = F(bold=bold, color=color, size=size) if color else F(bold=bold, size=size); x.alignment = wrap(h, v_, indent)
    if box: x.border = BOX
    else: x.alignment = Alignment(wrap_text=False, vertical='center')
    if fmt: x.number_format = fmt
    if bg: x.fill = fill(bg)
    return x
def head(ws, r, cols, c0=1):
    for i, t in enumerate(cols, c0):
        if t: put(ws, r, i, t, bold=True, h='center', bg=NAVY, color='FFFFFF', v_='center')
    ws.row_dimensions[r].height = 32
def fit(ws, r, vals, widths, lo=15, size=10):
    n = 1
    for v, w in zip(vals, widths):
        if v is None or (isinstance(v, str) and v.startswith('=')): continue
        n = max(n, sum(max(1, math.ceil(len(p) * 1.0 / max(w - 1, 1))) for p in str(v).split('\n')))
    ws.row_dimensions[r].height = min(409, max(lo, n * (size + 3.2) + 4))
def repeat(ws, row, pane):
    ws.print_title_rows = f'{row}:{row}'; ws.freeze_panes = pane
GOOD, BAD, WARN, INFO = 'C6E0B4', 'F8CBAD', 'FFE699', 'DDEBF7'
def colour(ws, rng, m):
    for k, c in m.items(): ws.conditional_formatting.add(rng, CellIsRule(operator='equal', formula=[f'"{k}"'], fill=cf(c)))
q = lambda s: f"'{s}'"

S_COV, S_WBS, S_GAN, S_COST, S_RISK, S_US, S_TC, S_DEF, S_TR, S_EV = ('Cover', '1 WBS', '1a Gantt', '1b Cost Estimate', '2 Risk Register', '3 User Stories', '4 Test Cases', '4a Defects', '5 Traceability', '4b Evidence')

# ------------------------------------------------------------------ Cover
cov = sheet(S_COV, [26, 34, 20, 20, 20], 'IT 14/L - Software Engineering: Final Examination', portrait=True)
cov['A2'] = 'Updated Software Engineering Project Documentation'; cov['A2'].font = F(size=12, color='595959')
info = [('Project title', 'Document Monitoring System for Remitio & Remitio Law Offices (Remitio DTS)'), ('Client', 'Remitio & Remitio Law Offices, Davao City'), ('School', 'University of Mindanao, College of Computing Education'),
        ('Course code', 'IT 14/L'), ('Section', None), ('Group', 'TriDevs'), ('Project Manager / Business Analyst', None), ('Lead Developer / System Designer', None), ('Developer / QA Tester', None), ('Instructor', None),
        ('System version', 'Branch revision-2: commit 9e2f718 (first run), then with DEF-005 to DEF-008 corrected (re-test)'), ('Date prepared', date(2026, 12, 17))]
r = 4
for k, v in info:
    put(cov, r, 1, k, bold=True, bg=MID, v_='center'); cov.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)
    for c in range(2, 6): put(cov, r, c, None, bg=YEL if v is None else None)
    cov.cell(r, 2).value = v; cov.cell(r, 2).alignment = wrap(v='center')
    if isinstance(v, date): cov.cell(r, 2).number_format = DATE
    cov.row_dimensions[r].height = 30 if len(k) > 25 or len(str(v)) > 70 else 18; r += 1
NAME_ROW = {'Project Manager / Business Analyst': 10, 'Lead Developer / System Designer': 11, 'Developer / QA Tester': 12}
put(cov, r, 1, 'Yellow cells are still to be filled in by the group.', box=False, size=9); r += 2
put(cov, r, 1, 'Project at a glance', bold=True, size=12, box=False, color=NAVY); r += 1
GL = r; r += 10
put(cov, r, 1, 'Worksheets', bold=True, size=12, box=False, color=NAVY); r += 1
for n, d in [(S_WBS, 'Part 1: phases, work packages, people, duration, dependencies, deliverables and status'), (S_GAN, 'Part 1: weekly schedule chart'), (S_COST, 'Part 1: rates, cost summary, assumptions and comparison with Chapter 3'), (S_RISK, 'Part 2: 16 risks with scores, plans and owners'),
             (S_US, 'Part 3: 28 user stories in backlog order'), (S_TC, 'Part 4: 73 executed test cases'), (S_DEF, 'Part 4: defects and re-testing results'), (S_EV, 'Part 4: screenshots'), (S_TR, 'Links between user stories, WBS, risks, tests and defects')]:
    x = put(cov, r, 1, n, color='0563C1'); x.hyperlink = f"#{q(n)}!A1"; cov.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)
    for c in range(2, 6): put(cov, r, c, None)
    cov.cell(r, 2).value = d; cov.row_dimensions[r].height = 28 if len(d) > 80 else 16; r += 1

# ------------------------------------------------------------------ WBS
W = [9, 44, 30, 25, 8, 8, 9, 13, 13, 13, 12, 13, 12, 13, 34]
ws = sheet(S_WBS, W, 'Part 1: Updated Work Breakdown Structure', 'Duration = hours / (8 x share of day), rounded up to whole working days. Start = next working day after the latest predecessor. Dates follow the project start date and holidays in 1b Cost Estimate. Work marked Completed is based on the system, the Git history and the group\'s documents; please confirm the items marked CONFIRM.')
head(ws, 4, ['WBS Code', 'Activity / Work Package', 'Deliverable', 'Responsible', 'Hours', 'Share of Day', 'Duration (days)', 'Depends On', 'Planned Start', 'Planned Finish', 'Labor Cost', 'Status', 'Schedule', 'Last Commit', 'Remarks'])
row = {}; r = 5
for p in WBS:
    row[p[0]] = r; r += 1
    for g in p[2]:
        row[g[0]] = r; r += 1
        for w in g[2]: row[w[0]] = r; r += 1
TOT = r
CS = q(S_COST); START, HOL, ASOF = f'{CS}!$B$5', f'{CS}!$E$6:$E$15', f'{CS}!$B$6'
RATE = lambda cell: f"INDEX({CS}!$E$20:$E$22,MATCH({cell},{CS}!$A$20:$A$22,0))"
for p in WBS:
    for level, code, name, kids in [(1, p[0], p[1], [g[0] for g in p[2]])] + [x for g in p[2] for x in [(2, g[0], g[1], [w[0] for w in g[2]])] + [(3, w[0], w, None) for w in g[2]]]:
        r = row[code]
        if level < 3:
            bg = MID if level == 1 else LIGHT; ks = [row[k] for k in kids]; j = lambda c: ','.join(f'{c}{k}' for k in ks)
            vals = [code, name, None, None, f"=SUM({j('E')})", None, f'=NETWORKDAYS(I{r},J{r},{HOL})', None, f"=MIN({j('I')})", f"=MAX({j('J')})", f"=SUM({j('K')})", None, None, None, None]
            lo, hi = ks[0], (row[[w for g in p[2] for w in g[2]][-1][0]] if level == 1 else ks[-1])
            vals[11] = f'=IF(COUNTIF(L{r+1}:L{hi},"Not Started")+COUNTIF(L{r+1}:L{hi},"In Progress")=0,"Completed",IF(COUNTIF(L{r+1}:L{hi},"Completed")+COUNTIF(L{r+1}:L{hi},"In Progress")=0,"Not Started","In Progress"))'
            for c, v in enumerate(vals, 1): put(ws, r, c, v, bold=True, bg=bg, v_='center', h='center' if c in (5, 6, 7, 8, 9, 10, 12, 13, 14) else 'left', indent=level - 1 if c == 2 else 0)
            ws.row_dimensions[r].height = 18
        else:
            _, nm, deliv, role, hrs, share, deps, status, commit, rem = name
            st = f"=WORKDAY(MAX({','.join('J%d' % row[d] for d in deps)}),1,{HOL})" if deps else f'={START}'
            vals = [code, nm, deliv, role, hrs, share, f'=ROUNDUP(E{r}/({CS}!$B$7*F{r}),0)', ', '.join(deps) or 'None', st, f'=WORKDAY(I{r},G{r}-1,{HOL})', f'=E{r}*{RATE(f"D{r}")}', status,
                    f'=IF(L{r}="Completed","Done",IF(J{r}<{ASOF},"Behind",IF(I{r}<={ASOF},"Ongoing","Upcoming")))', date.fromisoformat(commit) if commit else '-', rem]
            for c, v in enumerate(vals, 1):
                x = put(ws, r, c, v, h='center' if c in (5, 6, 7, 8, 9, 10, 12, 13, 14) else 'left', indent=2 if c == 2 else 0)
                if c in (5, 6): x.font = F(color='0000FF')
            if rem.startswith('CONFIRM'): ws.cell(r, 12).fill = ws.cell(r, 15).fill = fill(YEL)
            fit(ws, r, [None, nm, deliv, role, None, None, None, vals[7], None, None, None, None, None, None, rem], [x - (3 if i == 1 else 0) for i, x in enumerate(W)])
        ws.cell(r, 6).number_format = '0%'; ws.cell(r, 9).number_format = ws.cell(r, 10).number_format = ws.cell(r, 14).number_format = DATE; ws.cell(r, 11).number_format = PESO; ws.cell(r, 5).number_format = '#,##0'
ph = [row[p[0]] for p in WBS]; j = lambda c: ','.join(f'{c}{k}' for k in ph)
for c, v in enumerate(['', 'TOTAL PROJECT', None, None, f"=SUM({j('E')})", None, f'=NETWORKDAYS(I{TOT},J{TOT},{HOL})', None, f"=MIN({j('I')})", f"=MAX({j('J')})", f"=SUM({j('K')})", None, None, None, None], 1):
    x = put(ws, TOT, c, v, bold=True, bg=NAVY, color='FFFFFF', h='center' if c in (5, 7, 9, 10) else 'left')
    x.number_format = {5: '#,##0', 9: DATE, 10: DATE, 11: PESO}.get(c, 'General')
put(ws, TOT + 1, 2, 'Hours of completed work packages / total hours', bold=True); leaf = [row[w[0]] for p in WBS for g in p[2] for w in g[2]]
put(ws, TOT + 1, 5, '=(' + '+'.join(f'IF(L{k}="Completed",E{k},0)' for k in leaf) + f')/E{TOT}', PCT, bold=True, h='center')
colour(ws, f'L5:L{TOT-1}', {'Completed': GOOD, 'In Progress': WARN, 'Not Started': 'E7E6E6'}); colour(ws, f'M5:M{TOT-1}', {'Behind': BAD, 'Ongoing': WARN})
dv = DataValidation(type='list', formula1='"Completed,In Progress,Not Started"'); ws.add_data_validation(dv)
for k in leaf: dv.add(f'L{k}')
repeat(ws, 4, 'C5')

# ------------------------------------------------------------------ Gantt
NW = 25
g = sheet(S_GAN, [8, 42, 12, 12] + [3.6] * NW, 'Part 1: Project Schedule (weekly)', 'Dates come from 1 WBS. A shaded box means that the activity has work in that week. Green = completed, blue = not yet completed. The red line marks the status date.')
head(g, 4, ['WBS', 'Activity', 'Start', 'Finish']);
for i in range(NW):
    x = put(g, 4, 5 + i, f'={START}' if i == 0 else f'={L(4+i)}4+7', 'mmm d', bold=True, h='center', bg=NAVY, color='FFFFFF', size=7, v_='center'); x.alignment = Alignment(textRotation=90, horizontal='center', vertical='center')
g.row_dimensions[4].height = 40; r = 5; W_ = q(S_WBS)
for p in WBS:
    for code, lvl in [(p[0], 1)] + [x for gg in p[2] for x in [(gg[0], 2)] + [(w[0], 3) for w in gg[2]]]:
        if lvl == 2: continue
        k = row[code]; b = lvl == 1; bg = MID if b else None
        for c, f_ in enumerate([f'={W_}!A{k}', f'={W_}!B{k}', f'={W_}!I{k}', f'={W_}!J{k}'], 1):
            x = put(g, r, c, f_, DATE if c > 2 else None, bold=b, bg=bg, size=9, v_='center', indent=0 if b or c != 2 else 1); x.alignment = Alignment(vertical='center', horizontal='left', indent=0 if b or c != 2 else 1, shrink_to_fit=c == 2)
        for i in range(NW): put(g, r, 5 + i, None)
        g.cell(r, 5 + NW, f'={W_}!L{k}'); g.row_dimensions[r].height = 14; r += 1
g.column_dimensions[L(5 + NW)].hidden = True
a, z, sc = L(5), L(4 + NW), L(5 + NW); rng = f'{a}5:{z}{r-1}'; hit = f'AND($C5<={a}$4+6,$D5>={a}$4)'
g.conditional_formatting.add(rng, FormulaRule(formula=[f'AND({hit},${sc}5="Completed")'], fill=cf('70AD47'), stopIfTrue=False))
g.conditional_formatting.add(rng, FormulaRule(formula=[f'AND({hit},${sc}5<>"Completed")'], fill=cf('5B9BD5'), stopIfTrue=False))
g.conditional_formatting.add(rng, FormulaRule(formula=[f'AND({ASOF}>={a}$4,{ASOF}<={a}$4+6)'], border=Border(left=Side(style='thin', color='C00000'), right=Side(style='thin', color='C00000'))))
repeat(g, 4, 'E5')

# ------------------------------------------------------------------ Cost
c_ = sheet(S_COST, [44, 17, 17, 17, 17, 46], 'Part 1: Cost Estimate and Assumptions', 'Blue numbers are inputs and can be changed. Black numbers are formulas. The labor cost is an estimate of the value of the work, not cash paid to the members.')
head(c_, 4, ['Schedule assumptions', 'Value', '', 'Holidays', 'Date', 'Basis'])
for i, (k, v, b, f_) in enumerate([('Project start date', date(2026, 8, 3), 'ASSUMED: first Monday of August. Please confirm.', DATE), ('Status date', date(2026, 12, 17), 'Date of this workbook', DATE), ('Working hours per day', 8, 'Standard working day', '0')]):
    put(c_, 5 + i, 1, k); x = put(c_, 5 + i, 2, v, f_, h='right'); x.font = F(color='0000FF'); put(c_, 5 + i, 6, b)
c_['B5'].fill = fill(YEL)
for i, (n, d) in enumerate([('Ninoy Aquino Day', (2026, 8, 21)), ('National Heroes Day', (2026, 8, 31)), ('All Souls\' Day', (2026, 11, 2)), ('Bonifacio Day', (2026, 11, 30)), ('Immaculate Conception', (2026, 12, 8)), ('Christmas Eve', (2026, 12, 24)), ('Christmas Day', (2026, 12, 25)), ('Rizal Day', (2026, 12, 30)), ('Last day of the year', (2026, 12, 31)), ('New Year\'s Day', (2027, 1, 1))]):
    put(c_, 6 + i, 4, n, size=9); x = put(c_, 6 + i, 5, date(*d), DATE, h='right', size=9); x.font = F(color='0000FF', size=9)
put(c_, 8, 6, 'Holidays are assumed as non-working days.', size=9)
head(c_, 19, ['Role', 'Monthly salary', 'Hours per month', 'Added costs factor', 'Hourly rate', 'Basis'])
for i, (n, s) in enumerate(ROLES):
    k = 20 + i; put(c_, k, 1, n)
    for c, v, f_ in [(2, s, PESO), (3, 176, '0'), (4, 1.25, '0.00')]: put(c_, k, c, v, f_, h='right').font = F(color='0000FF')
    put(c_, k, 5, f'=ROUND(B{k}/C{k}*D{k},0)', PESO, h='right', bold=True); put(c_, k, 6, 'Salary and rate formula from the group\'s Laboratory Examination 1 WBS')
    c_.row_dimensions[k].height = 28
head(c_, 25, ['Labor cost by phase', 'Hours', 'Labor cost', 'Share of labor', '', ''])
for i, p in enumerate(WBS):
    k = 26 + i; w_ = row[p[0]]; put(c_, k, 1, f'{p[0]}. {p[1]}'); put(c_, k, 2, f'={W_}!E{w_}', '#,##0', h='right'); put(c_, k, 3, f'={W_}!K{w_}', PESO, h='right'); put(c_, k, 4, f'=C{k}/C$32', PCT, h='right')
for c, v, f_ in [(1, 'Total labor', None), (2, '=SUM(B26:B31)', '#,##0'), (3, '=SUM(C26:C31)', PESO), (4, '=SUM(D26:D31)', PCT)]: put(c_, 32, c, v, f_, bold=True, bg=MID, h='left' if c == 1 else 'right')
head(c_, 34, ['Labor cost by role', 'Hours', 'Labor cost', 'Person-months', '', '']); Wl = f'{W_}!$D$5:$D${TOT-1}'
for i, (n, _) in enumerate(ROLES):
    k = 35 + i; put(c_, k, 1, n); put(c_, k, 2, f'=SUMIFS({W_}!$E$5:$E${TOT-1},{Wl},A{k})', '#,##0', h='right'); put(c_, k, 3, f'=SUMIFS({W_}!$K$5:$K${TOT-1},{Wl},A{k})', PESO, h='right'); put(c_, k, 4, f'=B{k}/C{20+i}', '0.0', h='right')
for c, v, f_ in [(1, 'Total (same as labor by phase)', None), (2, '=SUM(B35:B37)', '#,##0'), (3, '=SUM(C35:C37)', PESO), (4, '=SUM(D35:D37)', '0.0')]: put(c_, 38, c, v, f_, bold=True, bg=MID, h='left' if c == 1 else 'right')
head(c_, 40, ['Project cost summary', 'Amount', 'Basis']); c_.merge_cells('C40:F40')
cost = [('Labor', '=C32', 'From 1 WBS: hours x hourly rate', 0), ('Weekly meetings (meals and printing)', 2000, 'Chapter 3, Table 6', 1), ('Printing and documentation', 1000, 'Chapter 3, Table 6', 1), ('Transportation for site visits', 1500, 'Chapter 3, Table 6', 1), ('Software and tools', 0, 'Free tools: Laravel, XAMPP, VS Code, GitHub', 1), ('Hardware', 0, 'The office already has a computer, printer and scanner', 1),
        ('Subtotal', '=SUM(B41:B46)', '', 0), ('Contingency reserve', f"=ROUND({q(S_RISK)}!N{5+len(RISKS)},-2)", 'Total risk exposure in 2 Risk Register, rounded to the nearest hundred', 0), ('TOTAL ESTIMATED PROJECT COST', '=B47+B48', '', 0)]
for i, (n, v, b, inp) in enumerate(cost):
    k = 41 + i; tb = n.isupper() or n == 'Subtotal'; put(c_, k, 1, n, bold=tb, bg=MID if tb else None); x = put(c_, k, 2, v, PESO, h='right', bold=tb, bg=MID if tb else None)
    if inp: x.font = F(color='0000FF')
    put(c_, k, 3, b); c_.merge_cells(start_row=k, start_column=3, end_row=k, end_column=6); c_.row_dimensions[k].height = 15
head(c_, 51, ['Comparison with Chapter 3', 'Amount', 'Explanation']); c_.merge_cells('C51:F51')
for i, (n, v, b, bo) in enumerate([('Optional document scanner (not included)', 31250, 'Chapter 3 lists it as optional, so it is not part of the total above. It is the cost impact of risk R-16.', 0), ('Chapter 3 total cost', 152750, 'Chapter 3, Table 7 (includes the optional scanner)', 0), ('Chapter 3 without the scanner', '=B53-B52', 'Labor of 117,000 and other costs of 4,500', 0), ('Increase in this estimate', '=B49-B54', 'Causes: 3 roles instead of 2, all phases and two revisions added, updated hourly rates, and a contingency reserve.', 1)]):
    k = 52 + i; put(c_, k, 1, n, bold=bool(bo)); x = put(c_, k, 2, v, PESO, h='right', bold=bool(bo)); put(c_, k, 3, b); c_.merge_cells(start_row=k, start_column=3, end_row=k, end_column=6); c_.row_dimensions[k].height = 28
    if not isinstance(v, str): x.font = F(color='0000FF')
put(c_, 56, 1, 'Note: Chapter 3 lists 480 hours per member, but its amounts match 90 and 360 hours. Chapter 3 should be corrected.', size=9, box=False); c_.merge_cells('A56:F56')

# ------------------------------------------------------------------ Risks
W = [7, 13, 40, 9, 12, 11, 8, 8, 10, 9, 24, 12, 9, 12, 11, 36, 36, 24, 28, 12, 34]
k_ = sheet(S_RISK, W, 'Part 2: Risk Register', 'Score = probability x impact. Level: 1-5 Low, 6-11 Medium, 12-19 High, 20-25 Critical. Risk exposure = chance x cost impact. The total exposure is the contingency reserve in 1b Cost Estimate. The chance and impact ratings are the group\'s judgment.')
head(k_, 4, ['Risk ID', 'Category', 'Risk Description', 'WBS Affected', 'Related Stories', 'Probability (1-5)', 'Impact (1-5)', 'Risk Score', 'Risk Level', 'Extra Hours', 'Role for Extra Work', 'Cost Impact', 'Chance', 'Risk Exposure', 'Response', 'Preventive Measures', 'Contingency Plan', 'Risk Owner', 'Warning Sign', 'Status', 'Remarks'])
k_.row_dimensions[4].height = 44; n = len(RISKS); sr = 5 + n + 3
for i, x_ in enumerate(RISKS):
    rid, cat, desc, w_, us, pb, im, hrs, role, resp, prev, cont, trig, stat, rem = x_; r = 5 + i
    cost_ = f"={CS}!$B$52" if rid == 'R-16' else f"=J{r}*{RATE(f'K{r}')}"
    vals = [rid, cat, desc, w_, us or 'All', pb, im, f'=F{r}*G{r}', f'=IF(H{r}>=20,"Critical",IF(H{r}>=12,"High",IF(H{r}>=6,"Medium","Low")))', hrs, role, cost_, f'=INDEX($C${sr+2}:$C${sr+6},F{r})', f'=L{r}*M{r}', resp, prev, cont, role, trig, stat, rem]
    for c, v in enumerate(vals, 1):
        y = put(k_, r, c, v, {10: '0', 12: PESO, 13: '0%', 14: PESO}.get(c), bold=c in (1, 8, 9), h='center' if c in (1, 4, 6, 7, 8, 9, 10, 13, 15, 20) else 'left')
        if c in (6, 7, 10): y.font = F(color='0000FF')
    fit(k_, r, vals, W)
for c in range(1, len(W) + 1): put(k_, 5 + n, c, None, bg=MID)
put(k_, 5 + n, 3, 'Total risk exposure', bold=True, bg=MID); put(k_, 5 + n, 14, f'=SUM(N5:N{4+n})', PESO, bold=True, bg=MID)
colour(k_, f'I5:I{4+n}', {'Critical': 'FF7C80', 'High': BAD, 'Medium': WARN, 'Low': GOOD}); colour(k_, f'T5:T{4+n}', {'Open': WARN, 'Monitoring': INFO, 'Closed': GOOD})
put(k_, sr, 1, 'Rating guide', bold=True, size=12, box=False, color=NAVY)
for c, t in [(1, 'Rating'), (2, 'Probability'), (3, 'Chance used'), (4, 'Impact')]: put(k_, sr + 1, c, t, bold=True, bg=NAVY, color='FFFFFF', h='center')
k_.merge_cells(start_row=sr + 1, start_column=4, end_row=sr + 1, end_column=9)
for i, (a_, b_, d_) in enumerate([('Rare', .1, 'Very small effect; no delay'), ('Unlikely', .3, 'Delay of 1-2 days or a small extra cost'), ('Possible', .5, 'Delay of 3-5 days, or one function is affected'), ('Likely', .7, 'Delay of more than a week, or a main function cannot be used'), ('Almost certain', .9, 'Records are lost or exposed, or the project may fail')]):
    k = sr + 2 + i; put(k_, k, 1, i + 1, h='center'); put(k_, k, 2, a_); put(k_, k, 3, b_, '0%', h='center').font = F(color='0000FF'); put(k_, k, 4, d_); k_.merge_cells(start_row=k, start_column=4, end_row=k, end_column=9); k_.row_dimensions[k].height = 27
    for c in range(5, 10): k_.cell(k, c).border = BOX
put(k_, sr, 11, 'Number of risks by level', bold=True, size=12, box=False, color=NAVY)
for i, lv in enumerate(['Critical', 'High', 'Medium', 'Low']): put(k_, sr + 1 + i, 11, lv); put(k_, sr + 1 + i, 12, f'=COUNTIF(I5:I{4+n},K{sr+1+i})', '0', h='center')
repeat(k_, 4, 'D5')

# ------------------------------------------------------------------ User stories
T = q(S_TC); t0, t1 = 13, 12 + len(tests); TR = lambda c: f'{T}!${c}${t0}:${c}${t1}'
W = [8, 8, 24, 40, 74, 10, 8, 26, 22, 8, 8, 9]
u = sheet(S_US, W, 'Part 3: Updated User Stories (Product Backlog)', 'Arranged by backlog priority. MoSCoW: Must = the system cannot be used without it, Should = important, Could = useful, Won\'t = not in this version. Story points use 1, 2, 3, 5, 8, 13 and were compared with US-03 (3 points). INVEST: each story gives one result to one user role (Independent, Valuable), has an agreed size (Estimable, Small), can still be discussed with the client (Negotiable) and has at least 2 criteria with test cases (Testable).')
head(u, 4, ['Priority Rank', 'US ID', 'Title', 'User Story', 'Acceptance Criteria (Given - When - Then)', 'MoSCoW', 'Story Points', 'Basis of Estimate', 'Implementation Status', 'WBS Code', 'Test Cases', 'Passed (final)'])
for i, s in enumerate(stories):
    r = 5 + i; ac = '\n'.join(f'AC{k}: Given {a_}, when {b_}, then {d_}.' for k, (a_, b_, d_) in enumerate(s['ac'], 1))
    art = 'an' if s['role'][0].lower() in 'aeiou' else 'a'; art = 'the' if s['role'] == 'Administrator' else art
    vals = [i + 1, s['id'], s['title'], f"As {art} {s['role']}, I want {s['want']}, so that {s['so']}.", ac, s['m'], s['pts'], s['why'], f'=IF(COUNTIFS({TR("B")},B{r},{TR("S")},"Failed")>0,"Implemented, defect open","Implemented")', s['wbs'], f'=COUNTIF({TR("B")},B{r})', f'=COUNTIFS({TR("B")},B{r},{TR("S")},"Passed")']
    for c, v in enumerate(vals, 1): put(u, r, c, v, bold=c == 2, h='center' if c in (1, 2, 6, 7, 10, 11, 12) else 'left')
    fit(u, r, vals, W)
ue = 4 + len(stories); r = ue + 1
for c in range(1, 13): put(u, r, c, None, bg=MID)
put(u, r, 3, 'Total', bold=True, bg=MID)
for c in (7, 11, 12): put(u, r, c, f'=SUM({L(c)}5:{L(c)}{ue})', '0', bold=True, h='center', bg=MID)
colour(u, f'F5:F{ue}', {'Must': BAD, 'Should': WARN, 'Could': GOOD}); colour(u, f'I5:I{ue}', {'Implemented': GOOD, 'Implemented, defect open': WARN})
r += 2; put(u, r, 2, 'Summary by priority', bold=True, size=12, box=False, color=NAVY); r += 1
for c, t in [(2, 'Priority'), (3, 'Stories'), (4, 'Story points')]: put(u, r, c, t, bold=True, bg=NAVY, color='FFFFFF', h='center')
for i, m in enumerate(['Must', 'Should', 'Could']): put(u, r + 1 + i, 2, m); put(u, r + 1 + i, 3, f'=COUNTIF(F5:F{ue},B{r+1+i})', '0', h='center'); put(u, r + 1 + i, 4, f'=SUMIF(F5:F{ue},B{r+1+i},G5:G{ue})', '0', h='center')
r += 6; put(u, r, 2, 'Won\'t have in this version', bold=True, size=12, box=False, color=NAVY); r += 1
for a_, b_ in [('Due dates and overdue alerts', 'The firm asked to remove due dates (Oct 2). The setting DTS_DEADLINES is off. Chapter 3 should be updated (DEF-004).'), ('Court filing step', 'On hold until the firm confirms the process.'), ('Finding a notarial number in the main search box', 'Available only in the Notarial Register page. Suggested for a later version.')]:
    put(u, r, 2, None); put(u, r, 3, a_); put(u, r, 4, b_); u.merge_cells(start_row=r, start_column=4, end_row=r, end_column=5); u.cell(r, 5).border = BOX; u.row_dimensions[r].height = 30; r += 1
repeat(u, 4, 'D5')

# ------------------------------------------------------------------ Evidence (placed after defects; built first to know the cells)
evw = [72, 3, 72]; order_ev = []; seen = set()
for t in tests:
    for e in res.get(t['id'], {}).get('evidence', []):
        if e not in seen and os.path.exists(os.path.join(ROOT, 'evidence', e + '.png')): seen.add(e); order_ev.append((t, e))
RE_SHOTS = ['TC-025_a', 'TC-025_c', 'TC-033', 'TC-012_a', 'TC-058_c']
first_run = list(order_ev); order_ev += [(next(t for t in tests if e.startswith(t['id'])), 'RETEST/' + e) for e in RE_SHOTS]
evcell = {}
for i, (t, e) in enumerate(order_ev): evcell.setdefault(t['id'], f'{"A" if i % 2 == 0 else "C"}{4 + (i // 2) * 3}')

# ------------------------------------------------------------------ Test cases
DEF_OF = {'TC-025': 'DEF-005', 'TC-033': 'DEF-006', 'TC-012': 'DEF-007', 'TC-058': 'DEF-008'}
NOTE = {'TC-021': 'DEF-001', 'TC-022': 'DEF-001', 'TC-052': 'DEF-002', 'TC-040': 'DEF-003', **DEF_OF}
def retest(i):
    x = ret.get(i)
    if not x: return 'Not re-run'
    s = f"{x['status']} ({x['at']})"
    if i in ('TC-025', 'TC-033', 'TC-012'): s += f"\n{DEF_OF[i]} corrected. {x['actual']}"
    elif i == 'TC-058': s += '\nDEF-008 corrected. The Clients page now says Deleted records.'
    elif i in NOTE: s += f'\n{NOTE[i]} is still corrected.'
    return s
W = [9, 8, 22, 7, 38, 11, 28, 34, 34, 36, 40, 48, 11, 14, 15, 18, 10, 40, 11]
t_ = sheet(S_TC, W, 'Part 4: Documented Test Cases', 'Expected results were written before execution. Tests were run in Google Chrome on a separate copy of the system (commit 9e2f718) with its own demo database, so no office record was touched. The steps were performed by a script that fills in the real pages, clicks the buttons and saves screenshots. Some checks also sent a request directly to the server, as stated in the steps. Status is the result of the first run. After the defects were corrected, all test cases were run again; see Re-test Result and Final Status.')
summ = [('Total test cases', f'=COUNTA(A{t0}:A{t1})', '0'), ('Passed', f'=COUNTIF(M{t0}:M{t1},"Passed")', '0'), ('Failed', f'=COUNTIF(M{t0}:M{t1},"Failed")', '0'), ('Blocked', f'=COUNTIF(M{t0}:M{t1},"Blocked")', '0'), ('Not executed', f'=COUNTIF(M{t0}:M{t1},"Not Executed")', '0'), ('Pass rate', '=IF(C5+C6=0,0,C5/(C5+C6))', PCT)]
for i, (a_, b_, f_) in enumerate([('After re-test', 'Result', None), ('Passed', f'=COUNTIF(S{t0}:S{t1},"Passed")', '0'), ('Failed', f'=COUNTIF(S{t0}:S{t1},"Failed")', '0'), ('Pass rate', '=H5/(H5+H6)', PCT)]): put(t_, 4 + i, 7, a_, bold=True, bg=MID); put(t_, 4 + i, 8, b_, f_, h='center', bold=True, bg=MID if i == 0 else None)
for i, (a_, b_, f_) in enumerate(summ):
    put(t_, 4 + i, 1, a_, bold=True, bg=MID); t_.merge_cells(start_row=4 + i, start_column=1, end_row=4 + i, end_column=2); t_.cell(4 + i, 2).border = BOX; put(t_, 4 + i, 3, b_, f_, h='center', bold=True)
for i, ty in enumerate(['Positive', 'Negative', 'Boundary', 'Integration', 'Security']): put(t_, 4 + i, 5, ty, bg=MID, bold=True); put(t_, 4 + i, 6, f'=COUNTIF(F{t0}:F{t1},E{4+i})', '0', h='center')
put(t_, 9, 5, 'User stories with 2 or more tests', bg=MID, bold=True); put(t_, 9, 6, f"=COUNTIF({q(S_US)}!K5:K{ue},\">=2\")", '0', h='center')
head(t_, 12, ['TC ID', 'US ID', 'User Story', 'AC', 'Acceptance Criterion', 'Test Type', 'Test Scenario', 'Preconditions', 'Test Data', 'Test Steps', 'Expected Result', 'Actual Result', 'Status', 'Executed By', 'Date and Time', 'Evidence', 'Defect ID', 'Re-test Result', 'Final Status'])
by = {s['id']: s for s in stories}
for i, t in enumerate(tests):
    r = t0 + i; x_ = res.get(t['id']); a_ = by[t['us']]['ac'][t['ac'] - 1]; ev = [e for tt, e in first_run if tt['id'] == t['id']]
    vals = [t['id'], t['us'], by[t['us']]['title'], f"AC{t['ac']}", f'Given {a_[0]}, when {a_[1]}, then {a_[2]}.', t['type'], t['title'], t['pre'], t['data'], '\n'.join(f'{k}. {v}' for k, v in enumerate(t['steps'], 1)), t['exp'], x_['actual'].replace('(DEF-03)', '(DEF-007)') if x_ else '', x_['status'] if x_ else 'Not Executed', f"=IF({q(S_COV)}!$B$12=\"\",\"(QA Tester)\",{q(S_COV)}!$B$12)", x_['at'] if x_ else '', ', '.join(ev), DEF_OF.get(t['id'], ''), retest(t['id']), f'=IF(LEFT(R{r},6)="Passed","Passed",IF(LEFT(R{r},6)="Failed","Failed",M{r}))']
    for c, v in enumerate(vals, 1):
        y = put(t_, r, c, ("'" + v if False else v), bold=c in (1, 13, 19), h='center' if c in (1, 2, 4, 6, 13, 17, 19) else 'left', size=9)
        if isinstance(v, str) and v.startswith('=') and c not in (14, 19): y.data_type = 's'
    if ev: t_.cell(r, 16).hyperlink = f"#{q(S_EV)}!{evcell[t['id']]}"; t_.cell(r, 16).font = F(size=9, color='0563C1', underline='single')
    fit(t_, r, vals, W, size=9)
for col in 'MS': colour(t_, f'{col}{t0}:{col}{t1}', {'Passed': GOOD, 'Failed': BAD, 'Blocked': WARN, 'Not Executed': 'E7E6E6'})
repeat(t_, 12, f'D{t0}')

# ------------------------------------------------------------------ Defects
W = [10, 10, 9, 34, 36, 34, 38, 10, 36, 38, 15, 34]
d = sheet(S_DEF, W, 'Part 4: Defects and Re-testing Results', 'DEF-001 to DEF-004 came from the Second Laboratory Examination and were checked again. DEF-005 to DEF-008 are new. The new defects were recorded first, then corrected on December 17, 2026. After that, all 73 test cases and 155 automated tests were run again.')
head(d, 4, ['Defect ID', 'Test Case', 'User Story', 'Description', 'Steps to Reproduce', 'Expected Result', 'Actual Result', 'Severity', 'Cause', 'Fix', 'Status', 'Re-testing Result'])
DEFS = [
 ('DEF-005', 'TC-025', 'US-08', 'Add party does nothing, so contracts and deeds cannot be recorded', '1. Go to Documents > Record Document\n2. Choose Contract / Agreement\n3. Click Add party', 'A party row appears and a client can be selected.', 'No row appears. Saving is refused because the document needs at least 2 parties.', 'High', 'The Parties card passes its data with @js inside a component attribute. Laravel does not process it there, so the page script stops with the error "addRow is not defined".', 'In documents/_form.blade.php line 107, move the x-data and x-effect code from the x-card tag to a normal div inside it. Add a browser test for Contract and Deed.', 'Closed', retest('TC-025')),
 ('DEF-006', 'TC-033', 'US-12', 'Recorded times are 8 hours behind the office time', '1. Note the office time\n2. Record a Hand over\n3. Read the time in the Tracking History', 'The time is the same as the office time.', res.get('TC-033', {}).get('actual', ''), 'Medium', 'config/app.php has the time zone fixed to UTC, so APP_TIMEZONE=Asia/Manila in .env is not used.', "Change the line to 'timezone' => env('APP_TIMEZONE', 'Asia/Manila'), then clear the config cache.", 'Closed', retest('TC-033') + ' Records made before the fix still show the old time.'),
 ('DEF-007', 'TC-012', 'US-16', 'The "No results" message shows HTML codes', "1. Search for ' OR 1=1 --\n2. Read the message", 'The message shows the text exactly as typed.', 'The message shows &#039; OR 1=1 -- instead of the apostrophe. TC-012 still passed because the text was handled safely.', 'Low', 'The text is converted to HTML codes twice: in search.blade.php and again in the empty-state component.', 'Pass the text as a bound value (:title) in search.blade.php. The same was done in the edit pages and delete messages.', 'Closed', retest('TC-012')),
 ('DEF-008', 'TC-058', 'US-19', 'The Clients page uses a different label for deleted records', '1. Sign in as Administrator\n2. Open Clients\n3. Read the button beside New Client', 'The button says Deleted records, the same as in Documents and Cases.', 'The button says Removed entries. Seen in screenshot TC-058_c. TC-058 still passed because it checks the restore only.', 'Low', 'DEF-002 was corrected in Documents, but the Clients page was not checked.', 'Use Deleted records in clients/index.blade.php and in the delete messages of ClientController and LegalCaseController.', 'Closed', retest('TC-058')),
 ('DEF-001', 'TC-021, TC-022', 'US-07', 'Opening a Closed case showed an error, and archiving was not possible', '1. Open a Closed case', 'The case opens and can be archived.', 'Second Laboratory Examination: Internal Server Error (500).', 'High', 'The archive routes were removed by the notification changes.', 'Restore the archive routes and rules.', 'Closed', '2026-12-11: Passed after the fix.\n2026-12-17: Passed again in TC-021 and TC-022.'),
 ('DEF-002', 'TC-052', 'US-19', 'Different labels for deleted records', '1. Compare the button in Documents and Cases', 'Both show Deleted records.', 'Second Laboratory Examination: Documents showed Removed records.', 'Low', 'The label was not updated in one page.', 'Use Deleted records in both pages.', 'Closed', '2026-12-11: Passed after the fix.\n2026-12-17: Passed again in TC-052. The Clients page was a separate defect (DEF-008).'),
 ('DEF-003', 'TC-040', 'US-14', 'A draft was saved as a new version of a supporting file', '1. Upload a supporting file\n2. Submit a draft for review', 'The draft starts its own version 1.', 'Second Laboratory Examination: the draft became version 2 of the supporting file.', 'Medium', 'The system used the newest file of any kind.', 'Continue only the file from the last submission.', 'Closed', '2026-12-11: Passed after the fix.\n2026-12-17: Passed again in TC-040.'),
 ('DEF-004', 'TC-048', 'US-17', 'The Dashboard has no overdue count, but Chapter 3 requires one', '1. Open the Dashboard', 'Chapter 3: overdue documents are shown.', 'No overdue count is shown.', 'Low', 'The firm asked to remove due dates (Oct 2), but Chapter 3 was not updated.', 'Update Chapter 3. No change in the system is needed.', 'Closed', 'Treated as a requirement change. US-17 was rewritten and TC-048 passed.'),
]
for i, v in enumerate(DEFS):
    for c, y in enumerate(v, 1): put(d, 5 + i, c, y, bold=c in (1, 8, 11), h='center' if c in (1, 2, 3, 8, 11) else 'left')
    fit(d, 5 + i, v, W)
de = 4 + len(DEFS); colour(d, f'H5:H{de}', {'High': BAD, 'Medium': WARN, 'Low': GOOD}); colour(d, f'K5:K{de}', {'Open': BAD, 'Closed': GOOD}); repeat(d, 4, 'B5')
put(d, de + 2, 4, 'Severity: High = a main function cannot be used. Medium = the function works but gives a wrong result. Low = wording or display only.', size=9, box=False); d.merge_cells(start_row=de + 2, start_column=4, end_row=de + 2, end_column=9); d.row_dimensions[de + 2].height = 15

# ------------------------------------------------------------------ Evidence sheet
e_ = sheet(S_EV, evw, 'Part 4: Testing Evidence', f'{len(order_ev)} screenshots taken by the test script on December 17, 2026. In the first run, the time inside the system is 8 hours behind because of DEF-006. The re-test screenshots are at the end.')
for i, (t, n_) in enumerate(order_ev):
    c, r = (1 if i % 2 == 0 else 3), 4 + (i // 2) * 3
    re_ = n_.startswith('RETEST/'); n_ = n_.split('/')[-1]
    put(e_, r, c, f"{'RE-TEST ' if re_ else ''}{n_}   |   {t['us']}   |   {(ret if re_ else res)[t['id']]['status']}\n{t['title']}", bold=True, bg=MID, size=9); e_.row_dimensions[r].height = 28
    im = Image.open(os.path.join(ROOT, 'evidence_retest' if re_ else 'evidence', n_ + '.png')).convert('RGB'); im.thumbnail((1000, 700), Image.LANCZOS); bio = io.BytesIO(); im.save(bio, 'JPEG', quality=68, optimize=True); bio.seek(0)
    pic = XImage(bio); pic.width, pic.height = 500, round(500 * im.height / im.width); e_.add_image(pic, f'{L(c)}{r+1}'); e_.row_dimensions[r + 1].height = pic.height * .75 + 4; e_.row_dimensions[r + 2].height = 8
e_.freeze_panes = 'A4'

# ------------------------------------------------------------------ Traceability
W = [8, 34, 10, 34, 18, 46, 9, 9, 9, 14, 14]
x = sheet(S_TR, W, 'Traceability Matrix', 'Each user story is linked to its work package, risks, test cases and defects. The counts are formulas from 4 Test Cases.')
head(x, 4, ['US ID', 'User Story', 'WBS Code', 'Work Package', 'Related Risks', 'Test Cases', 'Tests', 'Passed', 'Failed', 'Result', 'Defects'])
for i, s in enumerate(stories):
    r = 5 + i; rk = ', '.join(z_[0] for z_ in RISKS if s['id'] in z_[4]) or '-'; tc = ', '.join(t['id'] for t in tests if t['us'] == s['id']); df = ', '.join(z_[0] for z_ in sorted(DEFS) if z_[2] == s['id']) or '-'
    vals = [s['id'], f"=INDEX({q(S_US)}!$C$5:$C${ue},MATCH(A{r},{q(S_US)}!$B$5:$B${ue},0))", s['wbs'], f"=INDEX({W_}!$B$5:$B${TOT-1},MATCH(C{r},{W_}!$A$5:$A${TOT-1},0))", rk, tc, f'=COUNTIF({TR("B")},A{r})', f'=COUNTIFS({TR("B")},A{r},{TR("S")},"Passed")', f'=COUNTIFS({TR("B")},A{r},{TR("S")},"Failed")', f'=IF(H{r}=G{r},"All passed",IF(I{r}>0,"Has failed test","Incomplete"))', df]
    for c, v in enumerate(vals, 1): put(x, r, c, v, bold=c == 1, h='center' if c in (1, 3, 7, 8, 9, 10) else 'left')
    fit(x, r, [None, s['title'], None, 'x' * 55, rk, tc, None, None, None, None, df], W)
k = 5 + len(stories)
for c in range(1, 12): put(x, k, c, None, bg=MID)
put(x, k, 2, 'Total', bold=True, bg=MID)
for c in (7, 8, 9): put(x, k, c, f'=SUM({L(c)}5:{L(c)}{k-1})', '0', bold=True, h='center', bg=MID)
colour(x, f'J5:J{k-1}', {'All passed': GOOD, 'Has failed test': BAD, 'Incomplete': WARN}); repeat(x, 4, 'C5')

# ------------------------------------------------------------------ Cover summary
glance = [('Total estimated project cost', f'={CS}!B49', PESO), ('Planned start', f'={W_}!I{TOT}', DATE), ('Planned turnover', f'={W_}!J{TOT}', DATE), ('Total work hours', f'={W_}!E{TOT}', '#,##0'), ('Completed work (by hours)', f'={W_}!E{TOT+1}', PCT), ('Risks (High or Critical)', f"=COUNTA({q(S_RISK)}!A5:A{4+n})&\" (\"&COUNTIF({q(S_RISK)}!I5:I{4+n},\"High\")+COUNTIF({q(S_RISK)}!I5:I{4+n},\"Critical\")&\")\"", None), ('User stories / story points', f"=COUNTA({q(S_US)}!B5:B{ue})&\" / \"&{q(S_US)}!G{ue+1}", None), ('Tests passed: first run, after re-test', f'={T}!C5&" of "&{T}!C4&", then "&{T}!H5&" of "&{T}!C4', None), ('Open defects', f'=COUNTIF({q(S_DEF)}!K5:K{de},"Open")', '0')]
for i, (a_, b_, f_) in enumerate(glance): put(cov, GL + i, 1, a_, bold=True, bg=MID); put(cov, GL + i, 2, b_, f_)

wb._sheets = [wb[s] for s in (S_COV, S_WBS, S_GAN, S_COST, S_RISK, S_US, S_TC, S_DEF, S_EV, S_TR)]
wb.properties.creator = 'TriDevs'; wb.properties.title = 'IT 14/L Final Examination - Remitio DTS'
wb.calculation.fullCalcOnLoad = True
wb.save(OUT); print('saved', OUT, round(os.path.getsize(OUT) / 1048576, 1), 'MB', len(order_ev), 'screenshots', len(res), 'results')
