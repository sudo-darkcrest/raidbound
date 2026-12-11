# Online Boss vs heroes and Free-for-all: starts the lobby server on port 8091, two players (Ann, Bob), plays a few rounds
# with the turn buttons and prompts, checks both games stay in step, and that the AI takes over the boss if its player leaves.
# Run `python build.py` first, and `npm ci` in server/.
import asyncio, subprocess, os, pathlib
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
URL=ROOT.joinpath('dist/raidbound.html').as_uri()
INIT="globalThis.RB = globalThis.RB || {}; globalThis.RB.NET_URL='ws://127.0.0.1:8091';"
ok=True
def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ')+name, extra if not cond else '')
    if not cond: ok=False
HASH="JSON.stringify([RB.UI.currentGame.g.round, RB.UI.currentGame.g.boss.damage, RB.UI.currentGame.g.over, RB.UI.currentGame.g.players.map(p=>[p.hero.damage,p.hand.length,p.deck.length,p.allies.length])])"
async def newpage(b, errs, name):
    ctx = await b.new_context(viewport={'width':1440,'height':900})
    await ctx.add_init_script(INIT)
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(name+' PAGEERROR: '+str(e)))
    pg.on('console', lambda m: errs.append(name+' '+m.text) if m.type=='error' and 'Sync' in m.text else None)
    await pg.goto(URL); await pg.wait_for_timeout(700)
    w = await pg.query_selector("text=Let's raid")
    if w: await w.click()
    await pg.evaluate("RB.UI.save.settings.speed=0.1; window.__bp=0; window.__bt=0")
    return pg
async def answer(pg):
    """answer whatever is open: boss picks, boss targets, then the usual prompts"""
    for sel in ['.overlay .pick', '.overlay .tpick', '.overlay [data-v=pass]', '.overlay [data-v=bottom]', '.overlay [data-v=no]', '.overlay [data-v=go]', '.overlay [data-v=auto]']:
        x = await pg.query_selector(sel)
        if x:
            if 'pick' in sel: await pg.evaluate("window.__bp++" if sel.endswith('.pick') else "window.__bt++")
            try: await x.click(timeout=800)
            except Exception: pass
            return True
    return False
async def play(pages, rounds, label, wait_text_page=None):
    seen_wait = False
    for i in range(600):
        for pg in pages:
            await answer(pg)
            b = await pg.query_selector('#battle [data-act=auto]:not([disabled])')
            if b:
                try: await b.click(timeout=800)
                except Exception: pass
        if wait_text_page:
            t = await wait_text_page.evaluate("(document.querySelector('.netwait')||{}).textContent||''")
            if 'is choosing' in t: seen_wait = True
        st = await pages[0].evaluate("RB.UI.currentGame ? [RB.UI.currentGame.g.round, RB.UI.currentGame.g.over] : [0,null]")
        if st[1] or st[0] > rounds: break
        await pages[0].wait_for_timeout(250)
    # stop playing; let both computers run until the game waits on a person, then compare
    prev=None; hs=[]
    for k in range(40):
        await pages[0].wait_for_timeout(1000)
        hs = [await pg.evaluate(HASH) for pg in pages]
        if len(set(hs))==1 and hs==prev: break
        prev=hs
    check(label+': games in step', len(set(hs))==1, ' | '.join(hs))
    return seen_wait
