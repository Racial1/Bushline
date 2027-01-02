"""US public land for the region files, from the Protected Areas Database of the United States (PAD-US, US Geological Survey, public domain)."""
import http.client, json, math, os, re, urllib.parse
import shapely
from shapely.geometry import shape
import gov
PAD=os.environ.get('BL_PAD','https://services.arcgis.com')+'/v01gqwM5QqNysAAi/arcgis/rest/services/Fee_Managers_PADUS/FeatureServer/'
WHO='US public land (USGS)'   # the app looks for this name in the region's list of sources
CODES='AL,AK,AZ,AR,CA,CO,CT,DE,DC,FL,GA,HI,ID,IL,IN,IA,KS,KY,LA,ME,MD,MA,MI,MN,MS,MO,MT,NE,NV,NH,NJ,NM,NY,NC,ND,OH,OK,OR,PA,PR,RI,SC,SD,TN,TX,UT,VT,VI,VA,WA,WV,WI,WY'.split(',')
NAMES='alabama,alaska,arizona,arkansas,california,colorado,connecticut,delaware,district-of-columbia,florida,georgia,hawaii,idaho,illinois,indiana,iowa,kansas,kentucky,louisiana,maine,maryland,massachusetts,michigan,minnesota,mississippi,missouri,montana,nebraska,nevada,new-hampshire,new-jersey,new-mexico,new-york,north-carolina,north-dakota,ohio,oklahoma,oregon,pennsylvania,puerto-rico,rhode-island,south-carolina,south-dakota,tennessee,texas,utah,vermont,us-virgin-islands,virginia,washington,west-virginia,wisconsin,wyoming'.split(',')
STATE=dict(zip(NAMES,CODES))
FED={'BLM','USFS','NPS','FWS','USBR','USACE','TVA','DOD','DOE','ARS','NRCS','NOAA','BPA','OTHF'}
NOT="('NGO','PVT','TRIB')"   # charities', private and tribal land isn't public land
# UNKF is open sea
SMALL=40   # acres: city and county land under this is mostly playgrounds
WHERE=' AND '.join([f"State_Nm<>'UNKF' AND Mang_Type NOT IN{NOT} AND Own_Type NOT IN{NOT} AND GIS_Acres>0 AND (FeatClass='Fee' OR Mang_Name='DOD')",
    f"(Mang_Type NOT IN('LOC','DIST','JNT','UNK') OR Own_Type IN('FED','STAT') OR GIS_Acres>={SMALL})",
    # A city or state can look after private ranches, for example to protect water. The source then gives no owner, or a private kind of land.
    "NOT(Own_Type='UNK' AND Mang_Type IN('LOC','DIST','JNT','UNK'))","NOT(Own_Type IN('UNK','JNT') AND Des_Tp IN('PAGR','PCON','PFOR','PHCA','POTH','PPRK','PRAN','PREC'))",
    # Easements, and land Alaska has given or sold away
    "(Unit_Nm IS NULL OR (Unit_Nm NOT LIKE '%asement%' AND Unit_Nm NOT LIKE 'State Land Disposals%'))"])
CAMP=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'camping.json'),encoding='utf8'))
PARK={c:p for p,l in CAMP['nps'].items() for c in l.split()}; FOREST=sorted(CAMP['fs'].items(),key=lambda x:-len(x[0]))
def owner(p):
    """Agency code the app knows: a federal agency, ST for a state or territory, LG for a city, county or regional body. None if it isn't clear who runs it."""
    m=p.get('Mang_Type')
    if m in(None,'','UNK','JNT','DESG'): m=p.get('Own_Type')
    if m=='FED' or p.get('Mang_Name')=='DOD': return next((v for v in(p.get('Mang_Name'),p.get('Own_Name')) if v in FED),'OTHF')
    return 'ST' if m in('STAT','TERR') else 'LG' if m in('LOC','DIST','JNT') else None
def link(d,p):
    """The manager's own page about camping there, or None."""
    n=p.get('Unit_Nm') or ''
    if d=='BLM': return 'https://www.blm.gov/programs/recreation/camping'
    if d=='FWS': return 'https://www.fws.gov/activity/camping'
    if d=='USACE': return 'https://corpslakes.erdc.dren.mil/visitors/visitors.cfm'
    if d=='USBR': return 'https://www.usbr.gov/recreation/index.html'
    if d=='NPS':
        c=str(p.get('Loc_Nm') or '').lower(); return f'https://www.nps.gov/{c}/planyourvisit/{PARK[c]}.htm' if c in PARK else 'https://www.nps.gov/subjects/camping/index.htm'
    if d=='USFS':
        u=next((u for k,u in FOREST if re.match(re.escape(k)+r'\b',n)),'visit/know-before-you-go/camping'); return u if u.startswith('http') else 'https://www.fs.usda.gov/'+u
    if d=='ST' and (p.get('Mang_Name')=='SPR' or p.get('Des_Tp')=='SP'): return CAMP['state'].get(p.get('State_Nm'))
