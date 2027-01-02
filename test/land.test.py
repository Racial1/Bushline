"""Checks how the packer sorts, names, links and cuts US public land, with made-up data and no internet."""
import json, os, sys, tempfile
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','packer'))
import land, regions
bad=0
def ok(n,v,x=''):
    global bad; bad+=not v; print('PASS' if v else 'FAIL',n,'' if v else x)
P=lambda **k:{'OBJECTID':1,'Own_Type':'FED','Own_Name':'BLM','Mang_Type':'FED','Mang_Name':'BLM','Loc_Mang':'BLM','Des_Tp':'PUB','Unit_Nm':'Moab Field Office','Loc_Nm':'','State_Nm':'UT','GIS_Acres':10,'Pub_Access':'OA','Src_Date':'2022/02/14',**k}
ok('every US region has a state code',{r for r,v in regions.ALL.items() if v[1]=='United States'}==set(land.STATE))
ok('federal agency',land.owner(P())=='BLM'); ok('state',land.owner(P(Mang_Type='STAT',Mang_Name='SPR'))=='ST'); ok('city',land.owner(P(Mang_Type='LOC',Mang_Name='CITY'))=='LG')
ok('unknown manager falls back on the owner',land.owner(P(Mang_Type='UNK',Mang_Name='UNK',Own_Type='STAT'))=='ST' and land.owner(P(Mang_Type='UNK',Mang_Name='UNK',Own_Type='UNK')) is None)
ok('forest page',land.link('USFS',P(Unit_Nm='Fishlake National Forest')).startswith('https://www.fs.usda.gov/r04/fishlake/')); ok('unknown forest gets the general page',land.link('USFS',P(Unit_Nm='Nowhere Purchase Unit')).endswith('/know-before-you-go/camping'))
ok('park page',land.link('NPS',P(Loc_Nm='ARCH'))=='https://www.nps.gov/arch/planyourvisit/camping.htm'); ok('state park page',land.link('ST',P(Mang_Name='SPR',Des_Tp='SP'))=='https://stateparks.utah.gov/'); ok('no link for trust land',land.link('ST',P(Mang_Name='SLB',Des_Tp='SRMA')) is None)
ok('all links are https',all(u.startswith('https://') for u in land.CAMP['state'].values()) and set(land.CAMP['state'])<=set(land.CODES))
ok('serial numbers are not names',land.named(P(Unit_Nm='Utah Sovereign Lands 12',Loc_Mang='Utah Sovereign Lands'),'ST')=='' and land.named(P(),'BLM')=='Moab Field Office')
T=lambda i,src,a,**k:P(OBJECTID=i,Mang_Name='FWS',Unit_Nm='Test Refuge',Agg_Src=src,GIS_Acres=a,**k)
A,old=land.tally([T(1,'FWS_PADUS3_0Fee_X',100),T(2,'FWS_PADUS4_0Fee_X',90),T(3,'FWS_PADUS4_0Fee_X',5),T(4,'NJDEP_PADUS2_0_NJ',1),T(5,'FWS_PADUS3_0Fee_X',7,State_Nm='CO')])
ok('an older copy of the same area is left out and not counted',old=={1} and A[('UT','FWS','Test Refuge')]==96 and A[('CO','FWS','Test Refuge')]==7,(A,old))
A,old=land.tally([P(OBJECTID=1,Mang_Name='DOD',Unit_Nm='Base',Agg_Src='USGS_PADUS4_0P',GIS_Acres=5367),P(OBJECTID=2,Mang_Name='DOD',Unit_Nm='Base',Agg_Src='USGS_PADUS4_1P',GIS_Acres=6)])
ok('a small newer scrap does not replace a whole base',old==set() and A[('UT','DOD','Base')]==5373,(A,old))
def sq(a,b,c,d): return [[a,b],[c,b],[c,d],[a,d],[a,b]]
box=[-110,38,-108,40]; f=tempfile.mktemp()
E={'i':'pad1','r':'UT','d':'BLM'}; big=[sq(-109.9,38.1,-108.6,38.9),sq(-109.7,38.3,-109.6,38.4)]
with open(f,'w') as o: o.write('\n'.join(json.dumps(x) for x in([E,{'type':'Polygon','coordinates':big}],[{**E,'i':'pad2'},{'type':'MultiPolygon','coordinates':[[sq(-109.75,38.25,-109.5,38.5)]]}],[{**E,'i':'pad3','r':'CO'},{'type':'Polygon','coordinates':[sq(-109.4,39.6,-109.3,39.7)]}],[{**E,'i':'pad4'},{'type':'Polygon','coordinates':[[[-109.4,39.1],[-109.3,39.2],[-109.3,39.1],[-109.4,39.2],[-109.4,39.1]]]}])))
code=lambda x,y:(x+100000)*1000000+y+1000
C=land.cut(f,'utah',set(),box,4); area=lambda r:abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:])))/2
got=sum(area(p[0])-sum(map(area,p[1:])) for v in C.values() for e in v if e['i']=='pad1' for p in e['p'])
ok('cutting keeps the whole area, less its hole',abs(got-(1.3*.8-.01))<1e-6,got)
ok('pieces stay inside their square',all(x/4-1e-9<=q[0]<=(x+1)/4+1e-9 and y/4-1e-9<=q[1]<=(y+1)/4+1e-9 for c,v in C.items() for x,y in[(c//1000000-100000,c%1000000-1000)] for e in v for p in e['p'] for r in p for q in r))
ok('an area that fills one square lands in that one only',[c for c,v in C.items() if any(e['i']=='pad2' for e in v)]==[code(-439,153)])
ok("a neighbour's land needs a square of ours",not any(e['i']=='pad3' for v in C.values() for e in v) and any(e['i']=='pad3' for v in land.cut(f,'utah',{code(-438,158)},box,4).values() for e in v))
ok('a crossed outline is repaired',any(e['i']=='pad4' for v in C.values() for e in v))
with open(f,'a') as o: o.write('\n'+json.dumps([{**E,'i':'pad5','r':'NV'},{'type':'Polygon','coordinates':[sq(-109.9,38.1,-109.8,38.2)]}])+'\n'+json.dumps([{**E,'i':'pad6'},{'type':'Polygon','coordinates':[sq(-109.0,39.0,-108.99,39.01)]}]))
C=land.cut(f,'utah',set(),box,4); ok('no square without trails on a state line, or with only a sliver of land',code(-440,152) not in C and not any(e['i']=='pad6' for v in C.values() for e in v) and code(-438,152) in C)
H={'type':'MultiPolygon','coordinates':[[sq(0,0,4,4)],[sq(1,1,2,2)[::-1]],[sq(5,0,6,1)]]}
ok('a hole sent as an area of its own stays open',abs(land.mend(land.shape(H)).area-16)<1e-9); ok('areas that overlap are joined',abs(land.mend(land.shape({'type':'MultiPolygon','coordinates':[[sq(0,0,2,2)],[sq(1,0,3,2)]]})).area-6)<1e-9)
L={'type':'MultiPolygon','coordinates':[[sq(x,y,x+1,y+1)] for x,y in((1,0),(0,1),(2,1),(1,2))]+[[sq(1,1,2,2)],[sq(10,10,15,15)],[sq(11,11,12,12)[::-1]],[sq(10,13,11,14)[::-1]]]}
ok('squares that meet stay land beside a shape with holes, also one on its edge',abs(land.mend(land.shape(L)).area-28)<1e-6,land.mend(land.shape(L)).area)
real=land.shapely.make_valid
def fails(g,**k):
    if k or len(land.shapely.get_parts(g))>1: raise land.shapely.errors.GEOSException('made up')
    return real(g)
I={'type':'MultiPolygon','coordinates':H['coordinates']+[[sq(1.2,1.2,1.4,1.4)]]}
land.shapely.make_valid=fails; ok('a shape that both ways fail on is still mended, with its hole and the land inside it',abs(land.mend(land.shape(I)).area-16.04)<1e-6 and abs(land.mend(land.shape({'type':'Polygon','coordinates':[[[0,0],[1,1],[1,0],[0,1],[0,0]]]})).area-.5)<1e-6); land.shapely.make_valid=real
os.remove(f); sys.exit(bad>0)
