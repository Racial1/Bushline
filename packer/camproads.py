"""Makes assets/www/camproads.json: the US forest roads that an official Forest Service map lets you drive off to camp beside.
Usage: python packer/camproads.py <work folder>     (needs pymupdf, numpy, scipy, shapely and pyproj; about 600 MB of maps are fetched and kept in the folder)

The Forest Service's road data has no column for camping. Only its Motor Vehicle Use Maps, which are PDFs, say where you may leave the road to camp, in one of two ways:
  dots    small dots beside a road. They are placed with the map's own coordinates and matched to the road lines. Where the map also has a table of road numbers, a road must be in both.
  all     a sentence that covers every designated road of the forest.
A forest is only listed here after someone read its maps. Left out: Ashley (its table is missing), Bridger-Teton and Sawtooth (pictures, so the dots can't be read), Humboldt-Toiyabe (no camping marks), and
California, whose maps mostly only allow parking beside the road. The other regions' maps are on fs.usda.gov, which refuses automated downloads. A road that is not in the file is NOT KNOWN. It never means that camping is banned or allowed.

File: {v, made, f:{forest: {ft, all:1, no:[route numbers]} or {ft, some:1, r:[route numbers], p:{route number:[lon, lat, ...]}}, x: a condition on the map, m:[[sheet name, year-month, address, MB, outline], ...]}}
r: marked along (nearly) its whole length. p: marked in places, given as points on the road about 120 m apart in 1/10000 degree, each pair after the first as the step from the one before."""
import sys,os,re,json,time,collections,subprocess,urllib.parse,concurrent.futures as cf,multiprocessing as mp
import numpy as np,pymupdf,pyproj,shapely
from scipy.spatial import cKDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import gov
W=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else '.'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/camproads.json')
IDX='https://services1.arcgis.com/gGHDlz6USftL5Pau/arcgis/rest/services/R4_MVUM_Footprints_PUBLIC_VIEW/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&maxAllowableOffset=0.003&geometryPrecision=3&f=geojson'
NF=' National Forest'
# ft: how far off the road, from the map. says: words that must still be on a map before it is used again, on: the sheets that have them, if not all. seen: the sheet is a picture, so the sentence was read by eye on that date.
# no: roads a note on the map takes out of it. tabs: sheets with a table of road numbers.
F={'Dixie':dict(ft=150,all=1,says=r'dispersed camping is permitted for up to 150 feet from the centerline of all roads'),
 'Caribou-Targhee':dict(ft=300,all=1,x='where it does no damage',says=r'off of designated roads for the purpose of Dispersed Camping is permitted for up to 300'),
 'Fishlake':dict(ft=150,all=1,says=r'dispersed camping is permitted on National Forest Lands for up to 150 feet'),
 'Manti-La Sal':dict(ft=150,all=1,seen='20250430',no=['50089']), # Peavine Corridor: only 33 feet
 'Salmon-Challis':dict(ft=300,says=r'dispersed camping is permitted for up to 300'),
 'Boise':dict(ft=300,says=r'dispersed camping is permitted for up to 300 feet from the centerline of the road',on=[41,42,44,45,47,48],no=['261','364']), # Grimes Creek
 'Payette':dict(ft=300,says=r'this use is permitted for up to 300 ft\. from the centerline of roads',on=[38],no=['50073','50089'],tabs=[38]), # closed, and no camping within 1,200 ft
 'Uinta-Wasatch-Cache':dict(ft=150,says=r'150 feet off (of )?center ?line',on=[67,68,70,75,76,77,78,80,82,83],tabs=[67,68,70,75,76,77,78,79,80,81,82])}
# Campground loops, offices and trailheads are designated roads too, but not places to camp beside.
SITE=re.compile(r'\b(CG|C\.G\.|CMPGD|GS|RS|TH|ADMIN)\b|CAMPGROUND|PICNIC|DAY USE|GUARD|WORK CENTER|BOAT|TRAILHEAD|PARKING|RANGER STA|RESIDENCE|LOOKOUT|DUMP ST|CEMETERY|VISITOR')
T=pyproj.Transformer.from_crs(4326,32612,always_xy=True).transform; NUM=r'-?\d*\.?\d+'
pdf=lambda i:f'{W}/pdf/R4_{i}.pdf'

