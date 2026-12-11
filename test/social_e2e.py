# Friends, invites, ranked 1v1, trading and leaderboards end to end: a local accounts server (8799) and lobby server (8093),
# two players in two browsers. Run `python build.py` first.
import asyncio, subprocess, os, pathlib, shutil, json
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
URL=ROOT.joinpath('dist/raidbound.html').as_uri()
INIT="globalThis.RB = globalThis.RB || {}; globalThis.RB.NET_URL='ws://127.0.0.1:8093'; localStorage.setItem('raidbound.acctUrl','http://127.0.0.1:8799');"
ok=True
def check(name, cond, extra=''):
    global ok
    print(('PASS ' if cond else 'FAIL ')+name, extra if not cond else '')
    if not cond: ok=False
async def newpage(b, errs, name):
    ctx = await b.new_context(viewport={'width':1440,'height':900}); await ctx.add_init_script(INIT)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(name+': '+str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(800)
    w = await pg.query_selector("text=Let's raid")
    if w: await w.click()
    await pg.evaluate("RB.UI.save.settings.speed=0.1")
    return pg
async def main():
    shutil.rmtree('/tmp/acct_e2e', ignore_errors=True)
    acct = subprocess.Popen(['node', str(ROOT/'accounts/accounts.js')], env=dict(os.environ, PORT='8799', DATA_DIR='/tmp/acct_e2e', ALLOW_ORIGINS='*'))
    lob = subprocess.Popen(['node', str(ROOT/'server/server.js')], env=dict(os.environ, PORT='8093', GRACE_MS='1500'))
    await asyncio.sleep(1.2)
    try:
      async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errs=[]
        A = await newpage(b, errs, 'Ann'); B = await newpage(b, errs, 'Bob')
        # accounts (the login dialog asks nothing for a brand-new account)
        await A.evaluate("RB.ACCOUNT.login('Ann_e2e','password1',true)"); await B.evaluate("RB.ACCOUNT.login('Bob_e2e','password1',true)")
        await A.wait_for_timeout(1200)
        check('logged in', await A.evaluate("RB.ACCOUNT.user()")=='Ann_e2e' and await B.evaluate("RB.ACCOUNT.user()")=='Bob_e2e')
        # friends via the Social screen
        await A.evaluate("RB.UI.social('friends')"); await A.wait_for_timeout(800)
        check('social screen', await A.query_selector('#social .addf') is not None)
        await A.fill('#addfriend','Bob_e2e'); await A.click('[data-s=addfriend]'); await A.wait_for_timeout(800)
        await B.evaluate("RB.UI.social('friends')"); await B.wait_for_timeout(800)
        check('Bob sees request', await B.query_selector('[data-s=accept][data-user=Ann_e2e]') is not None)
        await B.click('[data-s=accept][data-user=Ann_e2e]'); await B.wait_for_timeout(800)
        await A.screenshot(path='test/social_friends_A.png')
        # Ann opens a party and invites Bob
        await A.evaluate("RB.UI.online()"); await A.wait_for_timeout(500)
        await A.click('[data-act=create]'); await A.wait_for_timeout(1500)
        code = await A.evaluate("document.querySelector('.bigcode').textContent")
        await A.evaluate("RB.UI.social('friends')"); await A.wait_for_timeout(900)
        await A.click('[data-s=invite][data-user=Bob_e2e]'); await A.wait_for_timeout(500)
        await B.evaluate("RB.UI.socialPing()"); await B.wait_for_timeout(1500)
        check('Bob gets an invite pop-up', await B.query_selector('.invitepop') is not None)
        await B.screenshot(path='test/social_invite_B.png')
        await B.click('.invitepop [data-i=join]'); await B.wait_for_timeout(2000)
        check('Bob joined from invite', await B.evaluate("(document.querySelector('.bigcode')||{}).textContent")==code)
        await A.click('[data-act=leave]'); await B.click('[data-act=leave]'); await A.wait_for_timeout(500)
        # trading: Ann gives Bob a card she owns for one he owns
        give = await A.evaluate("Object.keys(RB.UI.save.owned).find(id=>RB.UI.save.owned[id]>=2)")
        want = await B.evaluate("Object.keys(RB.UI.save.owned).find(id=>RB.UI.save.owned[id]>=2 && id!=='%s')" % give)
        a0 = await A.evaluate("[RB.UI.save.owned['%s']||0, RB.UI.save.owned['%s']||0]" % (give, want))
        b0 = await B.evaluate("[RB.UI.save.owned['%s']||0, RB.UI.save.owned['%s']||0]" % (give, want))
        await A.evaluate("RB.UI.social('trades')"); await A.wait_for_timeout(900)
        await A.click('[data-s=newdeal]'); await A.wait_for_timeout(300)
        name = await A.evaluate("RB.CARDS['%s'].name" % give)
        await A.fill('#cardsearch', name); await A.wait_for_timeout(300)
        await A.click('.dealpick [data-id=%s]' % give); await A.wait_for_timeout(200)
        await A.click('[data-s=side][data-side=want]'); await A.wait_for_timeout(200)
        wname = await A.evaluate("RB.CARDS['%s'].name" % want)
        await A.fill('#cardsearch', wname); await A.wait_for_timeout(300)
        await A.click('.dealpick [data-id=%s]' % want); await A.wait_for_timeout(200)
        await A.screenshot(path='test/social_trade_A.png')
        await A.click('[data-s=senddeal]'); await A.wait_for_timeout(900)
        check('Ann card set aside', await A.evaluate("RB.UI.save.owned['%s']||0" % give)==a0[0]-1)
        await B.evaluate("RB.UI.social('trades')"); await B.wait_for_timeout(900)
        check('Bob sees offer', await B.query_selector('[data-s=taccept]') is not None)
        await B.click('[data-s=taccept]'); await B.wait_for_timeout(500); await B.click('.overlay [data-v=yes]'); await B.wait_for_timeout(1500)
        b1 = await B.evaluate("[RB.UI.save.owned['%s']||0, RB.UI.save.owned['%s']||0]" % (give, want))
        check('Bob got and gave', b1[0]==b0[0]+1 and b1[1]==b0[1]-1, str(b0)+' -> '+str(b1))
        await A.evaluate("RB.UI.socialPing()"); await A.wait_for_timeout(1800)
        a1 = await A.evaluate("[RB.UI.save.owned['%s']||0, RB.UI.save.owned['%s']||0]" % (give, want))
        check('Ann received', a1[0]==a0[0]-1 and a1[1]==a0[1]+1, str(a0)+' -> '+str(a1))
        # ranked 1v1 through Quick Match
        await A.evaluate("RB.UI.onlineQuick('ranked')"); await A.wait_for_timeout(1800)
        await B.evaluate("RB.UI.onlineQuick('ranked')"); await B.wait_for_timeout(2200)
        check('same ranked lobby', await A.evaluate("(document.querySelector('.bigcode')||{}).textContent")==await B.evaluate("(document.querySelector('.bigcode')||{}).textContent"))
        await A.screenshot(path='test/social_ranked_lobby.png')
        host = A if await A.query_selector('[data-act=start]') else B
        await host.click('[data-act=start]'); await A.wait_for_timeout(3000)
        check('ranked game started', await A.evaluate("!!(RB.UI.currentGame && RB.UI.currentGame.g.cfg.ranked)"))
        for i in range(900):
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
            if await A.evaluate("!!(RB.UI.currentGame && RB.UI.currentGame.g.over)"): break
            await A.wait_for_timeout(250)
        await A.wait_for_timeout(4000)
        ra = await A.evaluate("(document.querySelector('.rankres')||{}).textContent||''")
        rb = await B.evaluate("(document.querySelector('.rankres')||{}).textContent||''")
        check('rating shown after match', 'Rating' in ra or 'Rating' in rb, ra+' | '+rb)
        await A.screenshot(path='test/social_ranked_end.png')
        await A.evaluate("RB.UI.social('ranked')"); await A.wait_for_timeout(1200)
        check('ladder lists both', await A.evaluate("document.querySelectorAll('.ladder tr').length")==3)
        await A.screenshot(path='test/social_ranked_tab.png')
        # leaderboard
        await A.evaluate("RB.ACCOUNT.api('POST','/api/board/submit',{raid:'crypt',diff:'normal',rounds:8,dmg:140,size:1,heroes:['aldric'],party:['Ann']})")
        await A.evaluate("RB.UI.social('boards')"); await A.wait_for_timeout(1200)
        check('board shows Ann', 'Ann_e2e' in await A.evaluate("document.querySelector('#social').textContent"))
        await A.screenshot(path='test/social_boards.png')
        check('no page errors', not errs, '\n'.join(errs[:5]))
        await b.close()
    finally:
        acct.terminate(); lob.terminate()
    print('ALL PASS' if ok else 'SOME FAILED')
asyncio.run(main())
