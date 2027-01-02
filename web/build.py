"""Builds the website: the app's own screens from assets/www plus the files in web/, which stand in for the Android parts.
python3 web/build.py OUT [--regions DIR_OR_URL] [--limit MB] [--repo owner/name] [--more ADDRESS] [--maps ADDRESS]
python3 web/build.py OUT --regions DIR_OR_URL --second [--live ADDRESS]
--regions takes a folder of .blp files with a catalog.json, or the address of the trails release. Without it the site has no trails of its own.
One GitHub site can't hold every region. --second builds a site with regions only, filled from the other end of web/regions.txt, and --more tells the website where that one is.
--maps is the list of background maps people can download (catalog.json of the maps release).
--live is the second site's own address: when it already has the same files, nothing is built."""
import sys,os,re,json,gzip,struct,shutil,hashlib,argparse,urllib.request,urllib.error
W=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(W); A=f'{R}/assets/www'
read=lambda p:open(p,encoding='utf8').read()

def sources():
    """The map servers, read from the Android code so that both use the same list."""
    j=read(f'{R}/src/app/bushline/Net.java').replace('"+box(z,x,y)+"','{box}'); hosts=re.search(r'HOSTS=java\.util\.Arrays\.asList\((.*?)\);',j,re.S)
    tiles=dict(re.findall(r's\.equals\("(\w+)"\)\)\s*t="(https://[^"]+)"',j))
    if not hosts or not {'dem','sat'}<=set(tiles): sys.exit('web/build.py could not read the map servers from Net.java. Its layout has changed.')
    under={'nt':tiles.pop('nt')}  # its server doesn't answer web pages, so these are shown as plain pictures: under.js
    return tiles,under,sorted(set(re.findall(r'"([\w.-]+)"',hosts[1]))|{'tile.openstreetmap.org','services2.arcgis.com'})

def header(b,size):
    """The front of a region file: what it holds, and where each square starts."""
    if b[:4]!=b'BLP3': raise ValueError('not a trail region')
    n=struct.unpack('>I',b[4:8])[0]; h=json.loads(gzip.decompress(b[8:8+n])); at,l=h['names']
    if 8+n+at+l!=size: raise ValueError('incomplete')
    return {**h,'base':8+n}

