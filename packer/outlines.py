"""Prints the outlines used in assets/www/photos.js, one place per line, made from Natural Earth's 1:10m countries and provinces (public domain).
They reach 3 km out to sea, stop at land borders, and leave out the smallest islands. Needs: pip install shapely
Usage: python outlines.py FOLDER [NAME ...]   with ne_10m_admin_0_countries.geojson and ne_10m_admin_1_states_provinces.geojson from github.com/nvkelso/natural-earth-vector"""
import json,sys
from shapely.geometry import shape,box
from shapely.ops import unary_union
D=sys.argv[1].rstrip('/')+'/'
A0=json.load(open(D+'ne_10m_admin_0_countries.geojson'))['features']; A1=json.load(open(D+'ne_10m_admin_1_states_provinces.geojson'))['features']
c=lambda n:unary_union([shape(f['geometry']).buffer(0) for f in A0 if f['properties']['ADM0_A3']==n]); s=lambda *n:unary_union([shape(f['geometry']).buffer(0) for f in A1 if f['properties']['iso_3166_2'] in n])
W={'nb':(s('CA-NB'),box(-70,44,-63,49)),'nsw':(s('AU-NSW','AU-ACT'),box(140,-38.5,154.5,-28)),'fr':(c('FRA'),box(-6,41,10,52)),'es':(c('ESP'),box(-19,27,5,44.5)),'nl':(c('NLD'),box(3,50.5,7.5,54)),'at':(c('AUT'),box(9,46,18,50)),'ch':(c('CHE'),box(5,45,11,48)),'cz':(c('CZE'),box(11,48,20,52)),'pt':(c('PRT'),box(-10,36.5,-6,42.5)),'ee':(c('EST'),box(21,57,29,60.5)),
   'yk':(s('CA-YT'),box(-142,59,-123,70.5)),'sk':(s('CA-SK'),box(-111,48,-101,61)),'qld':(s('AU-QLD'),box(137,-30,154.5,-9)),'tas':(s('AU-TAS'),box(143,-44.5,149,-39)),
   **{'us_'+k.lower():(s('US-'+k),box(-125,24,-66,50)) for k in 'CT DE IN KY MA MD NC NJ NY OH OR PA TN VA VT WV'.split()}}
for k,(g,b) in W.items():
  if len(sys.argv)>2 and k not in sys.argv[2:]: continue
  g=g.intersection(b); near=b.buffer(1)
  rest=[x for f in (A0 if k in('fr','es','nl','at','ch','cz','pt','ee') else A1+A0) for x in [shape(f['geometry'])] if x.intersects(near)]
  others=unary_union([x.buffer(0).intersection(near).difference(g.buffer(1e-6)) for x in rest])
  o=g.buffer(.03).difference(others.buffer(.0005)).simplify(.008 if k in('nl','at','ch','nb','cz','ee','us_ct','us_de','us_nj') else .012)
  ps=[p for p in (o.geoms if o.geom_type=='MultiPolygon' else [o]) if p.area>.003]
  r=[[round(v,3) for q in p.exterior.coords[:-1] for v in q] for p in ps]
  print(k,len(ps),sum(len(x)//2 for x in r),[round(v,2) for v in o.bounds],len(json.dumps(r,separators=(',',':'))),sum(len(p.interiors) for p in ps),file=sys.stderr)
  print(json.dumps([k,r],separators=(',',':')))