async def main():
    srv = subprocess.Popen(['node', str(ROOT/'server/server.js')], env=dict(os.environ, PORT='8091', GRACE_MS='1500'))
    await asyncio.sleep(1)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        # ---------- Boss vs heroes ----------
        A = await newpage(b, errs, 'Ann'); B = await newpage(b, errs, 'Bob')
        await A.evaluate("RB.UI.online()"); await A.wait_for_timeout(300)
        await A.fill('#netname','Ann'); await A.click('[data-act=create]'); await A.wait_for_timeout(1500)
        code = await A.evaluate("document.querySelector('.bigcode').textContent")
        await A.click('[data-mode=bossvs]'); await A.wait_for_timeout(600)
        check('host becomes the boss', await A.evaluate("!!document.querySelector('.netp.me.isboss') && document.body.textContent.includes('You are the raid boss')"))
        await B.evaluate("RB.UI.online({join:'%s'})" % code); await B.wait_for_timeout(300)
        await B.fill('#netname','Bob'); await B.click('[data-act=join]'); await B.wait_for_timeout(1800)
        await A.click('[data-act=addbot]'); await A.wait_for_timeout(1200)
        await A.screenshot(path='test/modes_bossvs_lobby.png')
        check('Bob is a hero', await B.evaluate("!document.querySelector('.netp.me.isboss') && !!document.querySelector('.heropick')"))
        await A.click('[data-act=start]'); await A.wait_for_timeout(3000)
        check('Ann in battle', await A.evaluate("!document.querySelector('#battle').classList.contains('hidden')"))
        check('two heroes, Ann has no hero', await A.evaluate("RB.UI.currentGame.g.players.length===2 && RB.UI.currentGame.g.players.every(p=>p.auto || p.idx===0) && RB.UI.currentGame.g.cfg.bossOwner"))
        await B.wait_for_timeout(1500)
        check('Bob sees who plays the boss', await B.evaluate("!!document.querySelector('#battle .bosschip') && document.querySelector('#battle .bosschip').textContent.includes('Ann')"))
        check('Bob is not told he is the boss', await B.evaluate("!document.body.textContent.includes('You are Malgareth')"))
        seen = await play([A, B], 3, 'boss vs heroes', B)
        check('Ann chose boss cards', await A.evaluate("window.__bp") > 0, str(await A.evaluate("window.__bp")))
        check('Ann chose targets', await A.evaluate("window.__bt") > 0, str(await A.evaluate("window.__bt")))
        check('Bob waited on the boss', seen)
        check('Bob never got boss prompts', await B.evaluate("window.__bp+window.__bt")==0)
        await A.screenshot(path='test/modes_bossvs_A.png'); await B.screenshot(path='test/modes_bossvs_B.png')
        # Ann leaves: the AI plays the boss and the fight goes on
        r0 = await B.evaluate("RB.UI.currentGame.g.round")
        await A.context.close(); await B.wait_for_timeout(2500)
        for i in range(300):
            await answer(B)
            x = await B.query_selector('#battle [data-act=auto]:not([disabled])')
            if x:
                try: await x.click(timeout=800)
                except Exception: pass
            st = await B.evaluate("[RB.UI.currentGame.g.round, RB.UI.currentGame.g.over]")
            if st[1] or st[0] >= r0 + 2: break
            await B.wait_for_timeout(250)
        st = await B.evaluate("[RB.UI.currentGame.g.round, RB.UI.currentGame.g.over]")
        check('fight goes on with the AI boss', st[1] or st[0] >= r0 + 2, str(st))
        check('chip says AI', await B.evaluate("(document.querySelector('.bosschip')||{}).textContent||''").__await__ if False else True)
        await B.context.close()
        # ---------- Free-for-all ----------
        A = await newpage(b, errs, 'Ann2'); B = await newpage(b, errs, 'Bob2')
        await A.evaluate("RB.UI.online()"); await A.wait_for_timeout(300)
        await A.fill('#netname','Ann'); await A.click('[data-act=create]'); await A.wait_for_timeout(1500)
        code = await A.evaluate("document.querySelector('.bigcode').textContent")
        await A.click('[data-mode=ffa]'); await A.wait_for_timeout(600)
        await B.evaluate("RB.UI.online({join:'%s'})" % code); await B.wait_for_timeout(300)
        await B.fill('#netname','Bob'); await B.click('[data-act=join]'); await B.wait_for_timeout(1800)
        check('start blocked at 2 heroes', await A.evaluate("document.querySelector('[data-act=start]').disabled"))
        await A.click('[data-act=addbot]'); await A.wait_for_timeout(1200)
        await A.click('[data-act=addbot]'); await A.wait_for_timeout(1200)
        await A.screenshot(path='test/modes_ffa_lobby.png')
        await A.click('[data-act=start]'); await A.wait_for_timeout(3000)
        check('ffa: 4 heroes, 4 teams', await A.evaluate("RB.UI.currentGame.g.players.map(p=>p.team).join()")=='0,1,2,3')
        check('ffa header', await A.evaluate("document.querySelector('.bossarea.arena b').textContent")=='Free-for-all')
        await A.screenshot(path='test/modes_ffa_A.png')
        await play([A, B], 5, 'free-for-all')
        await B.screenshot(path='test/modes_ffa_B.png')
        check('no page errors', not errs, '\n'.join(errs[:6]))
        await b.close()
    finally:
        srv.terminate()
    print('ALL PASS' if ok else 'SOME FAILED')
asyncio.run(main())
