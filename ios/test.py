"""Tries the app on a simulated iPhone: python3 ios/test.py Bushline.app OUT [--short]. Needs a Mac with Xcode, the app from "build.sh sim", and the internet, because it loads a real region and real maps.
Each file in ios/scenes runs inside the page of a fresh start of the app, in order of name. The app's storage stays between them. shot(name) takes a picture of the whole screen and puts it in OUT."""
import sys,os,json,time,glob,subprocess,base64
APP,OUT=map(os.path.abspath,sys.argv[1:3]); SHORT='--short' in sys.argv; I=os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT,exist_ok=True); ID='app.bushline'; bad=0
def sh(*a,ok=False,t=300):
    r=subprocess.run(a,capture_output=True,text=True,timeout=t)
    if r.returncode and not ok: sys.exit(f'{" ".join(a)}: {r.stderr[-800:]}')
    return r.stdout
sim=lambda *a,**k:sh('xcrun','simctl',*a,**k)
def say(ok,n,x=''):
    global bad; bad+=not ok; l=f"{'PASS' if ok else 'FAIL'} {n} {'' if ok else x}"; print(l,flush=True); open(f'{OUT}/result.txt','a').write(l+'\n')
have=json.loads(sim('list','-j')); run=[r for r in have['runtimes'] if r['platform']=='iOS' and r['isAvailable']][-1]; kinds=[t['identifier'] for t in run['supportedDeviceTypes'] if t['productFamily']=='iPhone']
kind=next((k for k in kinds if k.endswith('iPhone-17')),kinds[0]); D=sim('create','Bushline test',kind,run['identifier']).strip(); print(run['name'],kind.split('.')[-1],flush=True)
def scene(f,pre):
    """Starts the app with a script for its page and waits for the answer. Takes the pictures it asks for meanwhile."""
    n=os.path.basename(f)[:-3]; t=f'{OUT}/{n}.run.js'; [os.remove(x) for x in glob.glob(t+'*')]; text=open(f).read(); open(t,'w').write(pre+text); head=text.split('\n',1)[0]
    sim('terminate',D,ID,ok=True)
    for c in [c for c in head.split('sim:')[1:]]: sim(*[w.replace('BOOT',D) for w in c.strip(' */').split()],ok=True)
    env={**os.environ,'SIMCTL_CHILD_BL_TEST':t}; r=subprocess.run(['xcrun','simctl','launch',f'--stdout={OUT}/{n}.log',f'--stderr={OUT}/{n}.err',D,ID],env=env,capture_output=True,text=True,timeout=120); pid=r.stdout.strip().split(':')[-1].strip()
    if r.returncode: return say(False,n+' starts',r.stderr[-500:])
    end=time.time()+240
    while time.time()<end and not os.path.exists(t+'.out'):
        for a in glob.glob(t+'.*.ask'):
            k=a[len(t)+1:-4]; os.remove(a)
            if k.startswith('do-'): subprocess.run(json.loads(DO[k]),capture_output=True) if k in DO else None
            else: sim('io',D,'screenshot',f'{OUT}/{k}.png',ok=True)
            open(f'{t}.{k}.done','w').close()
        if subprocess.run(['kill','-0',pid],capture_output=True).returncode: break
        time.sleep(.15)
    if not os.path.exists(t+'.out'):
        sim('io',D,'screenshot',f'{OUT}/{n}-stuck.png',ok=True); say(False,n+' finishes','it closed by itself' if subprocess.run(['kill','-0',pid],capture_output=True).returncode else 'no answer in 4 minutes')
    else:
        time.sleep(.2); o=json.load(open(t+'.out'))
        for q in o if isinstance(o,list) else [[n+' runs',False,json.dumps(o)[:900]]]: say(q[1],q[0],q[2])
    [os.remove(x) for x in glob.glob(t+'*')]
# What a scene can have done to the phone while it runs.
DO={k:json.dumps(['xcrun','simctl',*v]) for k,v in {
 'do-home':['launch',D,'com.apple.Preferences'],'do-back':['launch',D,ID],'do-dark':['ui',D,'appearance','dark'],
 'do-walk':['location',D,'start','--speed=20','--distance=10','41.4901,-71.3128','41.5001,-71.3128','41.5101,-71.3028']}.items()}
try:
    sim('boot',D); sim('bootstatus',D,'-b',t=600); sim('install',D,APP); sim('privacy',D,'grant','location',ID); sim('location',D,'set','41.4901,-71.3128'); sim('status_bar',D,'override','--time','9:41','--batteryState','charged','--batteryLevel','100',ok=True)
    pre=open(f'{I}/scenes/start.js').read()
    for f in sorted(glob.glob(f'{I}/scenes/[0-9]*.js'))[:1 if SHORT else None]: print('--',os.path.basename(f),flush=True); scene(f,pre)
    for c in glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/Bushline*')): say(False,'no crash',open(c).read()[:6000])
finally: sim('shutdown',D,ok=True); sim('delete',D,ok=True)
sys.exit(bad>0)
