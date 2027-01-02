"""Ontario and British Columbia government trails and forest roads, one JSON line per trail piece."""
import hashlib, html, http.client, json, os, re, time, urllib.request, urllib.parse
LIO=os.environ.get('BL_LIO','https://ws.lioservices.lrc.gov.on.ca')+'/arcgis2/rest/services/LIO_OPEN_DATA/'; BC=os.environ.get('BL_BC','https://openmaps.gov.bc.ca')+'/geo/pub/'
def get(u,tries=8,wait=180):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Bushline trail pack builder (+https://github.com/Racial1/Bushline)'}),timeout=wait) as r: j=json.load(r)
            if 'error' in j: raise IOError(j['error'].get('message','server error'))
            return j
        except (OSError,ValueError,http.client.HTTPException) as e:   # HTTPException covers downloads cut off part-way
            if n==tries-1: raise
            print('   connection cut off, trying again',flush=True); time.sleep(4*(n+1))
MV=os.environ.get('BL_US','https://apps.fs.usda.gov')+'/arcx/rest/services/EDW/EDW_MVUM_01/MapServer/'
BLM=os.environ.get('BL_BLM','https://gis.blm.gov')+'/arcgis/rest/services/transportation/BLM_Natl_GTLF_Public_Display/MapServer/'
REC=os.environ.get('BL_US','https://apps.fs.usda.gov')+'/arcx/rest/services/EDW/EDW_RecreationOpportunities_01/MapServer/'
def arcgis(layer,fields,box=None,base=None):
    at=0; step=2000 if not box else 1000
    while True:
        q=dict(where=f'OBJECTID>{at}',outFields=fields,orderByFields='OBJECTID',outSR=4326,geometryPrecision=5,resultRecordCount=step,f='geojson')
        if box: q.update(geometry=','.join(map(str,box)),geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects')
        f=get((base or (MV if box else LIO))+layer+'/query?'+urllib.parse.urlencode(q)).get('features') or []
        if not f: return
        yield from f; at=max(int(x['properties'].get('OBJECTID') or x['properties']['objectid']) for x in f)
def wfs(name,cql):
    at=0
    while True:
        q=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames=name,outputFormat='application/json',srsName='EPSG:4326',count=1000,startIndex=at,sortBy='OBJECTID',**({'CQL_FILTER':cql} if cql else {}))
        f=get(BC+name+'/ows?'+urllib.parse.urlencode(q)).get('features') or []
        if not f: return
        yield from f; at+=len(f)
yes=lambda v:str(v or '').strip().lower() in('y','yes','true','1'); no=lambda v:str(v or '').strip().lower() in('n','no','false','0')
def on_trail(p): return p.get('TRAIL_NAME'),{'Allowed uses':p.get('PERMITTED_USES'),'Association':p.get('TRAIL_ASSOCIATION'),'Website':p.get('TRAIL_ASSOCIATION_WEBSITE'),'Description':p.get('DESCRIPTION')},0
def on_road(p):
    if yes(p.get('ROADBED_DESTROYED_IND')) or yes(p.get('ROADBED_PLANTED_IND')): return None
    shut=no(p.get('PASSABLE_IND')) or yes(p.get('WATER_CROSSING_REMOVED_IND')) or yes(p.get('PRIVATE_ROAD_IND')) or yes(p.get('BERM_IND')) or str(p.get('STATUS')).strip().lower()=='closed'
    return p.get('ROAD_NAME') or p.get('ALTERNATE_NAME'),{'Status':p.get('STATUS'),'Closed':p.get('CLOSED_STATE'),'Passable':p.get('PASSABLE_IND'),'Gate':p.get('GATE_IND'),'Water crossing removed':p.get('WATER_CROSSING_REMOVED_IND'),'Private':p.get('PRIVATE_ROAD_IND'),'Surface':p.get('SURFACE_TYPE'),'Maintenance':p.get('MAINTENANCE_LEVEL'),'Restrictions':p.get('USE_RESTRICTION_DETAIL'),'Comments':p.get('GENERAL_COMMENTS')},int(shut)
def bc_rec(p): return p.get('PROJECT_NAME'),{'Type':p.get('PROJECT_TYPE'),'Near':p.get('SITE_LOCATION'),'District':p.get('DISTRICT_NAME')},0
def bc_road(p): return p.get('ROAD_SECTION_NAME'),{'Type':p.get('FILE_TYPE_DESCRIPTION'),'Near':p.get('LOCATION'),'Permit holder':p.get('CLIENT_NAME'),'District':p.get('GEOGRAPHIC_DISTRICT_NAME')},0
VEH=[('4x4 (high clearance)','highclearancevehicle'),('Cars','passengervehicle'),('4x4 over 50 in','fourwd_gt50inches'),('ATV','atv'),('Dirt bike','motorcycle'),('Side-by-side','other_ohv_gt50inches')]
def us_mvum(p):
    t={n:('Open' if str(p[k]).strip().lower()=='open' else str(p[k]).strip())+', '+(str(p.get(d) or '').strip() or 'no dates') for n,k in VEH if str(p.get(k) or '').strip() for d in [k.replace('inches','')+'_datesopen']}
    m=[a for a,ks in(('truck',('highclearancevehicle','passengervehicle','fourwd_gt50inches')),('atv',('atv',)),('moto',('motorcycle',))) if any(str(p.get(k)).strip().lower()=='open' for k in ks)]
    return p.get('name') or p.get('id'),{'Rule':p.get('mvum_symbol_name'),**t,'Route number':p.get('id'),'Forest':p.get('forestname'),'District':p.get('districtname'),'Surface':p.get('surfacetype')},0,m
MF='objectid,id,name,mvum_symbol_name,forestname,districtname,'+','.join(k+','+k.replace('inches','')+'_datesopen' for _,k in VEH)
BF='OBJECTID,ROUTE_PRMRY_NM,PLAN_OHV_ROUTE_DSGNTN,OHV_ROUTE_DSGNTN_LIM,OHV_DSGNTN_LIM_EXPLAIN,PLAN_MODE_TRNSPRT,PLAN_ALLOW_MODE_TRNSPRT,PLAN_ACCESS_RSTRCT,PLAN_SEASON_RSTRCT_CODE,OBSRVE_SRFCE_TYPE,OBSRVE_ROUTE_USE_CLASS'
def blm(kind):
    def f(p):
        c=str(p.get('OBSRVE_ROUTE_USE_CLASS') or '').upper(); shut=str(p.get('PLAN_OHV_ROUTE_DSGNTN')).lower()=='closed'
        m=['hike'] if kind=='foot' else ['truck','atv','moto'] if kind=='road' else ['truck','atv','moto'] if re.search(r'4WD|4X4|HIGH CLEAR|2WD',c) else ['moto'] if re.search(r'MOTORCYCLE|SINGLE',c) else ['atv','moto']
        keep=lambda v: v if str(v).upper() not in('NONE','UNK','UNKNOWN','NO','NULL') else None
        return p.get('ROUTE_PRMRY_NM') if str(p.get('ROUTE_PRMRY_NM')).upper() not in('UNK','UNKNOWN','UNNAMED','NONE') else '',{'Off-road use':p.get('PLAN_OHV_ROUTE_DSGNTN'),'Limit':keep(p.get('OHV_ROUTE_DSGNTN_LIM')),'Details':keep(p.get('OHV_DSGNTN_LIM_EXPLAIN')),'Managed for':p.get('PLAN_MODE_TRNSPRT'),'Allowed':keep(p.get('PLAN_ALLOW_MODE_TRNSPRT')),'Access':keep(p.get('PLAN_ACCESS_RSTRCT')),'Seasonal closure':'Yes' if str(p.get('PLAN_SEASON_RSTRCT_CODE')).upper()=='YES' else None,'Surface':keep(p.get('OBSRVE_SRFCE_TYPE')),'Type':keep(p.get('OBSRVE_ROUTE_USE_CLASS'))},int(shut),m
    return f
def text(v,n=500): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]*>',' ',str(v or '')))).strip()[:n]
ACT=[('camp_wild',r'dispersed|primitive camp'),('camp',r'camp|cabin|\brv\b'),('ohv',r'ohv|atv|motorcycle|4wd|off.?highway|snowmobil'),('climb',r'climb'),('fish',r'fish|angling'),('swim',r'swim|beach'),('launch',r'boat|motorized water'),('paddle',r'canoe|kayak|raft|non-motorized water|paddl'),('trailhead',r'hik|backpack|horse|bik|trailhead'),('picnic',r'picnic|day use'),('cave',r'cav'),('view',r'view|scenic|interpret|nature'),('info',r'')]
def kind_of(s): return next(k for k,x in ACT if re.search(x,s.lower()))
def fs_sites(box):
    """One row per site and activity on the server, joined here into one place with all its activities."""
    S={}
    for f in arcgis('0','objectid,recareaid,recareaname,recareaurl,markeractivity,markeractivitygroup,open_season_start,open_season_end,forestname,recareadescription,feedescription,reservation_info,restrictions,openstatus',box,REC):
        p=f['properties']; g=f.get('geometry')
        if not g or not p.get('recareaname'): continue
        e=S.setdefault(p.get('recareaid') or p['objectid'],(p,g['coordinates'],[])); a=text(p.get('markeractivity'),60)
        if a and a not in e[2]: e[2].append(a)
    for i,(p,c,a) in S.items():
        o,n=p.get('open_season_start'),p.get('open_season_end')
        yield {'i':f'fs{i}','k':min((kind_of(x) for x in a),key=[k for k,_ in ACT].index) if a else 'info','n':text(p['recareaname'],120),'pt':[c[0],c[1]],'t':{'Activities':', '.join(a),'Season':f'{o} to {n}' if o and n else None,'Status':p.get('openstatus') if str(p.get('openstatus')).lower()!='none' else None,'About':text(p.get('recareadescription'),400),'Fees':text(p.get('feedescription'),250),'Reservations':text(p.get('reservation_info'),250),'Restrictions':text(p.get('restrictions'),300),'Forest':p.get('forestname'),'website':p.get('recareaurl')}}
