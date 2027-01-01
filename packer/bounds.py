"""Makes assets/www/bounds/: the outlines behind the "Ajax, Ontario, Canada" line by the search box, so it works offline and asks no server where the map is.
Usage: pip install pyshp shapely; python bounds.py <work folder>. Run areas.py and towns.py first.
Sources: provinces, states and countries: Natural Earth (public domain). Canada: Statistics Canada, 2021 census subdivisions and divisions (Statistics Canada Open Licence).
US: Census Bureau cartographic boundary files, 2023 (public domain). Mexico, Australia, New Zealand: geoBoundaries (CC BY 4.0), made from World Bank, ABS and Stats NZ files. Places in Australia, New Zealand and unorganized Canada: towns.json.
Out: index.json = {"world": [[country, outline...], ...], "areas": [[file, province or state, country, outline...], ...]}
and one file per province or state of those five countries: {"t": [[town, outline...], ...], "d": [[county or district, outline...], ...], "p": [place, lon*1000, lat*1000, size as in towns.json, ...]}.
An outline is one ring, written as differences in steps of 1/1000 degree, each number in the way of Google's encoded polylines but with an alphabet that JSON needs no escapes for. A point is inside when it is inside an odd number of a place's rings. names.js and where.js read it."""
import sys, os, json, re, math, time, collections, urllib.request, urllib.parse, concurrent.futures, zipfile, io, shutil
import shapefile, shapely
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
import parks, areas
W=os.path.abspath(sys.argv[1]); WWW=areas.WWW; OUT=WWW+'bounds/'; STEP=1000
STAT='https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Digital_boundary_files/MapServer/'; CENSUS='https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_%s_500k.zip'
ABC='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
PR={'10':'Newfoundland and Labrador','11':'Prince Edward Island','12':'Nova Scotia','13':'New Brunswick','24':'Quebec','35':'Ontario','46':'Manitoba','47':'Saskatchewan','48':'Alberta','59':'British Columbia','60':'Yukon','61':'Northwest Territories','62':'Nunavut'}
# In New England the towns cover the land, as municipalities do in Canada; the census places there are only the middles of them.
NEW={'CT','MA','ME','NH','RI','VT'}
def num(v):
    v=v*2 if v>=0 else -v*2-1; s=''
    while v>=32: s+=ABC[32+(v&31)]; v>>=5
    return s+ABC[v]
def rings(g,least):
    """The rings of a shape as text. Specks under `least` square degrees go, but never the whole shape."""
    P=[p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and not p.is_empty]; big=max((p.area for p in P),default=0); o=[]
    for r in [r for p in P if p.area>=least or p.area==big for r in (p.exterior,*p.interiors) if r is p.exterior or shapely.Polygon(r).area>=least]:
        q=[]
        for x,y in r.coords:
            c=(round(x*STEP),round(y*STEP))
            if not q or c!=q[-1]: q.append(c)
        if len(q)>1 and q[0]==q[-1]: q.pop()
        if len(q)<3: continue
        s='';a=b=0
        for x,y in q: s+=num(x-a)+num(y-b); a,b=x,y
        o.append(s)
    return o
def polys(g):
    """Only the areas of a shape: mending one can leave loose lines."""
    g=g if g.is_valid else shapely.make_valid(g); return shapely.MultiPolygon([q for p in getattr(g,'geoms',[g]) for q in getattr(p,'geoms',[p]) if q.geom_type=='Polygon'])
def stat(layer,name,many):
    f=f'{W}/{name}.geojson'
    if not os.path.exists(f):
        def get(q):
            for i in range(5):
                try:
                    with urllib.request.urlopen(f'{STAT}{layer}/query?'+urllib.parse.urlencode(q),timeout=170) as r: return json.load(r)
                except Exception as e: err=e; time.sleep(3*(i+1))
            raise err
        ids=sorted(get({'where':'1=1','returnIdsOnly':'true','f':'json'})['objectIds']); L=[ids[i:i+many] for i in range(0,len(ids),many)]
        with concurrent.futures.ThreadPoolExecutor(4) as p: F=[x for r in p.map(lambda c:get({'objectIds':','.join(map(str,c)),'outFields':'*','outSR':4326,'geometryPrecision':5,'f':'geojson'})['features'],L) for x in r]
        if len(F)!=len(ids): sys.exit(f'{name}: {len(F)} of {len(ids)} arrived')
        with open(f,'w') as o: json.dump({'features':F},o)
    with open(f) as i: return [(x['properties'],shape(x['geometry'])) for x in json.load(i)['features']]
