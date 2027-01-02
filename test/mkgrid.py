"""Makes grid.json, the places that grid.test.js checks Bushline's UTM and MGRS against. The answers come from PROJ (pyproj) and from
NGA's GEOTRANS (the mgrs package), not from Bushline. Needs: pip install pyproj mgrs. Use: python3 mkgrid.py [how many random places] [file]"""
import json, random, re, sys
import mgrs, pyproj
M = mgrs.MGRS(); T = {}; R = random.Random(7); n = int(sys.argv[1]) if len(sys.argv) > 1 else 300
def utm(x, y):
    g = M.toMGRS(y, x); g = g.decode() if isinstance(g, bytes) else g
    z, b, sq, d = re.fullmatch(r'(\d+)([A-Z])([A-Z]{2})(\d{10})', g).groups(); k = z, y < 0
    if k not in T: T[k] = pyproj.Transformer.from_crs(4326, pyproj.CRS.from_dict(dict(proj='utm', zone=int(z), south=y < 0, datum='WGS84')), always_xy=True)
    e, v = T[k].transform(x, y); return [x, y, int(z), b, round(e, 4), round(v, 4), f'{int(z)}{b} {sq} {d[:5]} {d[5:]}']
P = []
d = 1e-5                                                          # about a metre
for z in range(-180, 181, 6):                                     # both sides of every zone edge
    for y in (-79.9, -33.7, -.00001, .00001, 45.12, 60.5, 74.2):
        P += [(z + s, y) for s in (-d, d) if -180 <= z + s < 180]
for y in range(-80, 85, 8):                                       # both sides of every band edge
    P += [(x, y + s) for s in (-d, d) for x in (-77.9, 5.5, 151.2) if -80 <= y + s < 84]
for y in (55.99999, 56.00001, 63.99999, 64.00001, 71.99999, 72.00001, 83.9999):   # Norway and Svalbard
    P += [(x + s, y) for s in (-d, d) for x in (0, 3, 6, 9, 12, 15, 18, 21, 27, 33, 39, 42)]
P += [(R.uniform(-180, 180), R.uniform(-80, 84)) for _ in range(n)]
json.dump([utm(round(x, 6), round(y, 6)) for x, y in P], open(sys.argv[2] if len(sys.argv) > 2 else 'grid.json', 'w'), separators=(',', ':'))