INF=os.environ.get('BL_US','https://apps.fs.usda.gov')+'/arcx/rest/services/EDW/EDW_RecInfraRecreationSites_02/MapServer/'
TOW=re.compile(r'(trailer|truck[- ]and[- ]trailer|rv) (parking|unloading)|(parking|room|space|spaces|spots|sites|suitable|unloading|turn.?around) (area )?(for|of) (\w+,? (and |or )?){0,5}trailers?\b|pull[- ]?(through|thru) (parking|spaces|spots)|staging area|large (parking|staging) (lot|area)[^.]{0,60}trailers?',re.I)
NOTOW=re.compile(r"\b(no|not|isn't|aren't|limited|little|without|difficult|cannot|can't|lacks?|insufficient)\b[^.]{0,60}\b(trailers?|staging)\b|trailers?\b[^.]{0,40}\b(not|prohibited|discouraged|difficult|cannot)\b",re.I)
def fs_tow(box):
    """Places to leave a truck and trailer: off-road staging areas and snow parks, and trailheads whose own description says there is room for trailers."""
    for f in arcgis('0','objectid,site_cn,site_name,public_site_name,site_type,recarea_description,directions,restrictions,seasonal_operational_status,fee_charged,open_season,water_availability,restroom_availability,usda_portal_url',box,INF):
        p=f['properties']; g=f.get('geometry'); k=p.get('site_type'); about=text(p.get('recarea_description'),3000)
        if not g or k not in('OHV STAGING AREA','SNOWPARK','TRAILHEAD') or k=='TRAILHEAD' and (not TOW.search(about) or NOTOW.search(about)): continue
        n=text(p.get('public_site_name') or p.get('site_name'),120)
        if re.fullmatch(r'[\d\W]*',n): n=''   # some are only a number
        said=lambda v: v if v and str(v).strip().lower() not in('none','n/a','no data') else None
        yield {'i':f'fst{p["objectid"]}','k':'trailer','n':re.sub(r'\b(Ohv|Atv|Orv|Th)\b',lambda m:'Trailhead' if m[0]=='Th' else m[0].upper(),n.title()) if n.isupper() else n,'pt':g['coordinates'][:2],'t':{'Type':{'SNOWPARK':'Snow park','OHV STAGING AREA':'Off-road staging area'}.get(k,'Trailhead with room for trailers'),'Status':(p.get('seasonal_operational_status') or '').capitalize(),'Fee':{'Y':'Yes','N':'No'}.get(p.get('fee_charged')),'Season':said(text(p.get('open_season'),120)),'About':None if re.search(r'\((trailhead|snowpark|ohv staging area)\)$',about,re.I) else about[:400],'Getting there':said(text(p.get('directions'),400)),'Restrictions':said(text(p.get('restrictions'),300)),'Water':said(text(p.get('water_availability'),80)),'Toilets':said(text(p.get('restroom_availability'),80)),'website':said(p.get('usda_portal_url'))}}
