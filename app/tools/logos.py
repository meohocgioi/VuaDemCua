"""Ghép logo ngân hàng từ app cũ thành một ảnh duy nhất, tách từng logo cho widget và sinh src/js/banks.js.
Chạy từ thư mục gốc của repo: python3 app/tools/logos.py"""
import json
import os
from PIL import Image

CELL, COLS = 144, 6
src = open('banks.js', encoding='utf8').read()
banks = json.loads(src[src.index('['):src.rindex(']') + 1])
# Ngân hàng app cũ chưa có. Thêm xuống cuối để vị trí các logo cũ không đổi.
banks += [
    {'n': 'Standard Chartered', 'f': 'Standard Chartered Việt Nam', 'logo': 'app/tools/logos/standard-chartered.png', 'a': ['SCVN', 'Stanchart']},
]
with_logo = [b for b in banks if b['logo']]
rows = -(-len(with_logo) // COLS)
sheet = Image.new('RGB', (COLS * CELL, rows * CELL), 'white')
for i, b in enumerate(with_logo):
    pad = 0 if b.get('t') else 18
    size = CELL - 2 * pad
    im = Image.open(b['logo']).convert('RGBA').resize((size, size), Image.LANCZOS)
    sheet.paste(im, (i % COLS * CELL + pad, i // COLS * CELL + pad), im)
sheet.save('app/src/static/banks.webp', quality=88, method=6)
# Widget trên iPhone tải từng logo riêng: src/static/logo/<vị trí>.png
os.makedirs('app/src/static/logo', exist_ok=True)
for i in range(len(with_logo)):
    x, y = i % COLS * CELL, i // COLS * CELL
    sheet.crop((x, y, x + CELL, y + CELL)).quantize(128).save(f'app/src/static/logo/{i}.png', optimize=True)

order = {b['n']: i for i, b in enumerate(with_logo)}
lines = [json.dumps([b['n'], b['f'], order.get(b['n'], -1), sorted(set(b['a']))], ensure_ascii=False) for b in banks]
open('app/src/js/banks.js', 'w', encoding='utf8').write(
    '// Sinh tự động bởi tools/logos.py. Mỗi dòng: tên, tên đầy đủ, vị trí logo trong banks.webp, tên gọi khác.\n'
    f'export const LOGO_COLS = {COLS};\nexport const LOGO_ROWS = {rows};\nexport const BANKS = [\n  ' + ',\n  '.join(lines) + ',\n];\n')
