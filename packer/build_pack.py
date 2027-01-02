"""Builds one trail pack (.blp) per region for Bushline: every mapped trail, unpaved road and connecting road.
Usage: python build_pack.py <work folder> <region ...>     Regions: ontario, utah, canada, usa, mexico, all. Safe to stop and restart."""
import sys, os, hashlib, json, gzip, re, struct, time, zlib, unicodedata, urllib.request, urllib.error, shutil, gc
from array import array
import numpy as np, osmium
import gov, regions
from osmium.filter import KeyFilter
OUT_ENV=os.environ.get('BL_OUT'); HERE=os.path.dirname(os.path.abspath(__file__)); W=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(HERE,'work'))
OUT=OUT_ENV or os.path.join(HERE,'regions'); Q=100000; CELL=4
ROADS=set('motorway trunk primary secondary tertiary motorway_link trunk_link primary_link secondary_link tertiary_link unclassified residential living_street road track path bridleway'.split())
KEEP='highway name ref surface tracktype smoothness 4wd_only access vehicle motor_vehicle motorcar 4wd atv ohv motorcycle snowmobile foot bicycle horse oneway width maxwidth maxwidth:physical seasonal winter_service operator mtb:scale sac_scale description ford bridge incline trail_visibility junction maxspeed destination toll'.split()
PKEEP='name fee reservation capacity drinking_water toilets power_supply tents caravans backcountry access operator phone website opening_hours description ele openfire shower seasonal sport climbing:grade:yds_class wheelchair fuel:diesel fuel:propane fuel:lpg compressed_air sanitary_dump_station trailer caravan motorhome hgv capacity:trailer capacity:caravan capacity:motorhome maxstay surface brand'.split()
def say(*a): print(time.strftime('%H:%M:%S'),*a,flush=True)

def fetch(url,out,tries=12):
    """Resumes a partial download instead of starting again."""
    if os.path.exists(out): return
    part=out+'.part'
    for n in range(tries):
        try:
            have=os.path.getsize(part) if os.path.exists(part) else 0
            r=urllib.request.Request(url,headers={'User-Agent':'Bushline trail pack builder (+https://github.com/Racial1/Bushline)',**({'Range':f'bytes={have}-'} if have else {})})
            with urllib.request.urlopen(r,timeout=90) as i:
                if have and i.status!=206: have=0
                total=have+int(i.headers.get('Content-Length') or 0); t=0
                with open(part,'ab' if have else 'wb') as o:
                    while True:
                        b=i.read(1<<20)
                        if not b: break
                        o.write(b); have+=len(b)
                        if time.time()-t>5: t=time.time(); print(f'   {have/1e6:,.0f} of {total/1e6:,.0f} MB',end='\r',flush=True)
            if total and have<total: raise IOError('connection dropped')
            os.replace(part,out); return
        except urllib.error.HTTPError as e:
            if e.code==416: os.remove(part)
            elif e.code==404: raise
            say('  retrying:',e); time.sleep(min(300,20*2**n))   # the free map server limits busy addresses, so wait longer each time
        except OSError as e: say('  retrying:',e); time.sleep(min(300,10*2**n))
    raise SystemExit('Could not download '+url)

def get_province(p,src,ext='-latest.osm.pbf'):
    path=regions.ALL[p][2] if p in regions.ALL else p; b=os.environ.get('BL_GEO','https://download.geofabrik.de')+('/' if path[0]=='/' else '/north-america/'); path=path.strip('/')
    try: fetch(f'{b}{path}/{path.split("/")[-1]}{ext}',src)
    except urllib.error.HTTPError: fetch(f'{b}{path}{ext}',src)   # the older address

def keep_way(t):
    h=t.get('highway')
    if h in ROADS: return True
    if h in('footway','cycleway'): return 'name' in t and t.get('footway') not in('sidewalk','crossing')
    return h=='service' and ('name' in t or 'service' not in t) and t.get('access') not in('private','no','customers')