def clean(v): v=re.sub(r'\s+',' ',str(v or '')).strip(); return '' if v.lower() in('unknown','none','null','n/a','other') else v
def named(p,d):
    """Leaves out names that only repeat the manager with a serial number, such as "Sovereign Lands 12"."""
    n,m=re.sub(r' \d{5,}$','',clean(p.get('Unit_Nm'))),clean(p.get('Loc_Mang')) if d in('ST','LG') else ''
    if re.fullmatch(r'(bureau of land management|national public lands|forest service)',n,re.I) or (m and len(m)>4 and re.fullmatch(re.escape(m)+r'[ #-]*\d*',n,re.I)): return ''
    return n[:120]
def colour(d,x): return '#868e96' if x=='XA' or d=='DOD' else {'BLM':'#f2b51d','USFS':'#74b816','NPS':'#2f9e44','FWS':'#1098ad','ST':'#5c7cfa','LG':'#b197fc'}.get(d,'#868e96')
def flat(g): return shapely.MultiPolygon([q for p in shapely.get_parts(g) for q in shapely.get_parts(p) if q.geom_type=='Polygon' and q.area>0])
def one(p):
    """One area, mended. Each way fails on a few."""
    for f in(lambda: shapely.make_valid(p),lambda: shapely.make_valid(p,method='structure',keep_collapsed=False)):
        try: return flat(f())
        except shapely.errors.GEOSException: pass
    return flat(shapely.buffer(p,0))
def mend(g):
    """A shape without crossed lines. ArcGIS servers send some holes as areas of their own, drawn the other way round, and the usual way of mending would fill them with land. Those shapes are put together area by area, and so are the few that the usual way fails on."""
    ps=[p for p in shapely.get_parts(g) if p.geom_type=='Polygon' and not p.is_empty]
    if not ps: return shapely.MultiPolygon()
    way=max(ps,key=lambda p:p.area).exterior.is_ccw; same=[p.exterior.is_ccw==way for p in ps]
    if all(same):
        try: return flat(shapely.make_valid(g,method='structure',keep_collapsed=False))
        except shapely.errors.GEOSException: pass
    V=[one(p) for p in ps]; own=[i for i,k in enumerate(same) if k]; outer=own[:]; T=shapely.STRtree([V[i] for i in outer]); H={}; fine=1e-7
    for i,k in enumerate(same):
        if k or not V[i].area: continue
        # A hole belongs to the smallest larger area around it. With none around it, it is land drawn the wrong way round
        c=[outer[n] for n in T.query(V[i]) if V[outer[n]].area>V[i].area and shapely.intersection(V[outer[n]],V[i],grid_size=fine).area>.5*V[i].area]
        if c: H.setdefault(min(c,key=lambda n:V[n].area),[]).append(V[i])
        else: own.append(i)
    return flat(shapely.union_all([shapely.difference(V[i],shapely.union_all(H[i],grid_size=fine),grid_size=fine) if i in H else V[i] for i in own],grid_size=fine))
def clip(g,*box):
    """The parts of a shape inside a box. The quick way fails on a few shapes, and the slow way then does those."""
    try: return shapely.get_parts(shapely.clip_by_rect(g,*box))
    except shapely.errors.GEOSException: return [r for p in shapely.get_parts(shapely.make_valid(g)) for q in shapely.get_parts(p) if q.geom_type=='Polygon' for r in shapely.get_parts(shapely.intersection(q,shapely.box(*box)))]
def pieces(g,cell,out):
    """Cuts a shape into map squares, halving big ones first so that a whole forest isn't searched again for every square."""
    x0,y0,x1,y1=(v*cell for v in g.bounds); a,b=math.floor(x0),math.floor(y0); c,d=max(a+1,math.ceil(x1)),max(b+1,math.ceil(y1))
    if c-a==1 and d-b==1: out.setdefault((a,b),[]).append(g); return
    if c-a>=d-b: m=(a+c)//2; halves=((a,b,m,d),(m,b,c,d))
    else: m=(b+d)//2; halves=((a,b,c,m),(a,m,c,d))
    for q in halves:
        for s in clip(g,*(v/cell for v in q)):
            if s.geom_type=='Polygon' and s.area>0: pieces(s,cell,out)
