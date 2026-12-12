# Bake the Six Paths drawn art (heroes, their level skins, cards) to gen/*.webp so the game shows plain images
# instead of drawing heavy SVGs live. A painting saved later with ingest.py simply replaces the file.
# Run after build.py:  python3 tools/bake_paths.py   (then build again)
import asyncio, base64, io, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright
root = pathlib.Path(__file__).resolve().parent.parent; gen = root / 'gen'
painted = set((root / 'gemini' / 'in_game.json').read_text().split('"')[1::2]) if (root / 'gemini' / 'in_game.json').exists() else set()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto((root / 'dist' / 'raidbound.html').as_uri()); await pg.wait_for_timeout(1500)
        jobs = await pg.evaluate("""() => { const out = [];
          for (const h of RB.PATH_HEROES) out.push(['c:' + h, h, RB.HEROES[h].art]);
          for (const [k, s] of Object.entries(RB.LEVEL_SKINS)) if (s.art) out.push(['skin:' + k, 'skin_' + k, s.art, s.hero]);
          for (const d of Object.values(RB.CARDS)) if (d.pack === 'paths') out.push(['c:' + d.id, d.id, d.art]);
          return out; }""")
        n = 0
        for job in jobs:
            key, name, spec = job[:3]
            f = gen / f'{name}.webp'
            if len(job) > 3 and job[3] in painted: continue  # painted heroes get their skins from skins/make_exalted.py
            if name in painted or (f.exists() and '--force' not in sys.argv and not name.startswith('skin_')): continue
            data = await pg.evaluate("""async ([key, spec]) => { const svg = RB.ART.svg(Object.assign({}, spec, { img: false }), key);
              const m = svg.match(/viewBox="0 0 (\\d+) (\\d+)"/); const W = +m[1], H = +m[2], k = 3;
              const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
              const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; c.getContext('2d').drawImage(img, 0, 0, W * k, H * k); return c.toDataURL('image/png'); }""", [key, spec])
            Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB').save(f, 'WEBP', quality=82, method=6); n += 1
        print('baked', n, 'of', len(jobs)); await b.close()
asyncio.run(main())
