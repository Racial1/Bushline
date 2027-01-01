"""Builds the website: the app's own screens from assets/www plus the files in web/, which stand in for the Android parts.
python3 web/build.py OUT [--regions DIR_OR_URL] [--limit MB] [--repo owner/name]
--regions takes a folder of .blp files with a catalog.json, or the address of the trails release. Without it the site has no trails of its own."""
import sys,os,re,json,gzip,struct,shutil,hashlib,argparse,urllib.request
W=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(W); A=f'{R}/assets/www'
read=lambda p:open(p,encoding='utf8').read()

def sources():
    """The map servers, read from the Android code so that both use the same list."""
    j=read(f'{R}/src/app/bushline/Net.java').replace('"+box(z,x,y)+"','{box}'); hosts=re.search(r'HOSTS=java\.util\.Arrays\.asList\((.*?)\);',j,re.S)
    tiles=dict(re.findall(r's\.equals\("(\w+)"\)\)\s*t="(https://[^"]+)"',j))
    if not hosts or not {'dem','sat'}<=set(tiles): sys.exit('web/build.py could not read the map servers from Net.java. Its layout has changed.')
    tiles.pop('nt',None)  # its server doesn't answer web pages
    return tiles,sorted(set(re.findall(r'"([\w.-]+)"',hosts[1]))|{'tile.openstreetmap.org'})

def header(b,size):
    """The front of a region file: what it holds, and where each square starts."""
    if b[:4]!=b'BLP3': raise ValueError('not a trail region')
    n=struct.unpack('>I',b[4:8])[0]; h=json.loads(gzip.decompress(b[8:8+n])); at,l=h['names']
    if 8+n+at+l!=size: raise ValueError('incomplete')
    return {**h,'base':8+n}

def regions(src,out,limit,used):
    web=src.startswith('https://'); get=lambda f:urllib.request.urlopen(f'{src.rstrip("/")}/{f}',timeout=120) if web else open(f'{src}/{f}','rb')
    with get('catalog.json') as f: cat=json.load(f)
    by={r['id']:r for r in cat['regions']}; order=[i for l in read(f'{W}/regions.txt').splitlines() if not l.startswith('#') for i in l.split()]
    os.makedirs(f'{out}/trails',exist_ok=True); have=[]; left=[]
    for i in [i for i in order if i in by]+sorted(set(by)-set(order)):
        r=by[i]
        if not re.fullmatch(r'[a-z0-9-]{1,40}',i) or not re.fullmatch(r'[\w.-]+\.blp',r['file']): sys.exit('Bad name in the catalogue: '+i)
        if used+r['size']>limit: left.append(i); continue
        p=f'{out}/trails/{r["file"]}'; sha=hashlib.sha256(); n=0
        with get(r['file']) as f,open(p,'wb') as o:
            while b:=f.read(1<<20): o.write(b); sha.update(b); n+=len(b)
        if sha.hexdigest()!=r['sha256'] or n!=r['size']: sys.exit(f'{r["file"]} arrived damaged')
        with open(p,'rb') as f: b=f.read(8); b+=f.read(struct.unpack('>I',b[4:8])[0])
        have.append({**header(b,n),'file':r['file'],'bytes':n}); used+=n
    json.dump(cat,open(f'{out}/catalog.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    print(f'{len(have)} regions, {used/1e6:.0f} MB in all.'+(f' No room for: {", ".join(left)}' if left else '')); return have

def page(hosts):
    h=read(f'{A}/index.html'); s="'self' "+' '.join('https://'+x for x in hosts)
    def sub(a,b,n=1):
        nonlocal h
        if len(re.findall(a,h))<n: sys.exit(f'web/build.py: index.html no longer has {a}')
        h=re.sub(a,lambda m:m.expand(b),h)
    sub(r'<html lang="en">','<html lang="en" class="site">'); sub(r"connect-src 'self'",r"connect-src "+s); sub(r'(href|src)="/(?!/)',r'\1="',5)
    sub(r'<title>Bushline</title>','<title>Bushline: free 4x4, ATV and hiking trail maps</title><meta name="description" content="Plan and print off-road routes on free trail maps of Canada, the US and beyond. No account, no ads."><link rel="icon" href="icon.svg">')
    sub(r'</head>','<link rel="stylesheet" href="site.css"></head>'); sub(r'(<script src="maplibre-gl\.js">)',r'<script src="config.js"></script><script src="native.js"></script>\1')
    sub(r'(<script src="app\.js"></script>)',r'\1<script src="print.js"></script><script src="site.js"></script><script src="steps.js"></script>'); return h

def main():
    p=argparse.ArgumentParser(); p.add_argument('out'); p.add_argument('--regions'); p.add_argument('--limit',type=float,default=900); p.add_argument('--repo',default=''); a=p.parse_args()
    if os.path.exists(a.out) and os.listdir(a.out): sys.exit(f'{a.out} is not empty')
    shutil.copytree(A,a.out,dirs_exist_ok=True); tiles,hosts=sources()
    for f in ('native.js','print.js','site.js','steps.js','site.css','icon.svg','census.html'): shutil.copy(f'{W}/{f}',a.out)
    open(f'{a.out}/index.html','w',encoding='utf8').write(page(hosts))
    v=re.search(r'versionName="([^"]+)"',read(f'{R}/AndroidManifest.xml'))[1]
    open(f'{a.out}/config.js','w',encoding='utf8').write('window.SITE='+json.dumps({'version':v,'tiles':tiles})+';\n')
    with open(f'{a.out}/repo.txt','w') as f: f.write(a.repo)
    used=sum(os.path.getsize(os.path.join(d,f)) for d,_,l in os.walk(a.out) for f in l)
    packs=regions(a.regions,a.out,a.limit*1e6,used) if a.regions else []
    json.dump(packs,open(f'{a.out}/packs.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
if __name__=='__main__': main()