TINY=1e-7   # about 1,000 square metres
def rings(s): return [[[round(x,5),round(y,5)] for x,y in r.coords] for r in [s.exterior,*(h for h in s.interiors if shapely.Polygon(h).area>TINY)]]
def rows(where,fields,box=None,page=500,**extra):
    """Every matching area. One area can be a whole coast of islands, so a page that takes too long is asked for again in smaller parts."""
    at=0; step=top=page
    while True:
        q=dict(where=f'OBJECTID>{at} AND {where}',outFields=fields,orderByFields='OBJECTID',outSR=4326,geometryPrecision=5,resultRecordCount=step,f='geojson',**extra)
        if box: q.update(geometry=','.join(map(str,box)),geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects')
        try: f=gov.get(PAD+'0/query?'+urllib.parse.urlencode(q),*((1,45) if step>5 else ())).get('features') or []
        except (OSError,ValueError,http.client.HTTPException):
            if step<=5: raise
            step=top=max(5,step//5); print(f'   too slow, asking for {step} at a time',flush=True); continue
        if not f: return
        yield from f; at=max(x['properties']['OBJECTID'] for x in f); step=min(top,step*2)
key=lambda p:(p.get('State_Nm'),p.get('Mang_Name'),p.get('Unit_Nm'))
def tally(R):
    """Acres of each named area, and the ids to leave out. PAD-US still holds an agency's older copy of many areas beside its newer one, such as every wildlife refuge.
    City and county land isn't added up, because many towns have a City Park."""
    V={}; T={}; ver=lambda p:re.match(r'(.*?)_?PADUS(\d+)_(\d+)',p.get('Agg_Src') or '')
    for p in R:
        v=ver(p) if p.get('Mang_Type')=='FED' else None
        if v: k,n=(key(p),v[1]),(int(v[2]),int(v[3])); V[p['OBJECTID']]=k,n; t=T.setdefault(k,{}); t[n]=t.get(n,0)+p['GIS_Acres']
    old={i for i,(k,n) in V.items() if any(m>n and a>=.6*T[k][n] for m,a in T[k].items())}   # a newer scrap doesn't replace a whole base
    A={}
    for p in R:
        if p['OBJECTID'] not in old: A[key(p)]=A.get(key(p),0)+p['GIS_Acres']
    return A,old
def fetch(out,rid,box,say):
    """One JSON line per area. Acres are for the whole area inside its state, added up over all its records."""
    seen=set(); F='OBJECTID,Own_Type,Own_Name,Mang_Type,Mang_Name,Loc_Mang,Des_Tp,Unit_Nm,Loc_Nm,State_Nm,GIS_Acres,Pub_Access,Src_Date'
    with open(out+'.geo','w',encoding='utf8') as fo:
        for f in rows(WHERE,F,box,**(dict(page=15,maxAllowableOffset=.0002) if rid=='alaska' else dict(maxAllowableOffset=.00005))):
            p=f['properties']; d=owner(p)
            if not d or not f.get('geometry'): continue
            seen.add(p['State_Nm']); fo.write(json.dumps([d,p,f['geometry']],ensure_ascii=False)+'\n')
    R=[]
    for st in sorted(s for s in seen if s in CODES): R+=[f['properties'] for f in rows(f"State_Nm='{st}' AND "+WHERE,'OBJECTID,State_Nm,Mang_Type,Mang_Name,Unit_Nm,GIS_Acres,Agg_Src',returnGeometry='false')]
    A,old=tally(R)
    n=0
    with open(out+'.part','w',encoding='utf8') as fo:
        for l in open(out+'.geo',encoding='utf8'):
            d,p,g=json.loads(l)
            if p['OBJECTID'] in old: continue
            if d in('DOD','DOE') and p.get('Pub_Access')!='OA': p['Pub_Access']='XA'   # bases, test sites and labs, which the source often leaves as not known
            m=clean(p.get('Loc_Mang')); m='' if d not in('ST','LG') or m==p.get('Mang_Name') else m; nm=named(p,d); u=link(d,p); y=str(p.get('Src_Date') or '')[:4]
            e={'i':f"pad{p['OBJECTID']}",'n':nm,'d':d,'s':'us','c':colour(d,p.get('Pub_Access')),'a':round(A.get(key(p),p['GIS_Acres']) if nm and d!='LG' else p['GIS_Acres']),'k':p.get('Mang_Name') or '','x':p.get('Pub_Access') or 'UK','r':p.get('State_Nm') or '',**({'m':m[:120]} if m and m!=nm else {}),**({'u':u} if u else {}),**({'y':y} if re.fullmatch(r'(19|20)\d\d',y) else {})}
            fo.write(json.dumps([e,g],ensure_ascii=False)+'\n'); n+=1
    os.remove(out+'.geo')
    if not n: raise IOError('nothing came back')
    os.replace(out+'.part',out); say(WHO,f'{n:,} areas')
def cut(path,rid,mine,box,cell):
    """Square -> the land in it. Squares with land but no trails count only when they are clearly this state's, because the app takes a square it has as complete."""
    C={}; own=STATE[rid]; mix=set(); part={}
    for l in open(path,encoding='utf8'):
        e,g=json.loads(l); g=mend(shape(g)); P={}
        for s in shapely.get_parts(g):
            for q in shapely.get_parts(s) if s.geom_type.startswith('Multi') or s.geom_type=='GeometryCollection' else [s]:
                if q.geom_type=='Polygon': pieces(q,cell,P)
        for (x,y),ss in P.items():
            c=(x+100000)*1000000+(y+1000)
            if c not in mine:
                if e['r']!=own: mix.add(c); continue
                if not(box[0]<=x/cell<box[2] and box[1]<=y/cell<box[3]): continue
                part[c]=part.get(c,0)+sum(s.area for s in ss)*cell*cell
            p=[r for r in(rings(s) for s in ss if s.area>TINY) if len(r[0])>3]
            if p: C.setdefault(c,[]).append({**e,'p':p})
    return {c:v for c,v in C.items() if c in mine or c not in mix and part[c]>=.01}