def shp(path): return [(r.record.as_dict(),shape(r.shape.__geo_interface__)) for r in shapefile.Reader(path).iterShapeRecords() if r.shape.points]
def geob(iso):
    """A country's districts from geoBoundaries."""
    d=f'{W}/{iso}'; f=f'geoBoundaries-{iso}-ADM2'
    if not os.path.exists(f'{d}/{f}.shp'):
        with urllib.request.urlopen(f'https://www.geoboundaries.org/api/current/gbOpen/{iso}/ADM2/',timeout=60) as r: u=json.load(r)['staticDownloadLink']
        with zipfile.ZipFile(parks.fetch(iso+'.adm.zip',u)) as z:
            for e in('shp','dbf','shx'): z.extract(f'{f}.{e}',d)
    return shp(f'{d}/{f}.shp')
def canada():
    t=collections.defaultdict(list); d=collections.defaultdict(list)
    for p,g in stat(9,'csd',60):
        k=p['CSDTYPE']; n=p['CSDNAME']
        if k in('RDA','NO','SNO','SC'): continue   # unorganized: the census made up these names
        n=re.sub(r' \(Part\)|, Part \d+$','',n.split(' / ')[0]); n=re.sub(r'^Improvement District No\. *\d+ ','',n)
        if k in('IRI','S-É','SG','TAL'): n=re.sub(r' \d+[A-Z]?(-\d+)?$','',n)
        t[PR[p['PRUID']]].append(({'Québec':'Quebec City'}.get(n,n),g))
    for p,g in stat(4,'cd',10):
        k=p['CDTYPE']; n=p['CDNAME'].split(' / ')[0]; s=PR[p['PRUID']]
        if re.match(r'Division No|Region \d',n) or n==s: continue
        d[s].append((n+{'CTY':' County','DIS':' District','RD':' Regional District','REG':' Region'}.get(k,' County' if k=='CT' and s=='New Brunswick' else ''),g))
    return t,d
def usa():
    t=collections.defaultdict(list); d=collections.defaultdict(list); z=lambda n:shp(parks.fetch(f'us_{n}.zip',CENSUS%n))
    N={'Commonwealth of the Northern Mariana Islands','Guam','American Samoa'}; S={'United States Virgin Islands':'US Virgin Islands'}
    for p,g in z('place'):
        s=S.get(p['STATE_NAME'],p['STATE_NAME']); n=p['NAME']
        if s in N or p['STUSPS'] in NEW: continue
        if '(balance)' in n: n=re.split(r'[-/]| city| \(',n)[0]
        t[s].append((re.sub(r' \(.*\)$|/Trousdale County|^Urban (?=Honolulu)','',n),g))
    for p,g in z('cousub'):
        if p['STUSPS'] in NEW and p['LSAD'] in('43','25','39','86'): t[p['STATE_NAME']].append((p['NAME'] if p['LSAD']!='39' else p['NAMELSAD'].replace('plantation','Plantation'),g))
    for p,g in z('county'):
        s=S.get(p['STATE_NAME'],p['STATE_NAME'])
        if s not in N: d[s].append((p['NAMELSAD'].replace(' Municipio',''),g))
    return t,d
def other():
    t=collections.defaultdict(list); d=collections.defaultdict(list)
    for p,g in geob('MEX'): t[p['ADM1_NAME']].append((p['shapeName'],g))
    for p,g in geob('AUS'): d[p['ADM1_NAME']].append((re.sub(r' \((NSW|Tas\.|SA|Vic\.|WA|Qld|ACT)\)$','',p['shapeName']),g))
    for p,g in geob('NZL'):
        n=p['shapeName']
        if n!='Area Outside Territorial Authority': d[p['ADM1_NAME']].append(('Auckland' if n.endswith('Local Board Area') else re.sub(r' (City|Territory)$','',n),g))
    return t,d
