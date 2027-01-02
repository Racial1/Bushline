"""Crown land, parks and protected land for the Canadian region files. Ontario's comes from its Crown Land Use Policy Atlas, the same one the app reads live.
New Brunswick, Nova Scotia and Quebec publish their own outlines. Everywhere else it comes from the national forest management map, whose squares are 250 m wide, so edges there are rough.
Needs: pip install shapely numpy rasterio pyogrio"""
import glob, http.client, json, math, os, re, urllib.parse, zipfile
import numpy as np, shapely
from shapely.geometry import shape
import gov, land
CODE={'alberta':'AB','british-columbia':'BC','manitoba':'MB','new-brunswick':'NB','newfoundland-and-labrador':'NL','northwest-territories':'NT','nova-scotia':'NS','nunavut':'NU','ontario':'ON','prince-edward-island':'PE','quebec':'QC','saskatchewan':'SK','yukon':'YT'}
PRUID={'ON':35,'NL':10,'PE':11,'NS':12,'NB':13,'QC':24,'MB':46,'SK':47,'AB':48,'BC':59,'YT':60,'NT':61,'NU':62}   # Statistics Canada
LOC={'AB':1,'BC':2,'MB':3,'NB':4,'NL':5,'NT':6,'NS':7,'NU':8,'PE':10,'QC':11,'SK':12,'YT':13}   # the protected areas database
WHO='Canadian public land'   # in the region's list of sources. The app looks for this name
NFM='Map of Forest Management in Canada 2020'; CPCAD='Canadian Protected and Conserved Areas Database'
SAYS={'NB':'New Brunswick Crown land','NS':'Nova Scotia Crown land','QC':'Quebec forest land divisions (STF)'}
PR='https://geo.statcan.gc.ca/geo_wa/rest/services/2021/Digital_boundary_files/MapServer/0'
CP='https://maps-cartes.ec.gc.ca/arcgis/rest/services/CWS_SCF/CPCAD/MapServer/0'
CLSS='https://proxyinternet.nrcan-rncan.gc.ca/arcgis/rest/services/CLSS-SATC/CLSS_Administrative_Boundaries/MapServer/0'
NB='https://gis-erd-der.gnb.ca/server/rest/services/OpenData/Crown_Lands/MapServer/0'
NS='https://data.novascotia.ca/api/geospatial/3nka-59nz?method=export&format=GeoJSON'
STF='https://diffusion.mffp.gouv.qc.ca/Diffusion/DonneeGratuite/Foret/LIM_TERRITOIRE_FOREST_PUBLIC/STF/STF_GDB.zip'
TRQ='https://servicescarto.mrnf.gouv.qc.ca/pes/rest/services/Territoire/TRQ_WMS/MapServer/'
MAP='https://ca.nfis.org/fss/fss?command=retrieveById&fss_id=Anh-adILivU0opBCuud2oA&fileNamespace=ccfm_forest_management&format=xml&promptToSave=true'
BC='https://openmaps.gov.bc.ca/geo/pub/WHSE_CADASTRE.PMBC_PARCEL_FABRIC_POLY_SVW/ows?'
# Quebec's codes for state land anyone may use. Sugar bushes, blueberry fields, mines, research forests and land lent to other bodies are left out.
QC=('01','02','12','13','14','55','70','79')
TERR={11:'Wildlife reserve (réserve faunique)',16:'Controlled zone (zec)',8:'Outfitter with exclusive rights',6:'Regional park'}   # state land where someone charges for access or sets the camping rules
YES={11,12,13}; SOME={33}   # the national map: Crown land with a long or short forest licence, with none, and with restricted use
# Kinds in the protected areas database that only protect an animal or a stand of trees on land that is otherwise ordinary.
HABITAT=re.compile(r'habitat|water ?fowl|deer yard|salt lick|old.growth|rare forest|land use plan|valued|climate sensitive',re.I)
NESTS=re.compile(r'bird|heronry|threatened',re.I)   # people are often kept out of these
PRIVATE=re.compile(r'priva|ngo|non-governmental|fee.simple|land trust|stewardship|easement|engco',re.I)
COLOUR={'crown':'#f2b51d','some':'#e8772e','park':'#2f9e44','kept':'#1098ad','terr':'#5c7cfa'}
def esri(u,where,fields,tol=.0001,page=500):
    """Every matching feature, asked for in smaller parts when a page is too much for the server."""
    at=0; step=page
    while True:
        q=dict(where=f'OBJECTID>{at}'+(where and ' AND '+where),outFields='OBJECTID,'+fields,orderByFields='OBJECTID',outSR=4326,geometryPrecision=5,resultRecordCount=step,f='geojson',maxAllowableOffset=tol)
        try: f=gov.get(u+'/query?'+urllib.parse.urlencode(q),*((2,90) if step>5 else ())).get('features') or []
        except (OSError,ValueError,http.client.HTTPException):
            if step<=5: raise
            step=max(5,step//5); continue
        if not f: return
        yield from f; at=max(x['properties']['OBJECTID'] for x in f)
def areas(g):
    """The plain polygons of a shape, mended."""
    g=land.mend(g) if not g.is_valid else g
    return [q for p in shapely.get_parts(g) for q in shapely.get_parts(p) if q.geom_type=='Polygon' and q.area>0]
GRID=1e-6   # a tenth of a metre. Working on a grid keeps shapes with touching edges from breaking the sums
def flat(g): return shapely.MultiPolygon(areas(g))   # shapes that only touch leave lines and points behind, which the next sum refuses
def join(v): return flat(shapely.union_all([q for s in v for q in areas(s)],grid_size=GRID))
def less(a,b): return flat(shapely.difference(a,b,grid_size=GRID))
def both(a,b): return flat(shapely.intersection(a,b,grid_size=GRID))
def geo(f):
    """The polygons of a feature, mended together so that holes stay open (see mend in land.py). Servers that simplify shapes can leave rings with too few points."""
    g=f.get('geometry') or {}; o=[]
    for p in {'Polygon':lambda c:[c],'MultiPolygon':lambda c:c}.get(g.get('type'),lambda c:[])(g.get('coordinates') or []):
        r=[x for x in p if len(x)>3]
        if r and len(p[0])>3: o.append(shapely.Polygon(r[0],r[1:]))
    return [q for g in(o if len({p.exterior.is_ccw for p in o})<2 else [land.mend(shapely.MultiPolygon(o))]) for q in areas(g)]
def degrees(g,crs):
    from rasterio.warp import transform
    c=shapely.get_coordinates(g); x,y=transform(crs,'EPSG:4326',c[:,0],c[:,1]); return shapely.set_coordinates(g,np.stack([x,y],1))
def national(folder,box,get):
    """Crown land from the national map, as (kind, polygon), inside the box."""
    import rasterio
    from rasterio.features import shapes
    from rasterio.warp import transform_bounds
    z=folder+'/nfm2020.zip'; get(MAP,z); name=next(n for n in zipfile.ZipFile(z).namelist() if n.endswith('.tif'))
    with rasterio.open(f'zip://{z}!{name}') as r:
        w=r.window(*transform_bounds('EPSG:4326',r.crs,*box,densify_pts=50)).round_offsets().round_lengths().intersection(rasterio.windows.Window(0,0,r.width,r.height))
        a=r.read(1,window=w)
        # In blocks of 75 km, because one shape for the whole mainland with all its lakes takes hours to simplify
        for i in range(0,a.shape[0],300):
            for k in range(0,a.shape[1],300):
                b=a[i:i+300,k:k+300]; t=r.window_transform(rasterio.windows.Window(w.col_off+k,w.row_off+i,300,300))
                for kind,codes in(('crown',YES),('some',SOME)):
                    m=np.isin(b,list(codes)).astype('uint8')
                    if not m.any(): continue
                    # 150 m is enough to turn the stairs of the 250 m squares into straight lines
                    for g in degrees(shapely.simplify(np.array([shape(g) for g,_ in shapes(m,mask=m==1,transform=t)]),150),r.crs):
                        for p in areas(g): yield kind,p
def quebec(folder,get):
    import pyogrio
    z=folder+'/stf.zip'; d=folder+'/stf'; get(STF,z)
    if not os.path.isdir(d):
        with zipfile.ZipFile(z) as f: f.extractall(d+'.part')
        os.replace(d+'.part',d)
    g=glob.glob(d+'/**/*.gdb',recursive=True)[0]; m,_,b,v=pyogrio.raw.read(g,columns=['DOMANIALIT','MODE_GEST']); own,kind=(v[list(m['fields']).index(k)] for k in('DOMANIALIT','MODE_GEST'))   # picked out here: asking for them in the query finds nothing, its index is out of date
    for s in shapely.from_wkb(b[(own=='PU')&np.isin(kind.astype(str),QC)]):
        for p in areas(degrees(shapely.simplify(s,8),m['crs'])): yield 'crown',p
def crown(code,folder,box,get):
    if code=='QC': yield from quebec(folder,get)
    elif code=='NB':   # holders 1 to 10 are the forest licences, which is the province's own land
        for f in esri(NB,'HOLDER BETWEEN 1 AND 10','HOLDER',.00005):
            for p in geo(f): yield 'crown',p
    elif code=='NS':
        f=folder+'/ns_crown.geojson'; get(NS,f)
        for x in json.load(open(f,encoding='utf8'))['features']:
            if float(x['properties'].get('partialown') or 0)==0:   # the rest is only partly the Crown's
                for p in geo(x): yield 'crown',shapely.simplify(p,.00005)
    else: yield from national(folder,box,get)
def parcels():
    """BC land over 2 ha that isn't the Crown's. The national map is too coarse to show it."""
    at=0
    while True:
        q=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames='WHSE_CADASTRE.PMBC_PARCEL_FABRIC_POLY_SVW',outputFormat='application/json',srsName='EPSG:4326',count=10000,startIndex=at,sortBy='OBJECTID',propertyName='SHAPE',CQL_FILTER="OWNER_TYPE IN ('Private','Federal','First Nations','Mixed Ownership') AND FEATURE_AREA_SQM>20000")
        f=gov.get(BC+urllib.parse.urlencode(q)).get('features') or []
        if not f: return
        for x in f:
            for p in geo(x): yield shapely.simplify(p,.00005)
        at+=len(f)
