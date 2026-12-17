# Stores already calculated formula results in the workbook, so previews that do not calculate still show numbers.
# Formulas are kept; Excel and Google Sheets recalculate them when the file is opened.
# Usage: python store_values.py <workbook.xlsx> <values.json>
import json, re, sys, zipfile
from html import escape
src, vals = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8'))
z = zipfile.ZipFile(src); data = {n: z.read(n) for n in z.namelist()}; infos = z.infolist(); z.close()
names = re.findall(r'<sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"', data['xl/workbook.xml'].decode())
rels = {}
for m in re.finditer(r'<Relationship [^>]*>', data['xl/_rels/workbook.xml.rels'].decode()):
    rels[re.search(r'Id="([^"]+)"', m.group(0)).group(1)] = re.search(r'Target="([^"]+)"', m.group(0)).group(1)
total = missing = 0
for name, rid in names:
    t = rels[rid].lstrip('/'); t = t if t.startswith('xl/') else 'xl/' + t; v = vals.get(name) or {}
    def sub(m):
        global total, missing
        attrs, f = m.group(1), m.group(2); ref = re.search(r'\br="([A-Z]+\d+)"', attrs).group(1); total += 1
        if ref not in v or v[ref] is None: missing += 1; return m.group(0)
        x = v[ref]; attrs = re.sub(r'\s+t="[^"]*"', '', attrs)
        if isinstance(x, str): return f'<c{attrs} t="str">{f}<v>{escape(x, quote=False)}</v></c>'
        return f'<c{attrs}>{f}<v>{x}</v></c>'
    data[t] = re.sub(r'<c([^>]*)>(<f>[^<]*</f>)<v\s*/?>(?:</v>)?</c>', sub, data[t].decode()).encode()
with zipfile.ZipFile(src, 'w', zipfile.ZIP_DEFLATED) as o:
    for i in infos: o.writestr(i.filename, data[i.filename])
print('formulas', total, 'without value', missing)
