"""Builds one background map (.pmtiles) per region: roads, water, names, forest and buildings in the OpenMapTiles layout that assets/www/style.js draws.
Usage: python build_map.py <work folder> <region>     Needs Java and planetiler.jar (set PLANETILER to its path). It makes the tiles; this adds what the app has to know about them."""
import sys, os, json, gzip, math, struct, hashlib, time, shutil, subprocess
import regions
from build_pack import get_province, say, W
OUT=os.environ.get('BL_OUT') or os.path.join(W,'maps'); Z=12; LIMIT=2**31-1   # GitHub takes files under 2 GiB
TRIM={'nunavut':(75,['--simplify-tolerance-at-max-zoom=2','--simplify-tolerance=1','--min-feature-size-at-max-zoom=3','--min-feature-size=2'])}   # regions over that limit: map them up to this latitude only, with slightly simpler outlines. The app doesn't count on the rest, so it loads online
SEA={'Upper New York Bay'}   # outlines a state border cuts, but the sea is drawn there anyway (checked in the worldwide sea outlines, January 2027)
LAYERS='water,waterway,water_name,landcover,landuse,park,boundary,transportation,transportation_name,building,place'   # only what style.js draws

def rings(path):
    """The outline Geofabrik cut the region with, in zoom 12 tile units. Holes come along as rings of their own."""
    out=[]; cur=None; n=2**Z
    for l in open(path,encoding='utf8').read().split('\n')[1:]:
        p=l.split()
        if not p: continue
        if p[0]=='END': cur=None
        elif cur is None: cur=[]; out.append(cur)
        else:
            lon,lat=float(p[0]),max(-85.05,min(85.05,float(p[1]))); cur.append(((lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n))
    return [r for r in out if len(r)>2]

def trim(path,top):
    """Cuts everything north of a latitude off an outline."""
    out=[]; ring=[]
    for l in open(path,encoding='utf8').read().split('\n')[1:]:
        p=l.split()
        if len(p)==2: ring.append((float(p[0]),float(p[1])))
        elif p and p[0]=='END' and ring:
            got=[]
            for (x0,y0),(x1,y1) in zip(ring,ring[1:]+ring[:1]):
                if y0<=top: got.append((x0,y0))
                if (y0<=top)!=(y1<=top): got.append((x0+(x1-x0)*(top-y0)/(y1-y0),top))
            if len(got)>2: out.append(got+got[:1])
            ring=[]
    with open(path,'w',encoding='utf8') as f: f.write('trimmed\n'+''.join(f'{i+1}\n'+''.join(f'   {x:.6f}   {y:.6f}\n' for x,y in r)+'END\n' for i,r in enumerate(out))+'END\n')

def inside(rs):
    """Row -> first,last,first,last... of the tiles that lie wholly inside. Tiles the outline runs through hold only this side of it, so the app doesn't count on them."""
    cut={}; cross={}
    for r in rs:
        for (x0,y0),(x1,y1) in zip(r,r[1:]+r[:1]):
            if y0>y1: x0,y0,x1,y1=x1,y1,x0,y0
            at=lambda y:x0 if y1==y0 else x0+(x1-x0)*(y-y0)/(y1-y0)
            for y in range(math.floor(y0),math.floor(y1)+1):
                a,b=sorted((at(max(y,y0)),at(min(y+1,y1)))); cut.setdefault(y,set()).update(range(math.floor(a),math.floor(b)+1))
                if y0<=y+.5<y1: cross.setdefault(y,[]).append(at(y+.5))
    rows={}
    for y,c in cross.items():
        c.sort(); no=cut.get(y,set()); got=[]
        for a,b in zip(c[::2],c[1::2]):
            for x in range(max(0,math.floor(a)),min(2**Z-1,math.floor(b))+1):
                if x in no or not a<=x+.5<=b: continue
                if got and got[-1]==x-1: got[-1]=x
                else: got+=[x,x]
        if got and 0<=y<2**Z: rows[y]=got
    return rows

def cut_lakes(osm):
    """Names of lakes and rivers that miss part of their outline. Planetiler leaves those out, and the app would show land there. Geofabrik keeps them complete; many other extracts cut them at the border."""
    from osmium import FileProcessor, filter as F, osm as O
    lakes={r.id:(r.tags.get('name') or f'relation {r.id}',[m.ref for m in r.members if m.type=='w']) for r in FileProcessor(osm,O.RELATION)
           if r.tags.get('type')=='multipolygon' and (r.tags.get('natural')=='water' or 'water' in r.tags or r.tags.get('waterway')=='riverbank' or r.tags.get('landuse') in('reservoir','basin'))}
    want={w for _,l in lakes.values() for w in l}
    if not want: return []
    have={w.id for w in FileProcessor(osm,O.WAY).with_filter(F.IdFilter(want))}
    return sorted(n for n,l in lakes.values() if any(w in have for w in l) and any(w not in have for w in l))

def stamp(path,info):
    """Adds the region's details to the notes inside the file. They go at the end and the header points there, so the tiles don't move."""
    with open(path,'r+b') as f:
        h=bytearray(f.read(127))
        if h[:8]!=b'PMTiles\x03' or h[99]!=1 or h[97] not in(1,2) or h[98] not in(1,2): raise RuntimeError('not a PMTiles 3 vector map')
        at,n=struct.unpack_from('<QQ',h,24); f.seek(at); m=f.read(n); m=json.loads(gzip.decompress(m) if h[97]==2 else m)
        if not {'water','transportation','place'}<={l['id'] for l in m['vector_layers']}: raise RuntimeError('the map lacks layers the app draws')
        m['bushline']=info; b=json.dumps(m,ensure_ascii=False,separators=(',',':')).encode(); b=gzip.compress(b,9,mtime=0) if h[97]==2 else b
        f.seek(0,2); struct.pack_into('<QQ',h,24,f.tell(),len(b)); f.write(b); f.seek(0); f.write(h)
    return h[101]

def build(rid):
    name,country,_=regions.ALL.get(rid,(rid.title(),'Canada',rid)); raw,poly,osm=(f'{W}/{rid}{e}' for e in('.raw.pmtiles','.poly','.osm.pbf'))
    get_province(rid,poly,'.poly'); top,simpler=TRIM.get(rid,(None,[]))
    if top: trim(poly,top)
    if not os.path.exists(raw):
        say(rid,'downloading'); get_province(rid,osm); bad=[n for n in cut_lakes(osm) if n not in SEA]
        if bad: raise RuntimeError(f'{len(bad)} lakes or rivers are cut off in the download, so they would be missing from the map: '+', '.join(bad[:12]))
        say(rid,'drawing tiles')
        subprocess.run(['java',os.environ.get('BL_MEM','-Xmx6g'),'-jar',os.path.abspath(os.environ['PLANETILER']),'--download','--osm-path='+osm,'--polygon='+poly,'--output='+raw,'--only-layers='+LAYERS,'--maxzoom=14','--force',*simpler],cwd=W,check=True)
    edge=rings(poly); rows=inside(edge)   # none in a place as small as Washington, D.C.: the app then uses its tiles only where it can't get online ones
    if not edge: raise RuntimeError('the outline of the region is empty')
    box=(min(x for r in edge for x,_ in r),max(y for r in edge for _,y in r),max(x for r in edge for x,_ in r),min(y for r in edge for _,y in r))
    if rows: box=(min(r[0] for r in rows.values()),max(rows)+1,max(r[-1] for r in rows.values())+1,min(rows))
    lon=lambda x:x/2**Z*360-180; lat=lambda y:math.degrees(math.atan(math.sinh(math.pi*(1-2*y/2**Z))))
    info={'id':rid,'name':name,'country':country,'date':time.strftime('%Y-%m-%d'),'bbox':[round(v,3) for v in(lon(box[0]),lat(box[1]),lon(box[2]),lat(box[3]))]}
    os.makedirs(OUT,exist_ok=True); part=f'{OUT}/{rid}.part'; shutil.copyfile(raw,part) if '--keep' in sys.argv else shutil.move(raw,part)
    if stamp(part,{**info,'rows':rows})!=14: raise RuntimeError('the app needs zoom 14')
    size=os.path.getsize(part)
    if size>LIMIT: raise RuntimeError(f'{size/1e9:.2f} GB is over the 2 GiB GitHub allows for one file')
    sha=hashlib.sha256()
    with open(part,'rb') as f:
        for b in iter(lambda:f.read(1<<20),b''): sha.update(b)
    file=f'{rid}-{info["date"]}-{sha.hexdigest()[:8]}.pmtiles'; os.replace(part,f'{OUT}/{file}')   # the fingerprint keeps a rebuild on the same day from replacing a file people are downloading
    json.dump({**info,'size':size,'sha256':sha.hexdigest(),'file':file},open(f'{OUT}/{rid}.json','w',encoding='utf8'),ensure_ascii=False)
    say(f'{name} background map READY, {size/1e6:.1f} MB')

if __name__=='__main__':
    if len(sys.argv)<3: raise SystemExit(__doc__)
    os.makedirs(W,exist_ok=True); build(sys.argv[2] if '--test' in sys.argv else regions.pick(sys.argv[2:3])[0])