# Land the Crown no longer holds as its own: Haida Gwaii, where BC recognised Haida title in 2024, and a box drawn wide around the title land the Supreme Court gave the Tsilhqot'in in 2014. No open outline was found for either.
TITLE=[(-133.4,51.8,-130.9,54.4),(-124.8,51.3,-123.4,52.0)]
def whole(code,cell):
    """Whether a square without trails may go in. The app takes a square it has as complete, so one that also holds another province's or American land stays out, or the trails there could never be loaded."""
    def squares(where,tol):
        P={}
        for f in esri(PR,where,'PRUID',tol):
            for p in geo(f): land.pieces(p,cell,P)
        if not P: raise IOError('no provincial outlines')
        return P
    own=squares(f"PRUID='{PRUID[code]}'",.0005); others=squares(f"PRUID<>'{PRUID[code]}'",.005)
    def states(x,y): lon,lat=x/cell,y/cell; return lat<49.25 and lon<-66.75 or lat>=54.5 and lon<-129.5
    return own,lambda q: q not in others and (not states(*q) or sum(s.area for s in own.get(q,[]))*cell*cell>=.999)
ATLAS=gov.LIO+'LIO_Open06/MapServer/5'
def tint(d): return next((c for r,c in((r'provincial park',COLOUR['park']),(r'conservation reserve',COLOUR['kept']),(r'general use',COLOUR['crown']),(r'enhanced management|forest reserve',COLOUR['some'])) if re.search(r,d,re.I)),'#868e96')   # as LAND in app.js
def ontario(mine,cell,say):
    """The same rows as fetchCell in app.js makes, with an id so that the two can be told apart."""
    C={}; n=0; _,fits=whole('ON',cell)
    for f in esri(ATLAS,'','OGF_ID,NAME_ENG,DESIGNATION_ENG,POLICY_IDENT',.0001,25):
        p=f['properties']; d=p.get('DESIGNATION_ENG') or 'Crown policy area'; P={}; n+=1
        for g in geo(f): land.pieces(g,cell,P)
        for (x,y),v in P.items():
            if (x+100000)*1000000+(y+1000) not in mine and not fits((x,y)): continue
            r=[r for r in(land.rings(s) for s in v if s.area>land.TINY) if len(r[0])>3]
            if r: C.setdefault((x+100000)*1000000+(y+1000),[]).append({'i':f"on{p.get('OGF_ID') or p['OBJECTID']}",'n':p.get('NAME_ENG') or '','d':d,'id':p.get('POLICY_IDENT') or '','s':'on','c':tint(d),'p':r})
    if not n: raise IOError('no Crown land came back')
    say(WHO,f'{n:,} policy areas'); return C
