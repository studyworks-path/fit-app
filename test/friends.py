"""Friends and cheers screens, as Anna, with a pretend Firebase. The real rules are tested in firebase/."""
import http.server, threading, json, sys
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='www-test',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8125),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(n,c,x=''):
    print(('PASS ' if c else 'FAIL ')+n,x if not c else '')
    if not c: bad.append(n)
SEED="""()=>{const k='first-responder-fit-v1',s=JSON.parse(localStorage[k]),b=Date.now();s.custom=[{id:'c-1',name:'SECRET lift',cat:'Legs',mus:'',m:'wr',custom:true}];
 s.workouts=[{id:'w9',name:'SECRET name',comment:'SECRET note',start:b-36e5,end:b,items:[{exId:'c-1',rest:60,sets:[{type:'n',w:50,r:5,done:true}]},{exId:s.routines[0].items[0].exId,rest:60,sets:[{type:'n',w:80,r:5,done:true}]}]}];
 s.runs=[{id:'r0',type:'run',name:'Old',start:b-9e8,end:b-8.9e8,mov:2000000,dist:5300,thumb:[[-36.85,174.76],[-36.84,174.77]],best:{'1k':360,'5k':1900}},{id:'r1',type:'run',name:'SECRET run',comment:'SECRET',start:b-9e6,end:b-8e6,mov:1860000,dist:5200,thumb:[[-36.85,174.76],[-36.84,174.77]],best:{'1k':330,'5k':1780}}];localStorage[k]=JSON.stringify(s)}"""
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':412,'height':915},locale='en-NZ',timezone_id='Pacific/Auckland',has_touch=True,is_mobile=True); c.set_default_timeout(5000)
    c.route('**/*',lambda r: r.continue_() if '127.0.0.1' in r.request.url or r.request.url.startswith(('blob','data')) else r.abort())
    errs=[]; pg=c.new_page(); pg.on('pageerror',lambda e: errs.append(str(e))); pg.goto('http://127.0.0.1:8125/index.html'); pg.wait_for_timeout(700)
    def act(a,n=0): pg.locator(f'[data-act="{a}"]:visible').nth(n).click(); pg.wait_for_timeout(300)
    def tab(t): pg.locator(f'[data-tab="{t}"]:visible').first.click(); pg.wait_for_timeout(200)
    see=lambda t: t in pg.locator('body').inner_text()
    if '--off' in sys.argv:
        act('ob-skip'); ok('friends hidden until it is set up',pg.locator('[data-act^="fr-"]').count()==0 and not errs,errs); b.close(); sys.exit(bool(bad))
    act('ob-skip'); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(700)
    sm=pg.evaluate("JSON.stringify([FitApp.summary('w','w9'),FitApp.summary('r','r1')])"); ok('private names never go in a summary','SECRET' not in sm and '80 kg' in sm,sm)
    pg.evaluate("""async()=>{for(const [u,n] of [['ben','Ben R'],['cara','Cara <b>']])await __dbFor(u).create(n);await __dbFor('ben').share({k:'run',when:Date.now(),mins:31,dist:5200,badges:['First 5 km']});await __dbFor('ben').ask('anna','','Ben R')}""")
    act('fr-open'); ok('explained before sign-in',see('Nothing is shared until you tap')); act('fr-in')
    def nick(v): pg.locator('#frNick').fill(v); act('fr-make'); return pg.locator('#frErr').inner_text() if pg.locator('#frErr').count() else ''
    got=[nick('A'),nick('sh1t head'),nick('<b>x</b>'),nick('Anna')]; ok('nickname and terms are checked','2 to 20' in got[0] and 'different' in got[1] and 'Use letters' in got[2] and 'Tick' in got[3],got)
    pg.locator('#frOk').check(); nick('Anna'); ok('friend request arrives',see('Ben R wants to be friends')); act('fr-yes'); ok('sees what a friend shared',see('5.20 km') and see('First 5 km'))
    act('fr-cheer'); ok('twelve preset cheers',pg.locator('[data-act="fr-cheer-go"]').count()==12); pg.screenshot(path='/tmp/fr2.png'); act('fr-cheer-go'); ok('cheer sent',see('You sent') and pg.evaluate("__fr.cheers.ben.length")==1)
    pg.screenshot(path='/tmp/fr1.png',full_page=True)
    pg.locator('#frCode').fill('cara xxxx'); act('fr-find'); ok('finds by code, name shown safely',see('Add Cara <b>?')); pg.evaluate("window.__offline=true"); act('fr-ask'); ok('no internet is explained',see('You need the internet')); pg.evaluate("window.__offline=false")
    pg.locator('#frCode').fill('zzzz zzzz'); act('fr-find'); ok('wrong code is explained',see('No one has that code'))
    tab('run'); act('open-run'); act('fr-share'); pg.screenshot(path='/tmp/fr3.png'); card=lambda: pg.locator('#sheet .card').inner_text()
    ok('PBs start off',  'Fastest' not in card(),card()); pg.locator('#frExtra').check(); pg.wait_for_timeout(100); ok('PBs can be added','Fastest' in card(),card()); pg.locator('#frExtra').uncheck(); pg.wait_for_timeout(100); act('fr-share-go')
    sent=pg.evaluate("__fr.posts.anna"); ok('only the summary leaves the phone',len(sent)==1 and set(sent[0])<={'k','when','mins','dist','badges','id','at'},sent); ok('button shows it is shared',see('Shared with friends'))
    pg.evaluate("p=>__dbFor('ben').cheer('anna',p,2)",sent[0]['id']); tab('workout'); act('fr-open'); ok('cheer arrives',see('for your run')); pg.evaluate("__back()"); pg.wait_for_timeout(150); ok('back leaves Friends, dot cleared',see('Routines') and pg.locator('.fr-dot').count()==0)
    act('fr-open'); act('fr-mine'); act('fr-unshare'); ok('can stop sharing',pg.evaluate("__fr.posts.anna.length")==0)
    act('fr-who'); act('fr-report'); act('fr-report-go',1); act('fr-block'); act('ok'); ok('report, then block',pg.evaluate("__fr.reports.length")==1 and see('No friends yet') and see('Blocked people') and not see('Ben R'))
    act('fr-del'); act('ok'); ok('account deleted from the app',pg.evaluate("!__fr.users.anna") and see('Sign in with Google'))
    pg.evaluate("async()=>{window.__me='mod';window.__email='studyworks@gmail.com';await __dbFor('mod').create('Studyworks')}"); act('fr-in'); ok('moderator sees the report',see('Reports (1)') and see('Something they shared')); act('fr-rep'); act('fr-rep-ban'); act('ok'); ok('moderator can close an account',pg.evaluate("__fr.bans[0]==='ben'&&__fr.reports.length===0"))
    ok('no script errors',not errs,errs); b.close()
print('\nFAILED: '+', '.join(bad) if bad else '\nAll friends checks passed'); sys.exit(bool(bad))