def towable(t):
    """A car park that says it takes trailers, motorhomes or trucks, or is called a staging area or the like. Lots kept for heavy trucks alone don't count. core.js has the same rule."""
    if t.get('access') in('no','private','customers','permit','delivery','residents') or t.get('trailer')=='no': return False
    return any(t.get(k) in('yes','designated','permissive') or re.match('[1-9]',t.get('capacity:'+k,'')) for k in('trailer','caravan','motorhome')) or t.get('hgv')=='yes' or bool(re.search(r'\b(trailers?|staging|sno-?park|snow ?park|snowmobile|sled)\b',t.get('name',''),re.I))
def poi_kind(t):
    u=t.get('tourism'); a=t.get('amenity'); l=t.get('leisure'); n=t.get('natural'); i=t.get('information'); sp=t.get('sport','')
    if t.get('waterway')=='waterfall': return 'falls'
    if n=='hot_spring': return 'hot'
    if n=='cave_entrance': return 'cave'
    if t.get('highway')=='trailhead' or i=='trailhead': return 'trailhead'
    if a=='toilets': return 'wc'
    if a=='sanitary_dump_station': return 'dump'
    if a=='ranger_station' or i in('office','visitor_centre'): return 'info'
    if l=='fishing': return 'fish'
    if l=='swimming_area' or n=='beach': return 'swim'
    if 'put_in' in t.get('canoe','')+t.get('whitewater','') or 'egress' in t.get('canoe','')+t.get('whitewater',''): return 'paddle'
    if 'climbing' in sp and l!='sports_centre' and 'building' not in t: return 'climb'
    if re.search(r'motocross|\batv\b|4wd|4x4|off.?road',sp): return 'ohv'
    if u in('camp_site','camp_pitch','caravan_site'): return 'camp_wild' if t.get('backcountry')=='yes' else 'camp'
    if a=='shelter' and t.get('shelter_type') in('public_transport','bus_stop'): return ''
    if u=='wilderness_hut' or t.get('amenity')=='shelter': return 'shelter'
    if a=='shower': return 'shower'
    if t.get('highway') in('rest_area','services'): return 'rest'
    if a!='fuel' and (t.get('shop')=='gas' or t.get('vending')=='gas'): return 'propane'
    if a!='fuel' and t.get('shop') in('car_repair','tyres'): return 'repair'
    if a=='compressed_air': return '' if t.get('bicycle') in('yes','designated') or t.get('motor_vehicle')=='no' else 'air'
    if a=='water_point' or t.get('man_made')=='water_tap' and t.get('drinking_water')=='yes': return 'water'
    if u=='viewpoint': return 'view'
    if u=='picnic_site': return 'picnic'
    if t.get('amenity')=='fuel': return 'fuel'
    if t.get('amenity')=='drinking_water' or t.get('natural')=='spring': return 'water'
    if t.get('leisure')=='slipway': return 'launch'
    if t.get('ford') and t.get('ford')!='no' and 'highway' not in t: return 'ford'
    if t.get('barrier') in('gate','lift_gate','swing_gate','bollard','block') and t.get('access') in('no','private'): return 'gate'
    if t.get('natural')=='peak': return 'peak'
    if a=='parking' and towable(t): return 'trailer'
    if t.get('place') in('city','town','village','hamlet','locality'): return 'place'
    if 'name' in t:
        if t.get('natural')=='water': return 'lake'
        if t.get('leisure') in('park','nature_reserve') or t.get('boundary') in PROTECTED: return 'park'
    return ''
PROTECTED=('national_park','protected_area')   # many big parks and national forests have only this tag
KEYS=('highway','tourism','amenity','natural','leisure','ford','barrier','place','sport','information','canoe','whitewater','shop','vending','man_made')

