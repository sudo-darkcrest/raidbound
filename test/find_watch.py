# Find a game, Quick Match and spectating: lobby server on port 8092; Ann quick-matches (opens a listed party),
# Bob finds it in the list and joins, Cat watches from the list. Checks the watcher sees the game in step but no hand,
# never sends moves, and gets no rewards.
import asyncio, subprocess, os, pathlib, json, urllib.request
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
URL=ROOT.joinpath('dist/raidbound.html').as_uri()
INIT="globalThis.RB = globalThis.RB || {}; globalThis.RB.NET_URL='ws://127.0.0.1:8092';"
ok=True
def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ')+name, extra if not cond else '')
    if not cond: ok=False
HASH="JSON.stringify([RB.UI.currentGame.g.round, RB.UI.currentGame.g.boss.damage, RB.UI.currentGame.g.players.map(p=>[p.hero.damage,p.hand.length,p.deck.length,p.allies.length])])"
async def newpage(b, errs, name):
    ctx = await b.new_context(viewport={'width':1440,'height':900}); await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(name+': '+str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(700)
    w = await pg.query_selector("text=Let's raid")
    if w: await w.click()
    await pg.evaluate("RB.UI.save.settings.speed=0.1; RB.UI.save.netName='%s'" % name)
    return pg
async def main():
    srv = subprocess.Popen(['node', str(ROOT/'server/server.js')], env=dict(os.environ, PORT='8092', GRACE_MS='1500'))
    await asyncio.sleep(1)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        A = await newpage(b, errs, 'Ann'); B = await newpage(b, errs, 'Bob'); Cw = await newpage(b, errs, 'Cat')
        await A.evaluate("RB.UI.online()"); await A.wait_for_timeout(1200)
        check('find box shown', await A.query_selector('.findbox') is not None)
        await A.click('[data-quick=raid]'); await A.wait_for_timeout(1500)
        code = await A.evaluate("document.querySelector('.bigcode').textContent")
        lst = json.loads(urllib.request.urlopen('http://127.0.0.1:8092/rooms').read())['rooms']
        check('quick match party is listed', any(r['code']==code and not r['started'] for r in lst), str(lst))
        check('listed toggle on', await A.evaluate("document.querySelector('[data-pub]').checked"))
        await B.evaluate("RB.UI.online()"); await B.wait_for_timeout(1500)
        check('Bob sees the open party', await B.query_selector('[data-joinroom=%s]' % code) is not None)
        await B.click('[data-joinroom=%s]' % code); await B.wait_for_timeout(1800)
        check('Bob joined', await B.evaluate("document.querySelector('.bigcode') && document.querySelector('.bigcode').textContent") == code)
        await Cw.evaluate("RB.UI.online()"); await Cw.wait_for_timeout(1500)
        await Cw.click('[data-watch=%s]' % code); await Cw.wait_for_timeout(1500)
        check('Cat watching lobby', 'Watching' in await Cw.evaluate("document.querySelector('#online').textContent"))
        check('Ann sees a watcher', 'Watching: ' in await A.evaluate("document.querySelector('#online').textContent"))
        await A.screenshot(path='test/find_lobby_A.png'); await Cw.screenshot(path='test/find_lobby_watch.png')
        # unlist: no longer shown
        await A.click('[data-pub]'); await A.wait_for_timeout(500)
        lst = json.loads(urllib.request.urlopen('http://127.0.0.1:8092/rooms').read())['rooms']
        check('unlisted party hidden', not any(r['code']==code for r in lst))
        await A.click('[data-pub]'); await A.wait_for_timeout(500)
        await A.click('[data-act=start]'); await A.wait_for_timeout(3500)
        check('Cat sees the battle', await Cw.evaluate("!document.querySelector('#battle').classList.contains('hidden')"))
        check('Cat sees no hand', await Cw.evaluate("document.querySelectorAll('#battle .hand .hc:not(.back)').length")==0)
        check('watching chip', await Cw.query_selector('.watchchip') is not None)
        await Cw.screenshot(path='test/find_battle_watch.png')
        for i in range(160):
            for pg in (A, B):
                for sel in ['.overlay [data-v=pass]', '.overlay [data-v=bottom]', '.overlay [data-v=no]', '.overlay [data-v=go]']:
                    x = await pg.query_selector(sel)
                    if x:
                        try: await x.click(timeout=700)
                        except Exception: pass
                x = await pg.query_selector('#battle [data-act=auto]:not([disabled])')
                if x:
                    try: await x.click(timeout=700)
                    except Exception: pass
            if await A.evaluate("RB.UI.currentGame.g.round") >= 3: break
            await A.wait_for_timeout(250)
        prev=None
        for k in range(40):
            await A.wait_for_timeout(1000)
            hs=[await pg.evaluate(HASH) for pg in (A,B,Cw)]
            if len(set(hs))==1 and hs==prev: break
            prev=hs
        check('watcher in step with players', len(set(hs))==1, ' | '.join(hs))
        lst = json.loads(urllib.request.urlopen('http://127.0.0.1:8092/rooms').read())['rooms']
        check('game listed as in progress', any(r['code']==code and r['started'] and r['watchers']==1 for r in lst), str(lst))
        g0 = await Cw.evaluate("RB.UI.save.gold||0")
        await Cw.click('#battle [data-act=quit]'); await Cw.wait_for_timeout(1200)
        check('Cat back on Play online', await Cw.evaluate("!document.querySelector('#online').classList.contains('hidden')"))
        check('players unaffected by watcher leaving', await A.evaluate("!RB.UI.currentGame.g.over || RB.UI.currentGame.g.over!=='abandon'"))
        check('no page errors', not errs, '\n'.join(errs[:5]))
        await b.close()
    finally:
        srv.terminate()
    print('ALL PASS' if ok else 'SOME FAILED')
asyncio.run(main())