BRC=os.environ.get('BL_BLM','https://gis.blm.gov')+'/arcgis/rest/services/recreation/BLM_Natl_Recs_pts/MapServer/'
def blm_stops(box):
    """Staging areas, toilets, drinking water and dump stations on BLM land. once: left out where OpenStreetMap has the same thing."""
    K={'Staging Area':'trailer','Toilet':'wc','Potable Water':'water','RV Dump Station':'dump'}
    for f in arcgis('23','OBJECTID,FET_SUBTYPE,FET_NAME,DESCRIPTION,WEB_LINK,UNIT_NAME,WEB_DISPLAY',box,BRC):
        p=f['properties']; g=f.get('geometry'); s=p.get('FET_SUBTYPE'); k=K.get(s)
        if not k or not g or str(p.get('WEB_DISPLAY')).upper()!='YES': continue
        w=str(p.get('WEB_LINK') or '').strip()
        yield {'i':f'blr{p["OBJECTID"]}','k':k,'n':text(p.get('FET_NAME'),120),'pt':g['coordinates'][:2],'once':int(k in('wc','water')),'t':{'Type':s if k=='trailer' else None,'About':text(p.get('DESCRIPTION'),400),'Field office':text(p.get('UNIT_NAME'),80),'website':w if w.startswith('https://www.blm.gov/') else None}}