def main():
    os.makedirs(W,exist_ok=True); parks.W=W; z=parks.fetch('ne.zip',areas.NE); A=json.load(open(WWW+'areas.json',encoding='utf8')); cc=list(areas.COUNTRY); key=lambda n:parks.norm(re.sub(r' (Region|District)$','',n))
    # Provinces and states, under the names areas.json has for them.
    prov=collections.defaultdict(list); names={(a[1],key(x)):a[0] for a in reversed(A['areas']) for x in [*a[11],a[0]]}; odd=[]
    for r in shapefile.Reader(z).iterShapeRecords():
        q=r.record.as_dict(); c={'PR':'US','VI':'US'}.get(q['iso_a2'],q['iso_a2'])
        if c not in cc or c=='FR' and q['iso_3166_2'][-2:] in areas.FAR: continue
        n={'PR':'Puerto Rico','VI':'US Virgin Islands'}.get(q['iso_a2']) or ('Mexico City' if q['iso_3166_2']in('MX-DIF','MX-CMX') else None)
        if not n:
            n=q['name'] if c in('US','CA') else q['name_en'] or q['name']
            if not n: continue
            n=names.get((cc.index(c),key(areas.NAME.get(n,n))))
        if not n: odd.append((c,q['name'])); continue
        prov[cc.index(c),n].append(shape(r.shape.__geo_interface__).buffer(0))
    small={}   # the three sources each have their own spelling of a state's name
    same={'Coahuila de Zaragoza':'Coahuila','Michoacan de Ocampo':'Michoacán','Queretaro de Arteaga':'Querétaro','Manawatu-Wanganui Region':'Manawatū-Whanganui','Chatham Islands Territory':'Chatham Islands'}
    for get,cs in((canada,[0]),(usa,[1]),(other,[2,3,4])):
        for i,src in enumerate(get()):
            for s,l in src.items():
                s=same.get(s,s)
                c=next((c for c in cs if (c,key(s)) in names),None)
                if c is None: odd.append(('no state',s,len(l))); continue
                small.setdefault((c,names[c,key(s)]),([],[]))[i].extend(l)
    near=collections.defaultdict(list)
    for s,_,a in json.load(open(WWW+'towns.json',encoding='utf8')):
        for i in range(0,len(a),4):
            if not re.match(r'(City|Shire|Town|Municipality|District) of ',a[i]): near[key(s)].append(a[i:i+4])
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT); dump=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':')); tot=collections.Counter(); ix=[]
    for (c,n),G in sorted(prov.items()):
        f=''
        if (c,n) in small:
            f=f'{cc[c].lower()}-'+re.sub(r'[^a-z]+','-',parks.norm(n)).strip('-'); o={}
            for k,l in zip('td',small[c,n]):
                l=[(m,polys(g)) for m,g in l]; S=shapely.coverage_simplify([g for _,g in l],.004 if k=='t' else .006) if l else []
                o[k]=sorted([m,*r] for (m,_),g in zip(l,S) if (r:=rings(g,2e-5 if k=='t' else 2e-4))); tot[k]+=len(o[k])
            p=near.get(key(n),[]) if c in(0,3,4) else []
            if c==0 and p: T=STRtree([g for _,g in small[c,n][0]]); p=[q for q in p if not len(T.query(Point(q[1]/1e3,q[2]/1e3),'intersects'))]
            o['p']=[v for q in p for v in q]; tot['p']+=len(p)
            with open(OUT+f+'.json','w',encoding='utf8') as h: h.write(dump(o)+'\n')
        ix.append([f,n,c,*rings(shapely.coverage_simplify([polys(shapely.unary_union(G))],.01)[0],1e-4)])
    world=[]
    for r in shapefile.Reader(parks.fetch('ne0.zip','https://naciscdn.org/naturalearth/50m/cultural/ne_50m_admin_0_countries.zip')).iterShapeRecords():
        q=r.record.as_dict()
        if q['NAME_LONG'] not in [x[0] for x in A['countries']]: world.append([q['NAME_EN'],polys(shape(r.shape.__geo_interface__))])
    S=shapely.coverage_simplify([g for _,g in world],.05); world=sorted([n,*rings(g,1e-3)] for (n,_),g in zip(world,S))
    with open(OUT+'index.json','w',encoding='utf8') as h: h.write('{"world":[\n'+',\n'.join(map(dump,world))+'\n],"areas":[\n'+',\n'.join(map(dump,ix))+'\n]}\n')
    Z=sorted((os.path.getsize(OUT+f)//1000,f) for f in os.listdir(OUT)); print(len(ix),'provinces and states;',dict(tot),sum(s for s,_ in Z),'KB. Largest:',Z[-5:],'Index:',[s for s in Z if s[1]=='index.json'],'Not matched:',odd,'No file:',[a[1] for a in ix if not a[0] and a[2]<5])
if __name__=='__main__': main()
