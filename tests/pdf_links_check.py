# يتحقق أن كل رابط داخلي في ملف PDF له وجهة موجودة، وأن الوجهة تقع في الصفحة التي فيها النص المقصود.
# الاستخدام: python3 tests/pdf_links_check.py book.pdf expected.json   (expected: { "id": "نص يجب أن يظهر في صفحة الهدف" })
import json, sys
from pypdf import PdfReader
r = PdfReader(sys.argv[1]); exp = json.load(open(sys.argv[2], encoding='utf-8'))
names = r.named_destinations
links = 0; broken = []
for pg in r.pages:
    for a in (pg.get('/Annots') or []):
        a = a.get_object()
        if a.get('/Subtype') != '/Link': continue
        links += 1
        act = a.get('/A'); tgt = (act.get_object().get('/D') if act is not None else a.get('/Dest'))
        if str(tgt) not in names: broken.append(str(tgt))
bad = []
for id_, snippet in exp.items():
    d = names.get('/' + id_)
    if d is None: bad.append(id_ + ': لا وجهة'); continue
    page = r.pages[r.get_destination_page_number(d)]
    text = (page.extract_text() or '').replace('\u200f', '').replace('\u200e', '')
    if snippet not in text and snippet not in text.replace('\n', ' ') and snippet[::-1] not in text: bad.append(id_ + ': النص «' + snippet + '» ليس في الصفحة المقصودة')
print('links', links, 'broken', sorted(set(broken)), 'wrong', bad)
sys.exit(1 if (links < 30 or broken or bad) else 0)
