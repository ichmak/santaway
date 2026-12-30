import sys
from pathlib import Path
from urllib.parse import urlsplit
from html import escape
import segno

url = sys.argv[1]
parts = urlsplit(url)
if parts.scheme != 'https' or not parts.hostname or parts.fragment or parts.query:
    sys.exit('Укажите HTTPS-адрес без параметров и фрагмента')
recipient = input('Для кого (в родительном падеже): ').strip()
out = Path('private')
out.mkdir(exist_ok=True)
qr = segno.make_qr(url, error="h")
for extension in ['png', 'svg']:
    qr.save(str(out / ('qr.' + extension)), scale=16, border=4)
(out / 'card.html').write_text(f'''<!doctype html><meta charset="utf-8">
<title>Santa Express</title>
<style>
@page{{size:A6 portrait;margin:0}}
body{{margin:0;width:105mm;height:148mm;padding:6mm;box-sizing:border-box;
font:12pt Georgia,serif;color:#13294b;text-align:center;background:#fffbef;
-webkit-print-color-adjust:exact;print-color-adjust:exact}}
main{{border:4px double #ae823c;height:100%;box-sizing:border-box}}
h1{{font:italic bold 26pt Georgia;margin:2mm}}
h2{{font: bold 10pt sans-serif;letter-spacing:1.6pt;margin:9mm auto 5mm;color:#96372d}}
img{{width:52mm;display:block;margin:4mm auto}}
i{{color:#815723}}
</style>
<main><h2>СОВЕРШЕННО СЕКРЕТНО</h2>✦　Северный полюс　✦
<h1>Santa Express</h1>Персональное сообщение для {escape(recipient)}
<img src="qr.svg" alt="QR"><i>Открыть в новогоднюю ночь.</i></main>''')
