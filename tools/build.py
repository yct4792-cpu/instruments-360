#!/usr/bin/env python3
"""Copy src/ to app/, list the instrument scripts, draw the icons, write the manifest and service worker, zip it."""
import hashlib, json, shutil, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
R = Path(__file__).resolve().parent.parent
SRC, APP = R / 'src', R / 'app'
shutil.rmtree(APP, ignore_errors=True)
shutil.copytree(SRC, APP)

items = sorted((p.name for p in (SRC / 'js').glob('i-*.js')), key=lambda n: (n != 'i-erhu.js', n))
html = (APP / 'index.html').read_text()
import re
html = re.sub(r'(<script src="js/i-[^"]+"></script>\n)+', '', html)
html = html.replace('<!--ITEMS-->\n', ''.join('<script src="js/%s"></script>\n' % n for n in items))
(APP / 'index.html').write_text(html)

def icon(size, mask=False):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], 0 if mask else 220, fill=(154, 52, 18, 255))
    k = .78 if mask else .98
    def p(x, y): return (512 + (x - 512) * k, 512 + (y - 512) * k)
    w = (255, 250, 240, 255)
    d.polygon([p(392, 250), p(790, 160), p(790, 290), p(392, 380)], fill=w)
    d.polygon([p(392, 300), p(456, 290), p(456, 730), p(392, 730)], fill=w)
    d.polygon([p(726, 220), p(790, 205), p(790, 650), p(726, 650)], fill=w)
    d.ellipse([*p(215, 640), *p(456, 830)], fill=w)
    d.ellipse([*p(549, 560), *p(790, 750)], fill=(255, 196, 61, 255))
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(APP / 'icon-192.png')
icon(512).save(APP / 'icon-512.png')
icon(512, True).save(APP / 'icon-mask-512.png')
icon(180, True).convert('RGB').save(APP / 'apple-touch-icon.png')
(APP / 'manifest.webmanifest').write_text(json.dumps({
    "id": "./", "name": "乐器 360 · Instruments 360", "short_name": "乐器360", "start_url": "./", "scope": "./",
    "display": "standalone", "background_color": "#f8f4ec", "theme_color": "#9a3412",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-mask-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False))
(APP / '.nojekyll').write_text('')
files = sorted(str(p.relative_to(APP)) for p in APP.rglob('*') if p.is_file() and p.name != '.nojekyll')
v = hashlib.sha1(b''.join((APP / f).read_bytes() for f in files)).hexdigest()[:8]
(APP / 'sw.js').write_text("""const C='mi360-%s',F=%s;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('mi360-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
""" % (v, json.dumps(['./'] + files)))
with zipfile.ZipFile(R / 'instruments-360-app.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(APP.rglob('*')):
        if p.is_file():
            z.write(p, str(p.relative_to(APP)))
print('built', v, len(files) + 1, 'files', sum((APP / f).stat().st_size for f in files) // 1024, 'KB', len(items), 'item files')