def cached(name,f):
    p=f'{W}/{name}'
    if not os.path.exists(p): r=f(); json.dump(r,open(p,'w'))
    return json.load(open(p))
def sheets():
    o=[]
    for f in gov.get(IDX)['features']:
        p=f['properties']; n=next((n for n in F if (p['FOREST_NAME'] or p['Forest_fullname']).startswith(n)),None)
        if n: o.append(dict(id=f['id'],f=n,n=re.sub(r'^.*?NF[, ]*','',' '.join(x.strip() for x in(p['P_Title'],p['D_Title']) if x)).strip(),u=p['View_URL'].strip(),g=f['geometry']))
    return o
def title(n):
    n=re.sub(' +',' ',re.sub(r'\bRDs?\b','Ranger District',n)).replace('INSET','inset').replace('Inset','inset'); return n if 'Ranger' in n else n[0].lower()+n[1:]+' sheet'
def fetch(s):
    os.makedirs(W+'/pdf',exist_ok=True)
    if not os.path.exists(pdf(s['id'])): subprocess.run(['curl','-sfLm180','--retry','2','-o',pdf(s['id']),s['u']],check=True)
def roads():
    def q(k):
        at=0;o=[]
        while 1:
            f=gov.get(gov.MV+'1/query?'+urllib.parse.urlencode(dict(where=f"objectid>{at} AND forestname='{k+NF}'",outFields='objectid,id,name,symbol',orderByFields='objectid',outSR=4326,geometryPrecision=6,resultRecordCount=2000,f='geojson')))['features']
            if not f: return o
            o+=[[k,x['properties'],x['geometry']] for x in f if x.get('geometry')]; at=f[-1]['properties']['objectid']
    with cf.ThreadPoolExecutor(4) as e: return [x for l in e.map(q,F) for x in l]

# ---- dots ----
def views(d,p):
    """The map frames of a sheet, each with its corners on the page and on the ground."""
    def sub(t,n=0): return re.sub(r'(\d+) 0 R',lambda m:sub(d.xref_object(int(m[1]),compressed=True),n+1) if n<5 else '',t)
    o=[]
    for m in re.split(r'(?=/Type ?/Viewport)',sub(d.xref_get_key(p.xref,'VP')[1]))[1:]:
        w=re.search(r'/WKT\s*\((.*?\])\)',m,re.S)
        if '/GEO' not in m or not w: continue
        b,g,l=([float(x) for x in re.findall(NUM,re.search('/'+k+r'\s*\[([^\]]*)\]',m)[1])] for k in('BBox','GPTS','LPTS'))
        crs=pyproj.CRS.from_wkt(w[1].replace('\\','')); t=pyproj.Transformer.from_crs(crs.geodetic_crs or crs,crs,always_xy=True)
        E=np.array([t.transform(g[i+1],g[i]) for i in range(0,len(g),2)]); A=np.array([[b[0]+l[i]*(b[2]-b[0]),b[1]+l[i+1]*(b[3]-b[1]),1] for i in range(0,len(l),2)]); M=np.linalg.lstsq(A,E,rcond=None)[0]
        err=np.abs(A@M-E).max(); assert err<5,f'the corners are {err:.0f} m off'
        o.append((b,M,pyproj.Transformer.from_crs(crs,32612,always_xy=True),abs(np.linalg.det(M[:2]))**.5))
    return o
def dots(i):
    """Every camping dot of a sheet in metres, with the scale of its frame in metres a point."""
    d=pymupdf.open(pdf(i)); p=d[0]; H=p.mediabox.height; P=[]
    for b in p.get_texttrace():
        if b['font']=='ESRIDefaultMarker' and (round(b['size'],1)==1.5 or re.search('(?i)dispersed_?camp|_Disp_',b.get('layer') or '')): P+=[((c[3][0]+c[3][2])/2,(c[3][1]+c[3][3])/2) for c in b['chars']]
    if len(P)<50: P=[((r.x0+r.x1)/2,(r.y0+r.y1)/2) for g in p.get_drawings() for r,f in[(g['rect'],g.get('fill'))] if g['type']=='f' and len(g['items'])==16 and .9<r.width<1.7 and f and abs(f[0]-.41)<.03]
    V=views(d,p); o=[]; area=lambda b:abs((b[2]-b[0])*(b[3]-b[1]))
    for x,y in P:
        y=H-y; c=[v for v in V if min(v[0][0],v[0][2])<=x<=max(v[0][0],v[0][2]) and min(v[0][1],v[0][3])<=y<=max(v[0][1],v[0][3])]
        if c: b,M,t,s=min(c,key=lambda v:area(v[0])); o.append((*t.transform(*(np.array([x,y,1])@M)),round(s,1)))
    return i,o
