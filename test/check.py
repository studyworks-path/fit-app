"""Drives the assembled app in a phone-sized browser with stand-in phone plugins. Run: npm test"""
import http.server, threading, json, sys
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='www-test',**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(n,c,x=''):
    print(('PASS ' if c else 'FAIL ')+n,x if not c else ''); 
    if not c: bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); c=b.new_context(viewport={'width':412,'height':915},locale='en-NZ',timezone_id='Pacific/Auckland',has_touch=True,is_mobile=True)
    c.route('**/*',lambda r: r.continue_() if '127.0.0.1' in r.request.url or r.request.url.startswith(('blob','data')) else (outside.append(r.request.url),r.abort()))
    outside=[]; errs=[]; c.set_default_timeout(6000); pg=c.new_page(); pg.on('pageerror',lambda e: errs.append(str(e)))
    U='http://127.0.0.1:8123/index.html'; pg.goto(U); pg.wait_for_timeout(900)
    act=lambda a: pg.locator(f'[data-act="{a}"]:visible').first.click()
    log=lambda n: pg.evaluate('n=>__log.filter(x=>x[0]===n)',n)
    state=lambda: pg.evaluate("JSON.parse(localStorage.getItem('first-responder-fit-v1'))")
    act('ob-skip'); ok('import banner shows',pg.get_by_text('Used the web version?').is_visible())
    ok('no install banner',pg.get_by_text('to your home screen').count()==0)
    # recording
    pg.locator('nav [data-tab="run"], .tabs [data-t="run"], .tabs button:has-text("Run")').first.click(); act('rec-start')
    ok('location explained before asking',pg.get_by_text('Recording with GPS').is_visible() and not log('addWatcher'))
    act('loc-ok'); pg.wait_for_timeout(700)
    ok('GPS starts, with retry while service wakes',len(log('addWatcher'))==2,log('addWatcher')); ok('asks for notifications',len(log('notifPerm'))==1)
    ok('keeps screen on',len(log('awake'))>=1)
    # simulate a locked phone: page hidden, 6 min of fixes delivered in one burst
    pg.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'))}""")
    pg.evaluate("""()=>{const k='first-responder-fit-v1';const now=Date.now();window.__real=Date.now;const t0=now;let t=now;Date.now=()=>t+3;
      for(let i=0;i<=360;i++){t=t0+i*1000;}
      for(let i=0;i<=360;i++){__fix({latitude:-36.85+i*3/111195,longitude:174.76,accuracy:5,altitude:20,time:t0+i*1000})}}""")
    pg.evaluate("""()=>{delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))}""")
    pg.wait_for_timeout(400); d=pg.locator('#recDist').inner_text(); ok('locked-phone fixes all counted (1.08 km)',abs(float(d)-1.08)<.02,d)
    sp=pg.locator('#recSplits').inner_text(); ok('1 km split right (5:33)','5:3' in sp,sp)
    ok('spoken split',any('kilometre' in x[1][0]['text'] for x in log('speak')),log('speak')); ok('cadence hidden after lock',pg.locator('#recCad').inner_text()=='—')
    pg.evaluate("__back()"); ok('back leaves app running while recording',len(log('minimize'))==1 and pg.locator('#rec').is_visible())
    act('rec-finish'); act('rec-save'); pg.wait_for_timeout(500); r=state()['runs'][-1]
    ok('run saved',abs(r['dist']-1080)<15 and r['steps'] is None,r); ok('best 1 km from fix times',r['best'].get('1k') and 325<r['best']['1k']<340,r['best']); ok('GPS stopped',log('removeWatcher')!=[])
    # share and save
    pg.evaluate("Date.now=__real"); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/run.png',full_page=True)
    with pg.expect_file_chooser() as fc: act('photo-lib')
    ok('upload opens the photo library, not the camera',fc.value.element.get_attribute('id')=='photoLib' and fc.value.element.get_attribute('capture') is None)
    fc.value.set_files('app/icon-512.png'); pg.wait_for_timeout(1200)
    ok('uploaded photo gets the run stats',pg.evaluate("document.querySelector('#pcImg')&&document.querySelector('#pcImg').naturalWidth")==1080)
    pg.evaluate("__back()"); pg.wait_for_timeout(200); act('run-share'); pg.wait_for_timeout(900)
    act('share-go'); pg.wait_for_timeout(500); ok('share sheet gets the picture',log('share') and log('share')[-1][1][0]['files'][0].endswith('.png'),log('share'))
    act('share-save'); pg.wait_for_timeout(500); w=log('writeFile')[-1][1][0]; ok('picture saved to Documents',w['directory']=='DOCUMENTS' and len(w['data'])>1000)
    pg.evaluate("__back()"); pg.wait_for_timeout(100); ok('back closes sheet',not pg.locator('#sheet').is_visible()); pg.evaluate("__back()"); pg.wait_for_timeout(100); pg.evaluate("__back()"); pg.wait_for_timeout(100)
    ok('back returns to Workout','Workout' in pg.locator('.top h1, .top').first.inner_text())
    # study apps
    act('vid-open'); pg.wait_for_timeout(200); n=pg.locator('[data-act="study"]').count(); ok('study chips',n>=6,n)
    for k in range(n):
        name=pg.locator(f'[data-act="study"][data-k="{k}"]:visible').first.inner_text(); pg.locator(f'[data-act="study"][data-k="{k}"]:visible').first.click(); pg.wait_for_timeout(1500)
        f=[x for x in pg.frames if x!=pg.main_frame][-1]
        try: g=f.evaluate("()=>({u:location.pathname,fonts:[...document.styleSheets].some(s=>(s.href||'').includes('/fonts/')),txt:document.body.innerText.trim().length,speech:window.speechSynthesis===parent.speechSynthesis,img:[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.src.startsWith(location.origin)).length,sw:navigator.serviceWorker?1:0})")
        except Exception as e: g=str(e)
        ok('study app '+name,isinstance(g,dict) and g['txt']>40 and g['speech'] and g['fonts'] and not g['img'],g)
    # music: only the study app on screen may play
    PLAY="()=>{const d=window.__m=window.__m||[...document.querySelectorAll('audio')];return d.some(a=>!a.paused)}"
    def playing(): return [x.url.split('/')[3] for x in pg.frames if x!=pg.main_frame and '127.0.0.1' in x.url and x.evaluate(PLAY)]
    heard=set(); worst=0
    for rnd in range(2):
        for k in range(n):
            pg.locator(f'[data-act="study"][data-k="{k}"]:visible').first.click(); pg.wait_for_timeout(300)
            v=pg.locator('#studyFrames iframe:visible').element_handle().content_frame(); v.evaluate("()=>{document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.body.click()}"); pg.wait_for_timeout(700)
            now=playing(); worst=max(worst,len(now)); heard|=set(now)
            if [x for x in now if x!=v.url.split('/')[3]]: bad.append('music from a hidden app '+str(now))
    ok('music plays from one study app at a time',worst==1,(worst,heard)); print('     music heard from:',sorted(heard))
    pg.locator('[data-act="study"][data-k="1"]:visible').first.click(); pg.wait_for_timeout(700); ok('music comes back on return',playing()==['spell'],playing())
    pg.evaluate("__back()"); pg.wait_for_timeout(400); ok('music stops when study is closed',playing()==[],playing())
    act('vid-open'); pg.wait_for_timeout(300); ok('quiet on the Watch tab',playing()==[],playing())
    f=[x for x in pg.frames if '/spell/' in x.url][0]; f.evaluate("localStorage.setItem('station.pathology.v1',JSON.stringify({e:42}))"); pg.evaluate("__back()"); pg.reload(); pg.wait_for_timeout(800)
    ok('study credits read',pg.get_by_text('Pathology').count()>0 and pg.evaluate("stationTest=JSON.parse(localStorage.getItem('first-responder-fit-v1')).studyLog") and '42' in json.dumps(state()['studyLog']))
    # backup out and in
    pg.evaluate("document.querySelector('[data-tab=\"settings\"]').click()"); pg.wait_for_timeout(200)
    ok('privacy link in app',pg.locator('a[href*="privacy.html"]').count()==1); act('export'); act('dl-json'); pg.wait_for_timeout(500)
    ok('backup goes to share sheet',log('share')[-1][1][0]['files'][0].endswith('.json'),log('share')); pg.evaluate("__back()")
    bk={'v':1,'settings':{},'workouts':[],'runs':[],'steps':{'2026-12-01':9000},'routines':[]}
    pg.locator('#importFile').set_input_files({'name':'first-responder-fit-backup.json','mimeType':'application/octet-stream','buffer':json.dumps(bk).encode()}); pg.wait_for_timeout(200); act('ok'); pg.wait_for_timeout(300)
    ok('web backup imports',state()['steps'].get('2026-12-01')==9000)
    # steps counted by the phone
    pg.locator('[data-tab="steps"]:visible').first.click(); day=pg.evaluate("(d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)(new Date())")
    steps=lambda: state()['steps'].get(day,0)
    def read(d): pg.evaluate("d=>{document.activeElement&&document.activeElement.blur();window.__days=d;document.dispatchEvent(new Event('visibilitychange'))}",d); pg.wait_for_timeout(200)
    def typed(v): pg.locator('#stepToday').fill(str(v)); pg.locator('[data-form="steps"] button').click(); pg.wait_for_timeout(150)
    typed(3000); pg.evaluate("window.__denySteps=true"); act('steps-auto'); pg.wait_for_timeout(200); ok('refused steps offers settings',pg.get_by_text('Physical activity is off').is_visible()); pg.evaluate("__back();window.__denySteps=false")
    act('steps-auto'); pg.wait_for_timeout(300); ok('steps already logged are kept',steps()==3000,steps())
    read({day:500}); ok('phone steps are added',steps()==3500 and '3,500' in pg.locator('.ring-c').inner_text(),steps()); read({day:500}); ok('same reading is not added twice',steps()==3500,steps())
    typed(4000); read({day:600}); ok('a corrected total keeps counting',steps()==4100,steps())
    read({day:600,'2026-12-02':7000}); ok('missed days are filled in',state()['steps'].get('2026-12-02')==7000)
    ok('live counter hidden when automatic',pg.get_by_text('Live step counter').count()==0); pg.screenshot(path='/tmp/steps.png')
    act('steps-auto-off'); pg.wait_for_timeout(150); ok('turning off stops the phone count',len(log('stepsStop'))>=1 and steps()==4100); pg.screenshot(path='/tmp/steps2.png')
    # refused location
    pg.evaluate("__deny=true"); pg.locator('.tabs button:has-text("Run")').first.click(); act('rec-start')
    if pg.locator('[data-act="loc-ok"]:visible').count(): act('loc-ok')
    pg.wait_for_timeout(500); ok('refused location offers settings',pg.locator('[data-act="loc-set"]').is_visible())
    ok('no script errors',not errs,errs); print('Outside addresses asked for:',sorted({u.split('/')[2] for u in outside}))
    b.close()
print('\nFAILED: '+', '.join(bad) if bad else '\nAll checks passed'); sys.exit(bool(bad))
