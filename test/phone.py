"""Things found while testing on a phone: photos in History, flashcards on small or large-text screens, sound beside other music, CAD's music."""
import http.server, threading, sys
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='www-test',**k)
    def log_message(s,*a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8126),Q).serve_forever,daemon=True).start()
bad=[]
def ok(n,c,x=''):
    print(('PASS ' if c else 'FAIL ')+n,x if not c else '')
    if not c: bad.append(n)
SEED="""()=>{const k='first-responder-fit-v1',s=JSON.parse(localStorage[k]),b=Date.now(),T=[[-36.85,174.76],[-36.84,174.77]];
 s.workouts=[{id:'w9',name:'Legs',start:b-36e5,end:b,items:[{exId:s.routines[0].items[0].exId,rest:60,sets:[{type:'n',w:80,r:5,done:true}]}]}];s.runs=[{id:'r1',type:'walk',name:'My walk',start:b-9e6,end:b-8e6,mov:960000,dist:1500,thumb:T,best:{}}];localStorage[k]=JSON.stringify(s)}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); errs=[]
    def page(w=384,h=780,z=1):
        c=b.new_context(viewport={'width':w,'height':h},locale='en-NZ',timezone_id='Pacific/Auckland',has_touch=True,is_mobile=True); c.set_default_timeout(5000)
        c.route('**/*',lambda r: r.continue_() if '127.0.0.1' in r.request.url or r.request.url.startswith(('blob','data')) else r.abort())
        g=c.new_page(); g.on('pageerror',lambda e: errs.append(str(e)))
        if z!=1: c.new_cdp_session(g).send('Page.setFontSizes',{'fontSizes':{'standard':int(16*z)}})
        g.goto('http://127.0.0.1:8126/index.html'); g.wait_for_timeout(600); g.locator('[data-act="ob-skip"]').click(); return g
    def study(g,k,t):
        g.locator('[data-act="vid-open"]').first.click(); g.wait_for_timeout(200); g.locator(f'[data-act="study"][data-k="{k}"]').first.click(); g.wait_for_timeout(1300); return [x for x in g.frames if f'/{t}/' in x.url][0]
    g=page(); act=lambda a,n=0:(g.locator(f'[data-act="{a}"]:visible').nth(n).click(),g.wait_for_timeout(350)); tab=lambda t:(g.locator(f'[data-tab="{t}"]:visible').first.click(),g.wait_for_timeout(350))
    g.evaluate(SEED); g.reload(); g.wait_for_timeout(700); tab('history')
    for kind,o in (('walk','open-run'),('workout','open-workout')):
        act(o)
        with g.expect_file_chooser() as fc: act('photo-lib')
        fc.value.set_files('app/icon-512.png'); g.wait_for_timeout(1200); g.evaluate("__back()"); g.wait_for_timeout(200)
        W=lambda s: g.evaluate("s=>{const i=document.querySelector(s);return i?i.naturalWidth:0}",s)
        ok(f'{kind}: photo shows on its page',W('.ph-big img')==512); 
        if kind=='walk': g.evaluate('scrollTo(0,0)'); g.wait_for_timeout(150); g.screenshot(path='/tmp/ph1.png')
        g.evaluate("__back()"); g.wait_for_timeout(300); tab('history')
    ok('both photos show in History',g.evaluate("[...document.querySelectorAll('.ph-th')].filter(i=>i.naturalWidth>0).length")==2); g.locator('.ph-th').first.scroll_into_view_if_needed(); g.screenshot(path='/tmp/ph2.png')
    g.reload(); g.wait_for_timeout(700); tab('history'); ok('still there after reopening the app',g.evaluate("[...document.querySelectorAll('.ph-th')].filter(i=>i.naturalWidth>0).length")==2)
    act('open-run'); act('photo-del'); act('ok'); g.evaluate("__back()"); g.wait_for_timeout(300); ok('photo can be removed',g.locator('.ph-th').count()==1)
    tab('workout')
    # sound
    LOG="n=>__log.filter(x=>x[0]===n)"; f=study(g,1,'spell'); PL="()=>[...document.querySelectorAll('audio')].filter(a=>!a.paused).map(a=>a.id||a.src.split('/').pop())"
    f.evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))"); g.wait_for_timeout(900)
    ok('lobby music plays, and keeps time',f.evaluate(PL)==['lobbyMusic'] and f.evaluate("document.getElementById('lobbyMusic').currentTime")>.2)
    ok('without taking the speaker from other apps',f.evaluate("HTMLMediaElement.prototype.play.call.length>=0&&document.getElementById('lobbyMusic').played.length")==0 and not g.evaluate(LOG,'hold'))
    f.evaluate("()=>{const u=new SpeechSynthesisUtterance('koh');speechSynthesis.speak(u)}"); g.wait_for_timeout(700); h=g.evaluate(LOG,'hold'); ok('reading aloud turns other music down, then gives it back',len(h)==1 and h[0][1][0]['pause'] is False and len(g.evaluate(LOG,'release'))==1,h)
    f.evaluate("navigator.audioSession.type='playback'"); f.evaluate("document.getElementById('hostSay').play()"); g.wait_for_timeout(500); ok('"pause my music" setting pauses it',g.evaluate(LOG,'hold')[-1][1][0]['pause'] is True)
    f.evaluate("document.querySelectorAll('audio').forEach(a=>a.pause())"); g.wait_for_timeout(500); ok('and lets it carry on afterwards',len(g.evaluate(LOG,'release'))==2)
    g.locator('[data-act="study"][data-k="4"]').first.click(); g.wait_for_timeout(1800); c=[x for x in g.frames if '/CAD/' in x.url][0]
    ok('CAD has music on its home screen',c.evaluate("[...document.querySelectorAll('audio')].some(a=>!a.paused)") and c.locator('#musicBtn').is_visible()); g.screenshot(path='/tmp/cad.png')
    c.locator('#musicBtn').click(); g.wait_for_timeout(200); ok('CAD music button turns it off',not c.evaluate("[...document.querySelectorAll('audio')].some(a=>!a.paused)")); c.locator('#musicBtn').click(); c.evaluate("document.getElementById('restart').hidden=false"); g.wait_for_timeout(200); ok('CAD music stops during a case',not c.evaluate("[...document.querySelectorAll('audio')].some(a=>!a.paused)"))
    # flashcards: every card, both ways round
    for w,h,z in ((360,640,1),(384,780,1.3),(360,740,1.5)):
        g=page(w,h,z); f=study(g,1,'spell')
        for d in ('fcDirDesc','fcDirTerm'):
            f.evaluate("document.getElementById('fcBtn').click()"); g.wait_for_timeout(500); f.evaluate("d=>{document.getElementById(d).click();document.getElementById('fcStart').click()}",d); g.wait_for_timeout(400)
            r=f.evaluate("""async()=>{const $=i=>document.getElementById(i),raf=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));let over=0,wide=0,small=1,n=0;
              const T=setTimeout;while(!$('fcPlay').hidden&&n<220){await raf();const s=+$('fcPlay').style.getPropertyValue('--fcs')||1;small=Math.min(small,s);$('fcFlip').click();await raf();
              if($('fcRateRow').getBoundingClientRect().bottom>innerHeight+1){over++}if(document.documentElement.scrollWidth>innerWidth+1||[$('fcFront'),$('fcBack')].some(e=>e.scrollWidth>e.clientWidth+1))wide++;n++;$('fcGot').click();await new Promise(r=>T(r,n%2?240:240))}
              return{n,over,wide,small}}""")
            ok(f'flashcards fit {w}x{h}, text x{z}, {d[5:]} first',r['n']>=190 and not r['over'] and not r['wide'],r); print('     smallest text',r['small'])
            if d=='fcDirDesc': f.evaluate("()=>{const b=document.getElementById('fcHome3');b&&b.click()}"); g.wait_for_timeout(500)
    ok('no script errors',not errs,errs[:3]); b.close()
print('\nFAILED: '+', '.join(bad) if bad else '\nAll phone checks passed'); sys.exit(bool(bad))
