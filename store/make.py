"""Makes the Play Store pictures from the assembled app. Run after `npm test` has built www-test/."""
import http.server, threading, json
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='www-test',**k)
    def log_message(s,*a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8124),Q).serve_forever,daemon=True).start()
U='http://127.0.0.1:8124/'
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':432,'height':768},device_scale_factor=2.5,locale='en-NZ',timezone_id='Pacific/Auckland',is_mobile=True,has_touch=True,color_scheme='light'); c.set_default_timeout(6000)
    g=c.new_page(); g.clock.install(time='2026-12-26T18:05:00+13:00'); g.goto(U+'index.html'); g.wait_for_timeout(800)
    act=lambda a: g.locator(f'[data-act="{a}"]:visible').first.click()
    tab=lambda t: (g.evaluate("t=>document.querySelector(`[data-tab=\"${t}\"]`).click()",t),g.wait_for_timeout(500))
    def shot(n,top=True): g.evaluate("document.querySelector('#toast').hidden=true"); g.evaluate("scrollTo(0,0)") if top else None; g.wait_for_timeout(500); g.screenshot(path=f'store/screenshot-{n}.png')
    act('ob-skip'); tab('settings'); act('sample-load'); g.wait_for_timeout(1500)
    g.evaluate("""()=>{const k='first-responder-fit-v1',s=JSON.parse(localStorage[k]);[s.workouts,s.runs,s.body].forEach(a=>a.forEach(x=>delete x.sample));s.settings.installHide=1;s.runs.forEach(r=>{r.name=r.name.replace('Sunday long run','Long run')});s.settings.lastBackup=Date.now();localStorage[k]=JSON.stringify(s)}"""); g.reload(); g.wait_for_timeout(700)
    shot('1-workout')
    act('r-start') if g.locator('[data-act="r-start"]:visible').count() else g.locator('button:has-text("Start"):visible').nth(1).click()
    g.wait_for_timeout(500)
    for _ in range(2): g.locator('.set:not(.done) [data-act="done"]:visible, [data-act="tick"]:visible, .set [data-act="set-done"]:visible').first.click(); g.wait_for_timeout(300)
    g.clock.run_for(24000); shot('2-live')
    g.evaluate("()=>{const k='first-responder-fit-v1',s=JSON.parse(localStorage[k]);s.active=null;localStorage[k]=JSON.stringify(s)}"); g.reload(); g.wait_for_timeout(600)
    tab('run'); g.locator('[data-act="open-run"]').nth(1).scroll_into_view_if_needed(); g.evaluate("scrollBy(0,420)"); shot('3-runs',False); tab('history'); shot('4-history'); tab('steps'); shot('5-body'); tab('videos'); shot('6-watch'); tab('workout')
    act('vid-open'); g.wait_for_timeout(300); g.locator('[data-act="study"][data-k="1"]').first.click(); g.wait_for_timeout(1800); shot('7-study')
    # icon and banner
    svg=open('app/icon.svg').read()
    i=b.new_page(viewport={'width':512,'height':512}); i.set_content('<body style="margin:0">'+svg.replace('rx="112"','rx="0"').replace('<svg ','<svg width="512" height="512" style="display:block" ')); i.screenshot(path='store/icon-512.png')
    n=b.new_page(viewport={'width':1024,'height':500}); n.goto(U+'fonts/fonts.css')
    n.set_content('''<link rel="stylesheet" href="/fonts/fonts.css"><style>body{margin:0;width:1024px;height:500px;overflow:hidden;background:linear-gradient(165deg,#ffd9e4,#ffe6cc 18%,#fff5c2 36%,#d9f5d9 54%,#d3e9ff 72%,#e6dcff 90%,#f6d9ff);color:#1d1a2e;display:flex;align-items:center;gap:52px;padding:0 80px;box-sizing:border-box}svg{width:236px;height:236px;flex:none}h1{font:700 74px/1.02 "Bricolage Grotesque";margin:0;letter-spacing:-1px}p{font:400 31px/1.35 "Atkinson Hyperlegible";margin:20px 0 0;color:#3d3852}i{position:absolute;left:0;right:0;bottom:0;height:16px;background:linear-gradient(90deg,#e8384f,#f28c28,#f5c400,#2fb35c,#2d7fe0,#7a4fd0,#d9479a)}</style>'''+svg+'<div><h1>First Responder Fit</h1><p>Train for the job.<br>Study between sets.</p></div><i></i>'); n.wait_for_timeout(700); n.screenshot(path='store/banner-1024x500.png')
    b.close()