def bc_sites():
    for f in wfs('WHSE_FOREST_TENURE.FTEN_REC_SITE_POINTS_SVW',''):
        p=f['properties']; g=f.get('geometry')
        if not g: continue
        a=[p[k] for k in('ACTIVITY_DESC1','ACTIVITY_DESC2','ACTIVITY_DESC3') if p.get(k)]; n=p.get('NUM_CAMP_SITES') or 0
        yield {'i':f'bcs{p["OBJECTID"]}','k':'camp' if n else kind_of(' '.join(a)) if a else 'picnic','n':text(p.get('PROJECT_NAME'),120),'pt':g['coordinates'][:2],'t':{'Campsites':str(n) if n else None,'Activities':', '.join(a),'Facilities':', '.join(p[k] for k in(f'STRUCTURE_DESC{i}' for i in range(1,11)) if p.get(k)),'Closure':text(p.get('CLOSURE_DESCRIPTION'),300),'About':text(p.get('PROJECT_DESCRIPTION'),400),'Getting there':text(p.get('DRIVING_DIRECTIONS'),400),'Road':p.get('SUB_ACCESS_DESC1'),'Upkeep':p.get('MAINTAIN_STD_DESC')}}
ACTIVE="LIFE_CYCLE_STATUS_CODE='ACTIVE'"
SRC=[('ontario_trails','Ontario Trail Network',lambda:arcgis('LIO_Open04/MapServer/19','OBJECTID,TRAIL_NAME,TRAIL_ASSOCIATION,TRAIL_ASSOCIATION_WEBSITE,PERMITTED_USES,DESCRIPTION'),on_trail),
 ('ontario_roads','Ontario forest road (MNRF)',lambda:arcgis('LIO_Open09/MapServer/18','OBJECTID,ROAD_NAME,ALTERNATE_NAME,STATUS,CLOSED_STATE,PASSABLE_IND,GATE_IND,BERM_IND,WATER_CROSSING_REMOVED_IND,PRIVATE_ROAD_IND,ROADBED_DESTROYED_IND,ROADBED_PLANTED_IND,SURFACE_TYPE,MAINTENANCE_LEVEL,USE_RESTRICTION_DETAIL,GENERAL_COMMENTS'),on_road),
 ('bc_trails','BC recreation trail',lambda:wfs('WHSE_FOREST_TENURE.FTEN_RECREATION_LINES_SVW',ACTIVE),bc_rec),
 ('bc_roads','BC forest road (active permit)',lambda:wfs('WHSE_FOREST_TENURE.FTEN_ROAD_SECTION_LINES_SVW',ACTIVE),bc_road)]