def sort(p):
    """What to do with a protected area: its group and what to call it, 'hole' when it isn't public, None when it changes nothing for a visitor."""
    t=re.sub(r'\s+',' ',p.get('TYPE_E') or 'Protected area').strip()
    if p.get('OWNER_TYPE') not in(1,2,3,9,10) and not(p.get('OWNER_TYPE')==12 and re.search(r'national park|^provincial park',t,re.I)) or PRIVATE.search(t): return 'hole',''
    if HABITAT.search(t) and not NESTS.search(t): return None
    t={'A - Park':'Provincial park','C - Park':'Provincial park','Park':'Municipal park','To Be Determined':'Protected area','Federal Real Property':'Federal land'}.get(t,t)
    t=re.sub(r'\b(quebec|indigenous|canad\w+|oecm|crown|first nations?|inuit)\b',lambda m:m[0].upper() if m[0]=='oecm' else m[0].title(),t.lower()); t=t[0].upper()+t[1:]
    return ('park' if re.search(r'\bpark\b',t,re.I) else 'kept'),t
def build(rid,folder,mine,box,cell,get,say):
    """Square -> the land in it. Where land of two kinds overlaps, only the stricter kind is kept."""
    code=CODE[rid]
    if code=='ON': return ontario(mine,cell,say)
    E={}; H={}   # things with a name, and land that isn't public: each square -> shapes
    B,fits=whole(code,cell); b=[s.bounds for v in B.values() for s in v]; lim=[f(t[i] for t in b) for i,f in enumerate((min,min,max,max))]; x0,y0,x1,y1=(max(box[0],lim[0]),max(box[1],lim[1]),min(box[2],lim[2]),min(box[3],lim[3])); box=(x0,y0,x1,y1)
    n=0; T={'crown':{},'some':{}}
    for k,p in crown(code,folder,box,get): land.pieces(p,cell,T[k]); n+=1
    if not n: raise IOError('no Crown land came back')
    say(WHO,f'{n:,} pieces of Crown land')
    for what,ps in(('First Nations land',(p for f in esri(CLSS,f"jurisdiction='{code}'",'adminAreaId',.0001,100) for p in geo(f))),('private lots',parcels() if code=='BC' else None)):
        if ps is None: continue
        n=0
        for p in ps: land.pieces(p,cell,H); n+=1
        if not n: raise IOError(f'no {what} came back')   # every province has some, and without it the land would pass for Crown land
    if code=='BC':
        for b in TITLE: land.pieces(shapely.box(*b),cell,H)
    named=[]
    if code=='QC':
        for layer,d in TERR.items():
            j=gov.get(TRQ+f'{layer}/query?'+urllib.parse.urlencode(dict(where='1=1',outFields='ID,NOM_OFFICIEL,NATURE_DU_DROIT_OCTROYÉ,SUPERFICIE_KM2',outSR=4326,geometryPrecision=5,maxAllowableOffset=.0001,f='geojson')))
            fs=j.get('features') or []
            if not fs or j.get('exceededTransferLimit'): raise IOError('recreation territories are not complete')
            for f in fs:
                p=f['properties']
                if layer==16 and 'chasse' not in str(p.get('NATURE_DU_DROIT_OCTROYÉ') or '').lower(): continue   # salmon river zones cover only the river
                named.append((1,{'i':'trq'+str(p['ID']),'n':p.get('NOM_OFFICIEL') or '','d':d,'c':COLOUR['terr'],'a':round((p.get('SUPERFICIE_KM2') or 0)*247.105),'who':'Quebec recreation territories (TRQ)'},geo(f)))
    got=0
    for f in esri(CP,f"LOC={LOC[code]} AND BIOME='T' AND STATUS<>0",'NAME_E,TYPE_E,OWNER_TYPE,O_AREA_HA,ZONE_ID',.0001,200):
        p=f['properties']; got+=1; s=sort(p)
        if not s: continue
        if s[0]=='hole':
            for q in geo(f): land.pieces(q,cell,H)
            continue
        named.append((2 if s[0]=='park' else 3,{'i':f"cp{p.get('ZONE_ID') or p['OBJECTID']}",'n':land.clean(p.get('NAME_E'))[:120],'d':s[1],'c':COLOUR[s[0]],'a':round((p.get('O_AREA_HA') or 0)*2.47105),'who':CPCAD},geo(f)))
    if not got: raise IOError('no protected areas came back')
    for o,e,ps in named:
        P={}
        for p in ps: land.pieces(p,cell,P)
        for c,v in P.items(): E.setdefault(c,[]).append((o,e,v))
    say(WHO,f'{len(named):,} parks, protected and managed areas')
    rough=code not in SAYS; least=4e-6 if rough else 4e-7; out={}   # about 3 ha and a third of a hectare
    base={'n':'','s':'ca','r':code,'who':SAYS.get(code,NFM),**({'y':'2020','q':1} if rough else {})}   # q: the outline is rough
    for (x,y),b in B.items():
        c=(x+100000)*1000000+(y+1000); q=(x,y); row=[]
        if not any(q in T[k] for k in T) and q not in E or c not in mine and not fits(q): continue
        edge=join(b); hole=join(H.get(q,[])); used=[]; size=0
        def put(e,g,small):
            nonlocal size
            r=[r for r in(land.rings(s) for s in areas(g) if s.area>small) if len(r[0])>3]
            if r: row.append({**e,'p':r}); size+=g.area
        for o,e,v in sorted(E.get(q,[]),key=lambda t:-t[0]):   # protected land first, then parks, then managed territories
            g=both(join(v),edge)
            if used: g=less(g,join(used))
            put({**e,'s':'ca','r':code},g,1e-7); used.append(join(v))
        stop=join([hole,*used])
        for k,d in(('some','Crown land with restricted use'),('crown','Crown land')):
            if q not in T[k]: continue
            g=less(both(join(T[k][q]),edge),stop)
            if k=='crown' and q in T['some']: g=less(g,join(T['some'][q]))
            put({**base,'i':f'{code}-{k}','d':d,'c':COLOUR[k]},shapely.simplify(g,.0002 if rough else .00003),least)
        if row and (c in mine or size*cell*cell>=.01): out[c]=row   # away from trails, a scrap isn't worth a square
    return out