def filter_province(p):
    out=f'{W}/{p}.v4.pbf'
    if os.path.exists(out): return out
    src=f'{W}/{p}.osm.pbf'; say(p,'downloading'); get_province(p,src)
    say(p,'picking out trails and roads'); tmp=f'{W}/{p}.tmp.pbf'
    with osmium.BackReferenceWriter(tmp,ref_src=src,overwrite=True,remove_tags=False) as w:
        for o in osmium.FileProcessor(src).with_filter(KeyFilter(*KEYS)):
            t=dict(o.tags)
            if (o.is_way() and keep_way(t)) or poi_kind(t): w.add(o)
        for o in osmium.FileProcessor(src).with_filter(osmium.filter.TagFilter(('waterway','waterfall'))): w.add(o)   # on their own: the waterway key alone would drag in every creek
        for o in osmium.FileProcessor(src).with_filter(osmium.filter.TagFilter(*[('boundary',v) for v in PROTECTED])):   # and the boundary key every town limit
            t=dict(o.tags)
            if 'name' in t and not any(k in t for k in KEYS): w.add(o)
        for o in osmium.FileProcessor(src).with_filter(osmium.filter.TagFilter(('type','restriction'))): w.add(o)   # no left turn and the like, for driving directions
    os.replace(tmp,out)
    gc.collect()
    if '--keep' not in sys.argv:
        try: os.remove(src)
        except OSError: pass   # Windows can hold the file a little longer; it is only disk space
    return out

def ban(t,members):
    """A turn restriction as (from way, via node, to way, 1 if it is the only way allowed), or None when it isn't for cars, isn't always, or isn't at one junction."""
    v=t.get('restriction') or t.get('restriction:motorcar') or ''
    if not re.match('(no|only)_',v) or v=='no_u_turn' or 'motorcar' in t.get('except','').split(';'): return None
    a=[m[1] for m in members if m[2]=='from' and m[0]=='w']; n=[m[1] for m in members if m[2]=='via']; b=[m[1] for m in members if m[2]=='to' and m[0]=='w']
    if len(a)!=1 or len(n)!=1 or len(b)!=1 or [m for m in members if m[2]=='via'][0][0]!='n': return None
    return a[0],n[0],b[0],int(v.startswith('only_'))
def fresh():
    global wid,off,refs,X,Y,tags,pois,seen,intern,bans
    bans=[]
    wid=array('q'); off=array('q',[0]); refs=array('q'); X=array('i'); Y=array('i'); tags=[]; pois={}; seen=set(); intern={}