OFF=['truck','atv','moto']
def on_uses(p): s=str(p.get('PERMITTED_USES') or '').lower(); return [m for m,x in(('truck',r'4x4|4wd|four.wheel'),('atv',r'atv|all.terrain|off.road'),('moto',r'motorcycl|dirt bike|off.road'),('hike',r'hik|walk')) if re.search(x,s)]
def run(folder,rid,country,box,say):
    """Returns the files to include for this region, and the names of any sources that failed."""
    os.makedirs(folder,exist_ok=True); bad=[]; files=[]; FS='US Forest Service motor vehicle map'; BL='Bureau of Land Management route'
    todo=[(*x,None) for x in SRC if x[0].startswith({'ontario':'ontario_','british-columbia':'bc_'}.get(rid,'none'))]
    if rid=='british-columbia': todo.append(('bc_sites','BC recreation site',bc_sites,None,'pt'))
    if country=='United States':
        todo=[(f'us_roads_{rid}',FS,lambda:arcgis('1',MF+',surfacetype',box),us_mvum,'mvr'),(f'us_trails_{rid}',FS,lambda:arcgis('2',MF,box),us_mvum,'mvt'),(f'us_sites_{rid}','US Forest Service recreation site',lambda:fs_sites(box),None,'pt'),(f'us_tow_{rid}','US Forest Service recreation site',lambda:fs_tow(box),None,'pt'),(f'blm_stops_{rid}','Bureau of Land Management recreation site',lambda:blm_stops(box),None,'pt')]
        todo+=[(f'blm{n}_{rid}',BL,(lambda n:lambda:arcgis(str(n),BF,box,BLM))(n),blm(k),f'blm{n}_') for n,k in((0,'road'),(1,'road'),(2,'trail'),(3,'trail'),(4,'foot'),(5,'foot'))]
    for key,who,src,conv,tag in todo:
        out=f'{folder}/{key}.jsonl'
        if os.path.exists(out): files.append(key+'.jsonl'); continue
        say(who,'downloading'); n=0
        try:
            with open(out+'.part','w',encoding='utf8') as fo:
                for f in src():
                    if tag=='pt': f['t']={k:str(v) for k,v in f['t'].items() if v}; fo.write(json.dumps({**f,'who':who},ensure_ascii=False)+'\n'); n+=1; continue
                    g=f.get('geometry'); P=f['properties']; c=conv(P) if g else None
                    if not c: continue
                    t={k:str(v).strip()[:600] for k,v in c[1].items() if v not in(None,'') and str(v).strip()}; m=c[3] if len(c)>3 else on_uses(P) if key=='ontario_trails' else OFF if key.endswith('_roads') else ['hike'] if key=='bc_trails' else None
                    for l in [g['coordinates']] if g['type']=='LineString' else g['coordinates'] if g['type']=='MultiLineString' else []:
                        if len(l)>1: fo.write(json.dumps({**({'i':f"{tag}{P.get('objectid') or P.get('OBJECTID')}_{l[0][0]:.4f}"} if tag else {}),'who':who,'n':str(c[0] or '').strip(),'t':t,'x':c[2],**({'m':m} if m else {}),'g':[[round(p[0],5),round(p[1],5)] for p in l]},ensure_ascii=False)+'\n'); n+=1
                    if n%20000<1 and n: print(f'   {n:,}',end='\r',flush=True)
            if not n and not tag: raise IOError('nothing came back')   # US sources can be empty: many states have no such land
            os.replace(out+'.part',out); files.append(key+'.jsonl'); say(who,f'{n:,} pieces')
        except Exception as e: bad.append(who); say('SKIPPED',who,'-',e)
    return files,sorted(set(bad))