def frames(D,tree):
    """For each frame, less the small locator maps: how far its dots lie from the road, how far apart they are, and where they are."""
    S=[]
    for i,o in D:
        if len(o)<12: continue
        d=np.array(o); near=tree.query_nearest(shapely.points(d[:,:2]),return_distance=True,max_distance=400,all_matches=False)[1]; off=np.median(near)/np.median(d[:,2])
        for sc in np.unique(d[:,2]):
            P=d[d[:,2]==sc][:,:2]
            if len(P)>=12 and off*sc<200: t=cKDTree(P); S.append((off*sc,np.median(t.query(P,k=2)[0][:,1]),t,P.min(0)-500,P.max(0)+500))
    return S
STEP=30
def marked(c,S):
    """The stretches of a road with dots on either side, in metres from its start. Short breaks are closed and scraps dropped."""
    cum=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; L=cum[-1]; at=lambda s:np.c_[np.interp(s,cum,c[:,0]),np.interp(s,cum,c[:,1])]
    if L<20: return L,[],at
    s=np.arange(STEP/2,L,STEP) if L>STEP else np.array([L/2]); p=at(s); u=at(np.clip(s+40,0,L))-at(np.clip(s-40,0,L)); u/=np.maximum(np.hypot(*u.T),1e-6)[:,None]; side=np.c_[-u[:,1],u[:,0]]; ok=np.zeros(len(s),bool)
    for off,sp,t,lo,hi in S:
        if (c.min(0)>hi).any() or (c.max(0)<lo).any(): continue
        for g in(1,-1): ok|=t.query(p+side*off*g)[0]<max(sp*.62,off*.35)
    o=[]
    for v in s[ok]:
        if o and v-o[-1][1]<=250: o[-1][1]=v
        else: o.append([v,v])
    o=[[max(0,a-STEP/2),min(L,b+STEP/2)] for a,b in o]; return L,[x for x in o if x[1]-x[0]>=min(150,.7*L)],at

# ---- tables ----
def table(i):
    """Road numbers in the camping table of a sheet, without dashes."""
    p=pymupdf.open(pdf(i))[0]; ws=p.get_text('words'); o=set(); D=None
    for b in p.get_text('blocks'):
        pay=re.match(r'\s*Note: Dispersed camping allowed on all or portions',b[4])
        if not pay and not(re.fullmatch(r'(?i)\s*dispersed\s+camping( table)?\s*(\(.*\))?\s*',b[4]) and b[2]-b[0]>75): continue
        D=D or [g['rect'] for g in p.get_drawings()]; x=(b[0]+b[2])/2
        R=[r for r in D if r.x0<x<r.x1 and abs(r.y0-b[1])<12 and r.height>60 and r.width<900]
        r=(930,170,1490,470) if pay else tuple(max(R,key=lambda r:r.width*r.height)) if R else (x-240,b[1],x+240,b[1]+700)
        for w in ws:
            if r[0]<=w[0]<=r[2] and max(r[1],0 if pay else b[3]-2)<=w[1]<=r[3] and re.fullmatch(r'(\d{3,4}(-?[A-Z]\d?)?,?)+',w[4]): o|={x.replace('-','') for x in w[4].split(',') if x}
    return o
def short(f,i):
    """A road's number as the map's table gives it: Payette 51057 is 1057 and 50089 is 089, Uinta-Wasatch-Cache 80123 is 123."""
    i=i.replace('-',''); m=re.match(r'(\d{5})(?!\d)(.*)',i)
    return i if not m else (m[1][2:] if f!='Payette' or m[1][1]=='0' else m[1][1:])+m[2]

