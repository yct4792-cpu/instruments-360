#!/usr/bin/env python3
"""Put app/ into one HTML file (for the private preview page)."""
import base64, json, re
from pathlib import Path
R = Path(__file__).resolve().parent.parent
APP = R / 'app'
html = (APP / 'index.html').read_text()
css = (APP / 'app.css').read_text()
html = html.replace('<link rel="stylesheet" href="app.css">', '<style>\n' + css + '</style>')
html = re.sub(r'<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n', '', html)
thumbs = {p.stem: 'data:image/jpeg;base64,' + base64.b64encode(p.read_bytes()).decode() for p in sorted((APP / 'img').glob('*.jpg'))}
def inline(m):
    code = (APP / m.group(1)).read_text().replace('</script', '<\\/script')
    pre = '<script>window.THUMBS=' + json.dumps(thumbs) + '</script>\n' if m.group(1) == 'js/app.js' else ''
    return pre + '<script>\n' + code + '\n</script>'
html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
(R / 'dist').mkdir(exist_ok=True)
(R / 'dist' / 'index.html').write_text(html)
print(len(html) // 1024, 'KB')