def load(path):
    centre={}; sm=osmium.FileProcessor(path).with_locations()
    for o in sm:
        if o.is_node():
            if not len(o.tags): continue
            t=dict(o.tags); k=poi_kind(t)
            if k: pois['n%d'%o.id]=(k,round(o.location.lon*Q),round(o.location.lat*Q),{a:t[a] for a in PKEEP if a in t})
            continue
        t=dict(o.tags)
        if o.is_way():
            g=[(n.ref,round(n.location.lon*Q),round(n.location.lat*Q)) for n in o.nodes if n.location.valid()]
            if not g: continue
            xs=[a[1] for a in g]; ys=[a[2] for a in g]; c=centre[o.id]=(min(xs),min(ys),max(xs),max(ys))
            if keep_way(t) and len(g)>1 and o.id not in seen:
                seen.add(o.id); wid.append(o.id); refs.extend(a[0] for a in g); X.extend(xs); Y.extend(ys); off.append(len(refs))
                s=json.dumps({a:t[a] for a in KEEP if a in t},ensure_ascii=False,separators=(',',':')); tags.append(intern.setdefault(s,s))
            k=poi_kind(t)
            if k: pois['w%d'%o.id]=(k,(c[0]+c[2])//2,(c[1]+c[3])//2,{a:t[a] for a in PKEEP if a in t})
        elif o.is_relation():
            if t.get('type')=='restriction':
                q=ban(t,[(m.type,m.ref,m.role) for m in o.members])
                if q: bans.append(q)
                continue
            k=poi_kind(t); cs=[centre[m.ref] for m in o.members if m.type=='w' and m.ref in centre] if k else []
            if cs: pois['r%d'%o.id]=(k,(min(c[0] for c in cs)+max(c[2] for c in cs))//2,(min(c[1] for c in cs)+max(c[3] for c in cs))//2,{a:t[a] for a in PKEEP if a in t})

def thin(x,y,fixed,lim=1.6):
    """Drops points within about 1.6 m of the line through their neighbours. Junctions and ends always stay, so routing still connects."""
    idx=np.arange(len(x))
    for parity in(0,1,0,1):
        a,b,c=idx[:-2],idx[1:-1],idx[2:]; kx=np.cos(np.radians(y[b]/Q)); dx,dy=(x[c]-x[a])*kx,(y[c]-y[a]).astype(float); ex,ey=(x[b]-x[a])*kx,(y[b]-y[a]).astype(float)
        l=dx*dx+dy*dy; f=np.clip(np.where(l>0,(ex*dx+ey*dy)/np.maximum(l,1e-9),0),0,1); d=np.hypot(ex-f*dx,ey-f*dy)*1.112
        drop=(d<lim)&(np.arange(len(b))%2==parity)&~fixed[b]&(np.sqrt(l)<400)
        keep=np.ones(len(idx),bool); keep[1:-1]=~drop; idx=idx[keep]
    return idx

NOLAND=',"noland":true'
def norm(s): return re.sub(r'[\u0300-\u036f]','',unicodedata.normalize('NFD',s)).lower()
MOTOR=('motorcar','4wd','motor_vehicle','atv','ohv','motorcycle')
def name_kind(t):
    h=t['highway']
    if h=='track': return 'track'
    if h in('path','footway','bridleway','cycleway'):
        if any(t.get(k) in('yes','designated','permissive','official') for k in MOTOR): return 'atv'
        return 'snow' if t.get('snowmobile') in('yes','designated','permissive','official') else 'bike' if h=='cycleway' else 'hike'
    if t.get('tracktype') or t.get('4wd_only')=='yes' or re.match('unpaved|gravel|fine_gravel|dirt|earth|ground|grass|sand|mud|compacted',t.get('surface','')): return 'gravel'
    return ''

def build(rid):
    name,country,_=regions.ALL.get(rid,(rid.title(),'Canada',rid)); fresh(); f=filter_province(rid); say(rid,'reading'); load(f)
    if not len(wid): raise RuntimeError('no trails found in the download')
    x=np.frombuffer(X,np.int32).astype(np.int64); y=np.frombuffer(Y,np.int32).astype(np.int64); r=np.frombuffer(refs,np.int64); o=np.frombuffer(off,np.int64)
    S0=Q//CELL; say('finding junctions'); s=np.argsort(r,kind='stable'); rs=r[s]; same=np.zeros(len(r),bool); eq=rs[1:]==rs[:-1]; same[s[1:][eq]]=True; same[s[:-1][eq]]=True; same[o[:-1]]=True; same[o[1:]-1]=True
    B={}   # by square: [from, x, y, to, only]
    if bans:
        at=np.minimum(np.searchsorted(rs,[b[1] for b in bans]),len(rs)-1)
        for (a,v,c,only),k in zip(bans,at.tolist()):
            if rs[k]==v and a in seen and c in seen: px,py=int(x[s[k]]),int(y[s[k]]); B.setdefault((px//S0+100000)*1000000+(py//S0+1000),[]).append([a,px,py,c,only])
        say(f'{sum(map(len,B.values())):,} turn restrictions')
    del s,rs; idx=thin(x,y,same); say(f'{len(x):,} points thinned to {len(idx):,}')
    x=x[idx]; y=y[idx]; o=np.searchsorted(idx,o); n=len(wid); way=np.repeat(np.arange(n),np.diff(o)); S=Q//CELL
    code=(x//S+100000)*1000000+(y//S+1000); pr=np.unique(np.stack([code,way],1),axis=0); say(f'{len(pr):,} way pieces')
    dx=np.diff(x,prepend=0); dy=np.diff(y,prepend=0); dx[o[:-1]]=x[o[:-1]]; dy[o[:-1]]=y[o[:-1]]; D=np.stack([dx,dy],1)
    cid=lambda c:f'{c//1000000-100000}_{c%1000000-1000}'
    P={}
    for i,(k,a,b,t) in pois.items(): P.setdefault((a//S+100000)*1000000+(b//S+1000),[]).append({'i':i,'k':k,'x':a,'y':b,'t':t})
    near=lambda a,b:[v for i in(-1,0,1) for j in(-1,0,1) for v in by.get((a//500+i,b//500+j),())]; by={}
    for v in pois.values():
        if v[0] in('wc','water'): by.setdefault((v[1]//500,v[2]//500),[]).append(v)
    G={}; gn=[]; gp=[]; who=set(); mine=set(np.unique(pr[:,0]).tolist())
    ll=[(c//1000000-100000)/CELL for c in mine]; la=[(c%1000000-1000)/CELL for c in mine]; neg=[v for v in ll if v<0]; west=neg if 2*len(neg)>len(ll) else [v for v in ll if v>=0]   # Alaska and New Zealand have islands across the date line
    box=[min(west),min(la),max(west)+1/CELL,max(la)+1/CELL]
    files,bad=([],[]) if '--nogov' in sys.argv else gov.run(f'{W}/gov',rid,country,box,say)
    for f in files:
        for m,l in enumerate(open(f'{W}/gov/{f}',encoding='utf8')):
            j=json.loads(l)
            if 'pt' in j:   # campgrounds and activity sites
                a,b=round(j['pt'][0]*Q),round(j['pt'][1]*Q)
                if j.get('once') and any(k==j['k'] and abs(y-b)<130 and abs(x-a)<180 for k,x,y,_ in near(a,b)): continue   # OpenStreetMap has it already
                c=(a//S+100000)*1000000+(b//S+1000)
                if country!='United States' or c in mine: P.setdefault(c,[]).append({'i':j['i'],'k':j['k'],'x':a,'y':b,'t':{'name':j['n'],**j['t'],'source':j['who']}}); gp.append((j['n'],j['k'],a,b))
                continue
            a=np.array(j['g'],float); gx=np.round(a[:,0]*Q).astype(np.int64); gy=np.round(a[:,1]*Q).astype(np.int64)
            if country=='United States' and (gx[0]//S+100000)*1000000+(gy[0]//S+1000) not in mine: continue   # the box around a state takes in its neighbours
            who.add(j['who']); fx=np.zeros(len(gx),bool); fx[0]=fx[-1]=True
            if len(gx)>2: ii=thin(gx,gy,fx); gx,gy=gx[ii],gy[ii]
            e={'i':j.get('i') or f'{f[:-6]}{m}','who':j['who'],'n':j['n'],'t':j['t'],'x':j.get('x',0),**({'m':j['m']} if j.get('m') else {}),'g':np.stack([np.diff(gx,prepend=0),np.diff(gy,prepend=0)],1).ravel().tolist()}
            for c in set(((gx//S+100000)*1000000+(gy//S+1000)).tolist()): G.setdefault(c,[]).append(e)
            if j['n']: gn.append((j['n'],'gov',int(gx[len(gx)//2]),int(gy[len(gy)//2])))
    L=None   # stays None where there is no land data, which tells the app it can still fetch some
    if country=='United States' and '--nogov' not in sys.argv:
        import land   # only here, so that building map pictures doesn't need shapely
        f=f'{W}/gov/land_{rid}.jsonl'
        # A failure stops the region here, so that the last good file, which has its land, stays up
        if not os.path.exists(f): say(land.WHO,'downloading'); land.fetch(f,rid,box,say)
        L=land.cut(f,rid,mine,box,CELL); who.add(land.WHO)
    flag=NOLAND if L is None else ''
    if country=='Canada' and '--nogov' not in sys.argv:
        import crown   # the flag stays: a square on a border still has another side to fetch
        L=crown.build(rid,f'{W}/gov',mine,box,CELL,fetch,say); who.add(crown.WHO)   # a failure stops here too
    cells=sorted(set(np.unique(pr[:,0]).tolist())|set(P)|set(G)|set(L or {})); st=np.searchsorted(pr[:,0],cells); en=np.searchsorted(pr[:,0],cells,'right')
    say(f'writing {len(cells):,} map squares'); body=f'{W}/body.tmp'; index={}; pos=0; now=int(time.time()*1000)
    with open(body,'wb') as fo:
        for c,a,b in zip(cells,st,en):
            ws=','.join(f'{{"i":{wid[w]},"t":{tags[w]},"g":[{",".join(map(str,D[o[w]:o[w+1]].ravel().tolist()))}]}}' for w in pr[a:b,1].tolist())
            j=f'{{"v":2,"t":{now},"w":[{ws}],"p":{json.dumps(P.get(c,[]),ensure_ascii=False,separators=(",",":"))},"g":{json.dumps(G.get(c,[]),ensure_ascii=False,separators=(",",":"))},"l":{json.dumps(L.get(c,[]),ensure_ascii=False,separators=(",",":")) if L else "[]"},"r":{json.dumps(B.get(c,[]),separators=(",",":"))},"miss":[]{flag}}}'
            z=gzip.compress(j.encode(),9,mtime=0); fo.write(z); index[cid(c)]=[pos,len(z)]; pos+=len(z)
    say('writing search names'); names={}
    def add(nm,k,a,b):
        nm=re.sub(r'[\t\r\n]+',' ',nm).strip()
        if nm and k: names.setdefault((nm,k,a//(2*S),b//(2*S)),(a,b))   # one entry per name per half degree
    for k,a,b,t in pois.values():
        if 'name' in t: add(t['name'],k,a,b)
    for w in range(n):
        if '"name"' in tags[w]:
            t=json.loads(tags[w]); m=(o[w]+o[w+1])//2; add(t['name'],name_kind(t),int(x[m]),int(y[m])) if 'name' in t else None
    for g in gn+gp: add(*g)
    nz=gzip.compress(''.join(f'{norm(nm)}\t{nm}\t{k}\t{a}\t{b}\n' for (nm,k,_,_),(a,b) in names.items()).encode(),9)
    info={'id':rid,'name':name,'country':country,'date':time.strftime('%Y-%m-%d'),'who':sorted(who),'ways':n,'bbox':box,'missing':bad,'stops':1}   # stops: has trailer parking, repair shops and the like, so the app needn't say they are missing
    h=gzip.compress(json.dumps({**info,'cells':index,'names':[pos,len(nz)]},ensure_ascii=False,separators=(',',':')).encode(),9)
    os.makedirs(OUT,exist_ok=True); out=f'{OUT}/{rid}.blp'
    with open(out+'.part','wb') as fo:
        fo.write(b'BLP3'+struct.pack('>I',len(h))+h)
        with open(body,'rb') as i: shutil.copyfileobj(i,fo,1<<20)
        fo.write(nz)
    os.remove(body); os.replace(out+'.part',out); sha=hashlib.sha256()
    with open(out,'rb') as f:
        for b in iter(lambda:f.read(1<<20),b''): sha.update(b)
    # The checksum in the name keeps a second build on one day from replacing a file the app's list still points to. trails.yml removes the old file once the new list is up.
    json.dump({**info,'size':os.path.getsize(out),'sha256':sha.hexdigest(),'file':f'{rid}-{info["date"]}-{sha.hexdigest()[:8]}.blp'},open(f'{OUT}/{rid}.json','w',encoding='utf8'),ensure_ascii=False)
    say(f'{name} READY. {n:,} trails and roads, {len(pois)+len(gp):,} places, {os.path.getsize(out)/1e6:.1f} MB'+(f'. Left out (server trouble): {", ".join(bad)}' if bad else ''))
    return bad

def main():
    os.makedirs(W,exist_ok=True); want=[a for a in sys.argv[2:] if not a.startswith('-')]
    try: want=regions.pick(want)
    except SystemExit:
        if '--test' not in sys.argv: raise
    if not want: raise SystemExit('Say which regions, for example: ontario utah mexico')
    failed=[]
    for r in want:
        if os.path.exists(f'{OUT}/{r}.blp') and '--again' not in sys.argv: say(r,'is already built'); continue
        if shutil.disk_usage(W).free<5e9: raise SystemExit('Less than 5 GB free on this drive. Make some room, then run this again.')
        try:
            if build(r): failed.append(r+' (built, but some government data is missing)')
        except (Exception,SystemExit) as e:
            if len(want)==1: raise
            failed.append(r); say(r,'FAILED:',e)
    say('ALL DONE. The packs are in',OUT)
    if failed: say('Needs another try:',', '.join(failed))
if __name__=='__main__': main()
