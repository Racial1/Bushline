"""Checks how the packer sorts and stacks Canadian land, with made-up data and no internet."""
import os, sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','packer'))
import shapely, crown, land, regions
bad=0
def ok(n,v,x=''):
    global bad; bad+=not v; print('PASS' if v else 'FAIL',n,'' if v else x)
def sq(a,b,c,d): return [[a,b],[c,b],[c,d],[a,d],[a,b]]
def F(g,**p): return {'type':'Feature','properties':{'OBJECTID':p.get('ZONE_ID',1),**p},'geometry':{'type':'Polygon','coordinates':g if isinstance(g[0][0],list) else [g]}}
ok('every Canadian region has a code',{r for r,v in regions.ALL.items() if v[1]=='Canada'}==set(crown.CODE))
T=lambda t,o=1: crown.sort({'TYPE_E':t,'OWNER_TYPE':o})
ok('parks and other protected land',T('A - Park')==('park','Provincial park') and T('National Park')==('park','National park') and T('Ecological Reserve')==('kept','Ecological reserve') and T('Park',3)==('park','Municipal park') and T('National Park Reserve',12)[0]=='park' and T('To Be Determined')==('kept','Protected area'),[T('A - Park'),T('National Park')])
ok('private nature reserves are not public',T('Private Conservation Land')[0]=='hole' and T('Conservation Easement')[0]=='hole' and T('Nature Reserve',5)[0]=='hole')
ok('an animal habitat changes nothing for a visitor',T('Migratory Bird Sanctuary')[0]=='kept' and T('Waterfowl gathering area') is None and T('Wildlife Habitat Area') is None)
ok('a ring with too few points is dropped',crown.geo({'geometry':{'type':'Polygon','coordinates':[[[0,0],[1,1],[0,0]]]}})==[] and len(crown.geo(F([sq(0,0,1,1),[[.1,.1],[.2,.2],[.1,.1]]])))==1)
ok('a hole sent as an area of its own stays open',abs(sum(p.area for p in crown.geo({'geometry':{'type':'MultiPolygon','coordinates':[[sq(0,0,4,4)],[sq(1,1,2,2)[::-1]]]}}))-15)<1e-9)
ok('shapes that only touch leave nothing behind',crown.both(shapely.box(0,0,1,1),shapely.box(1,0,2,1)).is_empty and crown.less(crown.join([]),shapely.box(0,0,1,1)).is_empty)
try: land.clip(shapely.Polygon([(0,0),(2,2),(2,0),(0,2)]),0,0,1,1); ok('a crossed outline can be cut',True)
except Exception as e: ok('a crossed outline can be cut',False,e)
# A province of two squares by one. Crown land fills it, with a lake-free park, a reserve inside the park, a private lot and a First Nation reserve.
X,Y=-110.,54.; province=[F(sq(X,Y,X+.5,Y+.25))]; protected=[F(sq(X+.05,Y+.05,X+.15,Y+.15),ZONE_ID=7,NAME_E='Test Park',TYPE_E='Provincial Park',OWNER_TYPE=1,O_AREA_HA=100),F(sq(X+.1,Y+.1,X+.12,Y+.12),ZONE_ID=8,NAME_E='Test Reserve',TYPE_E='Ecological Reserve',OWNER_TYPE=1,O_AREA_HA=10),F(sq(X+.2,Y+.2,X+.21,Y+.21),ZONE_ID=9,NAME_E='Land Trust Lot',TYPE_E='Land Trust',OWNER_TYPE=4,O_AREA_HA=1)]
nations=[F(sq(X+.3,Y+.1,X+.35,Y+.15))]; others=[F(sq(X+5,Y,X+6,Y+1))]
def esri(u,where,fields,tol=0,page=0): return iter({crown.PR:others if '<>' in where else province,crown.CP:protected,crown.CLSS:nations}[u])
crown.esri=esri
crown.crown=lambda code,folder,box,get: iter([('crown',shapely.box(X-.1,Y-.1,X+.6,Y+.4)),('some',shapely.box(X+.4,Y+.05,X+.45,Y+.1))])
crown.parcels=lambda: iter([shapely.box(X+.3,Y+.2,X+.32,Y+.22)])
code=lambda x,y:(x+100000)*1000000+y+1000
area=lambda e:sum(shapely.Polygon(p[0],p[1:]).area for p in e['p'])
at=lambda C,x,y:[e['n'] or e['d'] for v in C.values() for e in v for p in e['p'] if shapely.Polygon(p[0],p[1:]).contains(shapely.Point(x,y))]
C=crown.build('saskatchewan','',set(),(-180,40,-50,85),4,None,lambda *a:0)
ok('only the province\'s own squares',set(C)=={code(-440,216),code(-439,216)},C.keys())
ok('each spot has one kind of land, the strictest',[at(C,X+a,Y+b) for a,b in((.01,.01),(.06,.06),(.11,.11),(.42,.07))]==[['Crown land'],['Test Park'],['Test Reserve'],['Crown land with restricted use']],[at(C,X+a,Y+b) for a,b in((.01,.01),(.06,.06),(.11,.11),(.42,.07))])
ok('private and First Nations land stays clear',at(C,X+.205,Y+.205)==[] and at(C,X+.32,Y+.12)==[])
ok('nothing crosses the province line',abs(sum(area(e) for v in C.values() for e in v)-(.5*.25-.0001-.0025))<2e-5,sum(area(e) for v in C.values() for e in v))
v=[e for r in C.values() for e in r]; c=next(e for e in v if e['d']=='Crown land'); p=next(e for e in v if e['n']=='Test Park')
ok('rough land says so, with its source and year',c['q']==1 and c['y']=='2020' and c['who']==crown.NFM and c['r']=='SK' and c['s']=='ca' and 'q' not in p and p['who']==crown.CPCAD and p['a']==247 and p['i']=='cp7',(c,p))
crown.crown=lambda code,folder,box,get: iter([('crown',shapely.box(X,Y,X+.5,Y+.25))])
B=crown.build('british-columbia','',set(),(-180,40,-50,85),4,None,lambda *a:0); ok('private parcels are cut out in BC',at(B,X+.31,Y+.21)==[] and at(B,X+.01,Y+.01)==['Crown land'])
N=crown.build('new-brunswick','',set(),(-180,40,-50,85),4,None,lambda *a:0); ok('a province\'s own outline is not called rough',all('q' not in e for r in N.values() for e in r))
protected=[F(sq(X+.25,Y,X+.5,Y+.25),ZONE_ID=7,NAME_E='Big Park',TYPE_E='National Park',OWNER_TYPE=1)]; crown.crown=lambda *a: iter([('crown',shapely.box(X,Y,X+.25,Y+.25))])
B=crown.build('saskatchewan','',set(),(-180,40,-50,85),4,None,lambda *a:0); ok('the middle of a big park stays on the map',[e['n'] for e in B.get(code(-439,216),[])]==['Big Park'],B.keys())
def stops(f):
    try: f()
    except IOError: return True
    return False
