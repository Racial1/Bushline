"""mkland.py <folder> <region>: made-up government files for a US region, so the packer has nothing to download."""
import json, os, sys
d,r=sys.argv[1:3]; os.makedirs(d,exist_ok=True)
for k in['us_roads','us_trails','us_sites','us_tow','blm_stops',*(f'blm{n}' for n in range(6))]: open(f'{d}/{k}_{r}.jsonl','w').close()
sq=lambda a,b,c,e:[[a,b],[c,b],[c,e],[a,e],[a,b]]
B={'s':'us','r':'VT','y':'2024','x':'OA'}
L=[({'i':'pad1','n':'Green Test National Forest','d':'USFS','c':'#74b816','a':123456,'k':'USFS','u':'https://www.fs.usda.gov/r09/gmfl/recreation/camping-cabins',**B},[sq(-78.1,44.9,-77.6,45.3),sq(-77.9,45.16,-77.88,45.18)]),
   ({'i':'pad2','n':'','d':'ST','c':'#5c7cfa','a':640,'k':'SLB','m':'Vermont Test Land Board',**B},[sq(-78.2,44.95,-78.12,45.05)]),
   ({'i':'pad3','n':'Test Range','d':'DOD','c':'#868e96','a':900,'k':'DOD',**B,'x':'XA'},[sq(-78.2,45.1,-78.12,45.2)])]
with open(f'{d}/land_{r}.jsonl','w') as f:
    for e,g in L: f.write(json.dumps([e,{'type':'Polygon','coordinates':g}])+'\n')
