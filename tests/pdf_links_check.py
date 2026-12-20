# يتحقق أن كل رابط داخلي في ملف PDF له وجهة موجودة، وأن كل وجهة تقع في الصفحة نفسها التي يقع فيها الهدف في الكتاب.
# الاستخدام: python3 tests/pdf_links_check.py book.pdf expected.json   (expected: { "id": رقم الصفحة المتوقع بدءًا من 1 })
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
for id_, page in exp.items():
    d = names.get('/' + id_)
    if d is None: bad.append(id_ + ': لا وجهة'); continue
    got = r.get_destination_page_number(d) + 1
    if got != page: bad.append('%s: الوجهة في الصفحة %d والهدف في %d' % (id_, got, page))
print('pages', len(r.pages), 'links', links, 'broken', sorted(set(broken)), 'wrong', bad)
sys.exit(1 if (links < 20 or broken or bad) else 0)