others=[F(sq(X+.4,Y+.1,X+1,Y+1))]; ok('a square shared with another province needs a trail of ours',[set(crown.build('saskatchewan','',m,(-180,40,-50,85),4,None,lambda *a:0)) for m in(set(),{code(-439,216)})]==[{code(-440,216)},{code(-440,216),code(-439,216)}])
keep,nations=nations,[]; ok('missing First Nations land is a failure',stops(lambda: crown.build('saskatchewan','',set(),(-180,40,-50,85),4,None,lambda *a:0))); nations=keep
keep,crown.parcels=crown.parcels,lambda: iter([]); ok('and so are missing private lots in BC',stops(lambda: crown.build('british-columbia','',set(),(-180,40,-50,85),4,None,lambda *a:0))); crown.parcels=keep
crown.crown=lambda *a: iter([]); ok('no Crown land at all is a failure, not an answer',stops(lambda: crown.build('saskatchewan','',set(),(-180,40,-50,85),4,None,lambda *a:0)))
crown.crown=lambda *a: iter([('crown',shapely.box(X,Y,X+.5,Y+.25))]); protected=[]; ok('and so is no protected land',stops(lambda: crown.build('saskatchewan','',set(),(-180,40,-50,85),4,None,lambda *a:0)))
P0=esri
crown.esri=lambda u,w,*a: P0(u,w,*a) if u==crown.PR else iter([F(sq(X,Y,X+.1,Y+.1),OGF_ID=5,NAME_ENG='Test Highlands',DESIGNATION_ENG='General Use Area',POLICY_IDENT='G9')])
O=crown.build('ontario','',set(),(-180,40,-50,85),4,None,lambda *a:0); e=O[code(-440,216)][0]; ok('Ontario keeps its own form',(e['s'],e['d'],e['id'],e['n'],e['i'])==('on','General Use Area','G9','Test Highlands','on5'),e)
sys.exit(bad>0)
