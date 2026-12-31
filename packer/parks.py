"""Makes assets/www/parks.json: national, provincial, state and territorial parks and forests, so search finds them with no region downloaded.
Usage: pip install pyshp; python parks.py <work folder>. Names and positions: Wikidata (CC0). State and province outlines: Natural Earth (public domain).
Out: [[state or province, trail region id, [name, lon*1000, lat*1000, name, ...]], ...]"""
import sys, os, re, csv, io, json, time, unicodedata, urllib.request, urllib.parse, collections
import shapefile, regions
W=os.path.abspath(sys.argv[1]); OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/parks.json'); UA={'User-Agent':'Bushline park list builder (+https://github.com/Racial1/Bushline)'}
KEEP=re.compile(r"\b((national|provincial|state|territorial|interprovincial|marine|regional) (\w+ )?(park|forest|grassland|monument|preserve|reserve|seashore|lakeshore|recreation area|natural area|scenic area|historical park|conservation area)|national river|scenic riverway|wilderness|conservation (park|reserve)|provincial recreation area|national wildlife (refuge|area)|biosphere reserve|parc (national|provincial|régional|marin|d'état|de conservation)|parque (nacional|estatal)|reserva de la biosfera|forest park|réserve (faunique|écologique))\b",re.I)
KNOWN=re.compile(r'\b(parks?|parc|reserves?|forest|preserve|refuge|sanctuary|protected area|country)\b',re.I)   # other names need to be well known: articles in 4 languages
DROP=re.compile(r"\b(former|proposed|unnamed|visitor cent|golf|county park|historic district|headquarters|museum|cemetery|locality|agreement|covenant|wilderness (lodge|camp)|biosphere reserve of)\b|\(No",re.I)
Q='''SELECT ?i ?c ?s ?n WHERE { hint:Query hint:optimizer "None". {SELECT DISTINCT ?t WHERE {?t wdt:P279* wd:Q473972}} ?i wdt:P31 ?t; wdt:P17 wd:%s; wdt:P625 ?c; wikibase:sitelinks ?s; rdfs:label ?n. FILTER(lang(?n)="en") FILTER NOT EXISTS {?i wdt:P576 ?x} FILTER NOT EXISTS {?i wdt:P3999 ?y} FILTER NOT EXISTS {?i wdt:P1366 ?z} }'''
def fetch(f,url,**k):
    f=os.path.join(W,f)
    if not os.path.exists(f):
        b=urllib.request.urlopen(urllib.request.Request(url,headers={**UA,**k.pop('h',{})},**k),timeout=90).read(); open(f,'wb').write(b); time.sleep(2)
    return f
norm=lambda s:re.sub(r'[\u0300-\u036f]','',unicodedata.normalize('NFD',s)).lower()
def inside(p,s):
    n=False
    for a,b in zip(s.parts,list(s.parts[1:])+[len(s.points)]):
        r=s.points[a:b]
        for (x1,y1),(x2,y2) in zip(r,r[1:]):
            if (y1>p[1])!=(y2>p[1]) and p[0]<(x2-x1)*(p[1]-y1)/(y2-y1)+x1: n=not n
    return n
def main():
    os.makedirs(W,exist_ok=True); z=fetch('ne.zip','https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip')
    C={'CA':'Q16','US':'Q30','MX':'Q96','AU':'Q408','NZ':'Q664'}; T={'PR':'Puerto Rico','VI':'US Virgin Islands'}; S=collections.defaultdict(list)
    for r in shapefile.Reader(z).iterShapeRecords():
        d=r.record.as_dict()
        if d['iso_a2'] in C and d['name']: S[d['iso_a2']].append((d['name'],r.shape))
        elif d['iso_a2'] in T: S['US'].append((T[d['iso_a2']],r.shape))
    out=collections.defaultdict(list); lost=[]
    best={}   # places are sorted by position alone: Wikidata has Hawaii Volcanoes under Canada
    for cc,q in C.items():
        f=fetch(f'wd-{cc}.csv','https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':Q%q}).encode(),h={'Accept':'text/csv'}); t=open(f,encoding='utf8').read()
        if 'TimeoutException' in t: os.remove(f); raise SystemExit('Wikidata took too long, try again')
        for r in csv.DictReader(io.StringIO(t)):
            n=re.sub(r'\s+',' ',r['n']).strip()
            if not r['c'].startswith('Point(') or not (KEEP.search(n) or int(r['s'])>3 and KNOWN.search(n)) or DROP.search(n): continue
            x,y=map(float,re.findall(r'-?[\d.]+(?:[Ee]-?\d+)?',r['c'])[:2]); best.setdefault(r['i'],(n[0].upper()+n[1:],x,y,int(r['s'])))
    seen=collections.defaultdict(list)
    for n,x,y,s in sorted(best.values(),key=lambda a:-a[3]):
        if any(abs(x-a)<1 and abs(y-b)<1 for a,b in seen[norm(n)]): continue
        cc,st=next(((c,m) for c,l in S.items() for m,g in l if g.bbox[0]<=x<=g.bbox[2] and g.bbox[1]<=y<=g.bbox[3] and inside((x,y),g)),(0,0))
        if not st:   # marine parks and shorelines
            d,cc,st=min((min((abs(a-x)*.7+abs(b-y) for a,b in g.points),default=99),c,m) for c,l in S.items() for m,g in l)
            if d>1.5: lost.append(n); continue
        seen[norm(n)].append((x,y)); st={'Québec':'Quebec'}.get(st,st); sl=regions.slug(st); out[(st,sl if sl in regions.ALL else {'MX':'mexico','AU':'australia','NZ':'new-zealand'}.get(cc,''))].append((n,round(x*1000),round(y*1000)))
    J=[[a,b,[v for p in sorted(l) for v in p]] for (a,b),l in sorted(out.items())]
    with open(OUT,'w',encoding='utf8') as f: f.write('[\n'+',\n'.join(json.dumps(j,ensure_ascii=False,separators=(',',':')) for j in J)+'\n]\n')
    print(sum(len(j[2])//3 for j in J),'parks,',os.path.getsize(OUT)//1000,'KB. No region:',[j[0] for j in J if not j[1]],'Dropped:',len(lost),lost[:15])
if __name__=='__main__': main()
