"""The packer sorts stops into the same kinds as core.js (stops.test.js reads the same cases), and reads the government and Pure-Gas.org lists right."""
import sys, os, json
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H+'/../packer'); sys.argv=['x',H+'/tmp']
import build_pack as B, gov, e0
for k,t in json.load(open(H+'/stops.cases.json')): assert B.poi_kind(t)==k,(k,t,B.poi_kind(t))
print('PASS kinds of stops in the packer')
yes=['There is trailer parking at the site.','Ample parking for horse trailers.','Room for 6 trucks and trailers.','A staging area for OHV riders.','Pull-through parking is available.']
no=['Parking is limited and there is no room for trailers.','Trailer parking is not available.','A nice trail for hikers.','Not suitable for trailers.','Trailers are not recommended on this road.']
say=lambda s:bool(gov.TOW.search(s)) and not gov.NOTOW.search(s)
assert [say(s) for s in yes+no]==[True]*5+[False]*5,[s for s in yes+no if say(s)!=(s in yes)]
print('PASS trailheads count only when they say there is room for trailers')
P=lambda i,n,d,x,y,t='':f'<Placemark id="{i}"><name>{n}</name><description>{d}</description>{f"<phoneNumber>{t}</phoneNumber>" if t else ""}<Point><coordinates>{x},{y}</coordinates></Point></Placemark>'
L=list(e0.stations(P(1,'A &amp; B','1 Main St, Moab, UT; 435-555-0100; ethanol-free SHELL 90 110; GPS x','-109.5','38.5','435-555-0100')+P(2,'No tel','2 Main St, St. Johns, NF; ethanol-free UNBRANDED 91; GPS x','-52.7','47.5')+P(3,'Sea','3 X, Y, UT; ethanol-free SHELL 91; GPS','0','0')+P(4,'None','4 X, Y, UT; ethanol-free PHILLIPS 66; GPS','-109','38')))
assert L==[(1,'A & B','1 Main St, Moab, UT','4355550100','90/110',-109.5,38.5),(2,'No tel','2 Main St, St. Johns, NL','','91',-52.7,47.5),(4,'None','4 X, Y, UT','','',-109.0,38.0)],L
print('PASS the ethanol-free list is read right')