def give(S): global FR; FR=S
def job(a): k,c=a; return k,marked(c,FR)[:2]
def main():
    os.makedirs(W,exist_ok=True); SH=cached('sheets4.json',sheets)
    with cf.ThreadPoolExecutor(3) as e: list(e.map(fetch,SH))
    R=cached('roads4.json',roads); M=collections.defaultdict(list); out={}
    for s in SH:
        d=pymupdf.open(pdf(s['id'])); day=(d.metadata.get('creationDate') or '')[2:10]; f=F[s['f']]; txt=' '.join(d[0].get_text().split())
        assert 'says' in f or 'seen' in f,s['f']+': nothing to check its maps with'
        if 'says' in f and s['id'] in f.get('on',[s['id']]): assert re.search(f['says'],txt,re.I),f"{s['f']} {s['n']}: the camping sentence has changed, read the map again"
        if 'seen' in f: assert day==f['seen'],f"{s['f']} {s['n']}: a new picture, read the map again"
        g=s['g']['coordinates']; M[s['f']].append([title(s['n']),day[:4]+'-'+day[4:6],s['u'],round(os.path.getsize(pdf(s['id']))/1e6),[[v for q in p[0][:-1] for v in q] for p in(g if s['g']['type']=='MultiPolygon' else [g])]])
    L=[(f,p['id'],p['name'] or '',np.c_[T(*np.array(l,float)[:,:2].T)]) for f,p,g in R for l in([g['coordinates']] if g['type']=='LineString' else g['coordinates']) if p.get('id') and len(l)>1]
    dotted=[f for f in F if not F[f].get('all')]; tree=shapely.STRtree([shapely.LineString(c) for f,_,_,c in L if f in dotted])
    with mp.Pool() as P:
        S=frames(P.map(dots,[s['id'] for s in SH if s['f'] in dotted],chunksize=1),tree); print(len(S),'frames with dots, offset in metres',[round(s[0]) for s in S])
        tabs={f:set().union(*P.map(table,F[f]['tabs'],chunksize=1)) for f in F if F[f].get('tabs')}; print({f:len(t) for f,t in tabs.items()},'numbers in tables')
    with mp.Pool(initializer=give,initargs=(S,)) as P: H=dict(P.imap_unordered(job,[(k,l[3]) for k,l in enumerate(L) if l[0] in dotted],chunksize=100))
    back=pyproj.Transformer.from_crs(32612,4326,always_xy=True).transform
    for f,c in F.items():
        mine=[(k,l) for k,l in enumerate(L) if l[0]==f]; no=set(c.get('no',[])); site={l[1] for _,l in mine if SITE.search(l[2].upper())}; say=f'{f}: {len({l[1] for _,l in mine})} roads'
        if c.get('all'): out[f]=dict(ft=c['ft'],all=1,no=sorted(no|site)); print(say,len(no|site),'left out')
        else:
            by=collections.defaultdict(list); full=[]; part={}; km=[0,0,0]
            for k,l in mine: by[l[1]].append((l[3],*H[k]))
            for i,ls in by.items():
                m=sum(b-a for _,_,o in ls for a,b in o); n=sum(x[1] for x in ls)
                if i in no or i in site or not m: continue
                if f in tabs and short(f,i) not in tabs[f]: km[2]+=m; continue
                gap=max([max([b-a for a,b in zip([0]+[x[1] for x in o],[x[0] for x in o]+[L0])],default=L0) for _,L0,o in ls])
                if gap<=300: full.append(i); km[0]+=n; continue
                pts=[]; km[1]+=m
                for c0,_,o in ls:
                    at=marked(c0,[])[2]
                    for a,b in o: n2=max(1,round((b-a)/120)); pts+=[[round(v*1e4) for v in back(*q)] for q in at(a+(np.arange(n2)+.5)*(b-a)/n2)]
                q=[pts[0][0],pts[0][1]]
                for a,b in zip(pts,pts[1:]): q+=[b[0]-a[0],b[1]-a[1]]
                part[i]=q
            out[f]=dict(ft=c['ft'],some=1,r=sorted(full),p=dict(sorted(part.items()))); print(say,f'{len(full)} marked all along ({km[0]/1e3:.0f} km), {len(part)} in places ({km[1]/1e3:.0f} km), {km[2]/1e3:.0f} km with dots but not in the table')
        if 'x' in c: out[f]['x']=c['x']
        out[f]['m']=sorted(M[f])
    json.dump(dict(v=1,made=time.strftime('%Y-%m-%d'),f=out),open(OUT,'w'),separators=(',',':')); print(os.path.getsize(OUT),'bytes')
if __name__=='__main__': main()