def regions(src,out,limit,used,second=False,live=''):
    web=src.startswith('https://'); get=lambda f:urllib.request.urlopen(f'{src.rstrip("/")}/{f}',timeout=120) if web else open(f'{src}/{f}','rb')
    with get('catalog.json') as f: cat=json.load(f)
    by={r['id']:r for r in cat['regions']}; order=[i for l in read(f'{W}/regions.txt').splitlines() if not l.startswith('#') for i in l.split()]
    take=[]; left=[]; have=[]; order=[i for i in order if i in by]+sorted(set(by)-set(order))
    for i in reversed(order) if second else order:
        r=by[i]
        if not re.fullmatch(r'[a-z0-9-]{1,40}',i) or not re.fullmatch(r'[\w.-]+\.blp',r['file']): sys.exit('Bad name in the catalogue: '+i)
        if used+r['size']>limit: left.append(i)
        else: take.append(r); used+=r['size']
    if live and {r['file'] for r in take}==served(live): print('The site already has these regions.'); return None
    os.makedirs(f'{out}/trails',exist_ok=True)
    for r in take:
        p=f'{out}/trails/{r["file"]}'; sha=hashlib.sha256(); n=0
        with get(r['file']) as f,open(p,'wb') as o:
            while b:=f.read(1<<20): o.write(b); sha.update(b); n+=len(b)
        if sha.hexdigest()!=r['sha256'] or n!=r['size']: sys.exit(f'{r["file"]} arrived damaged')
        with open(p,'rb') as f: b=f.read(8); b+=f.read(struct.unpack('>I',b[4:8])[0])
        have.append({**header(b,n),'file':r['file'],'bytes':n})
    if not second: json.dump(cat,open(f'{out}/catalog.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    print(f'{len(have)} regions, {used/1e6:.0f} MB in all.'+(f' No room for: {", ".join(left)}' if left else '')); return have

def maps(src,out):
    """The list of background maps. GitHub's download server doesn't answer web pages, so the site carries a copy. Without it the site offers none, which is no reason to stop."""
    try:
        with urllib.request.urlopen(src,timeout=60) if src.startswith('https://') else open(src,'rb') as f: cat=json.load(f)
        with open(f'{out}/maps.json','w',encoding='utf8') as f: json.dump(cat,f,ensure_ascii=False,separators=(',',':'))
    except (OSError,ValueError) as e: print('No list of background maps:',e)

def served(live):
    """The region files a site has now. None yet, if it was never published."""
    try:
        with urllib.request.urlopen(urllib.request.Request(live.rstrip('/')+'/packs.json',headers={'Cache-Control':'no-cache'}),timeout=60) as f: return {p['file'] for p in json.load(f)}
    except urllib.error.HTTPError as e:
        if e.code==404: return set()
        raise

def page(hosts,under):
    h=read(f'{A}/index.html'); s="'self' "+' '.join('https://'+x for x in hosts)
    def sub(a,b,n=1):
        nonlocal h
        if len(re.findall(a,h))<n: sys.exit(f'web/build.py: index.html no longer has {a}')
        h=re.sub(a,lambda m:m.expand(b),h)
    sub(r'<html lang="en">','<html lang="en" class="site">'); sub(r"connect-src 'self'",r"connect-src "+s); sub(r"worker-src blob:",r"worker-src 'self' blob:"); sub(r'(href|src)="/(?!/)',r'\1="',5)
    sub(r"img-src 'self'",r"img-src 'self' "+' '.join('https://'+u.split('/')[2] for u in under.values()))
    sub(r'<title>Bushline</title>','<title>Bushline: free 4x4, ATV and hiking trail maps</title><meta name="description" content="Plan and print off-road routes on free trail maps of Canada, the US and beyond. No account, no ads."><link rel="icon" href="icon.svg"><link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icon-apple.png"><meta name="apple-mobile-web-app-title" content="Bushline"><meta name="theme-color" content="#16231c">')
    sub(r'</head>','<link rel="stylesheet" href="site.css"></head>'); sub(r'(<script src="maplibre-gl\.js">)',r'<script src="config.js"></script><script src="native.js"></script><script src="store.js"></script><script src="trip.js"></script>\1')
    sub(r'(<script src="app\.js"></script>)',r'\1<script src="print.js"></script><script src="satellite.js"></script><script src="vault.js"></script><script src="keep.js"></script><script src="import.js"></script><script src="open.js"></script><script src="install.js"></script><script src="under.js"></script><script src="site.js"></script><script src="offline.js"></script>'); return h

def stamp(out,conf):
    """Puts a fingerprint behind the name of every file the page asks for, and gives the list to the service worker, which keeps them all for use with no signal."""
    mark=lambda f:hashlib.sha256(open(f'{out}/{f}','rb').read()).hexdigest()[:12]; skip={'index.html','config.js','sw.js','packs.json','catalog.json','maps.json'}
    files={f:mark(f) for f in sorted(os.path.relpath(os.path.join(d,x),out).replace(os.sep,'/') for d,_,l in os.walk(out) for x in l) if f not in skip and not f.startswith(('trails/','shots/'))}
    with open(f'{out}/config.js','w',encoding='utf8') as f: f.write('window.SITE='+json.dumps({**conf,'files':files})+';\n')
    files['config.js']=mark('config.js'); h=read(f'{out}/index.html')
    h=re.sub(r'(href|src)="([\w./-]+)"',lambda m:f'{m[1]}="{m[2]}?v={files[m[2]]}"' if m[2] in files else m[0],h)
    with open(f'{out}/index.html','w',encoding='utf8') as f: f.write(h)
    files['index.html']=mark('index.html'); s=read(f'{W}/sw.js')
    if s.count('const FILES={};')!=1: sys.exit('web/build.py could not find the list of files in sw.js.')
    with open(f'{out}/sw.js','w',encoding='utf8') as f: f.write(s.replace('const FILES={};','const FILES='+json.dumps(files)+';'))

def main():
    p=argparse.ArgumentParser(); p.add_argument('out'); p.add_argument('--regions'); p.add_argument('--limit',type=float,default=900); p.add_argument('--repo',default=''); p.add_argument('--more',default=''); p.add_argument('--maps',default=''); p.add_argument('--second',action='store_true'); p.add_argument('--live',default=''); a=p.parse_args()
    if os.path.exists(a.out) and os.listdir(a.out): sys.exit(f'{a.out} is not empty')
    if a.second:
        packs=regions(a.regions,a.out,a.limit*1e6,0,True,a.live)
        if packs is None: return
        shutil.copy(f'{W}/second/index.html',a.out)
        return json.dump(packs,open(f'{a.out}/packs.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    shutil.copytree(A,a.out,dirs_exist_ok=True); tiles,under,hosts=sources()
    for f in ('native.js','trip.js','print.js','site.js','store.js','offline.js','site.css','icon.svg','icon-192.png','icon-512.png','icon-full.png','icon-apple.png','app.webmanifest','census.html','vault.js','satellite.js','keep.js','import.js','open.js','install.js','under.js','icon-rec.png','icon-spot.png','icon-near.png'): shutil.copy(f'{W}/{f}',a.out)
    shutil.copytree(f'{W}/shots',f'{a.out}/shots')  # only browsers' install screens show these, so they aren't kept for use with no signal
    open(f'{a.out}/index.html','w',encoding='utf8').write(page(hosts,under))
    v=re.search(r'versionName="([^"]+)"',read(f'{R}/AndroidManifest.xml'))[1]
    with open(f'{a.out}/repo.txt','w') as f: f.write(a.repo)
    stamp(a.out,{'version':v,'tiles':tiles,'under':under,**({'more':a.more} if a.more else {})})
    if a.maps: maps(a.maps,a.out)
    used=sum(os.path.getsize(os.path.join(d,f)) for d,_,l in os.walk(a.out) for f in l)
    packs=regions(a.regions,a.out,a.limit*1e6,used) if a.regions else []
    json.dump(packs,open(f'{a.out}/packs.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
if __name__=='__main__': main()
