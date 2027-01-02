"""The outline of a region whose map stops at a latitude (packer/build_map.py)."""
import os,sys,tempfile
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','packer')); sys.argv=['x',tempfile.mkdtemp()]
import build_map as b
def ok(n,v):
    print('PASS' if v else 'FAIL',n)
    if not v: sys.exit(1)
f=sys.argv[1]+'/a.poly'
def write(*rings): open(f,'w').write('a\n'+''.join(f'{i}\n'+''.join(f'   {x:E}   {y:E}\n' for x,y in r)+'END\n' for i,r in enumerate(rings,1))+'END\n')
body=[(-110,60),(-110,84),(-90,84),(-90,70),(-70,84),(-70,60),(-110,60)]
write(body,[(-100,80),(-100,82),(-95,82),(-100,80)]); before=b.inside(b.rings(f)); b.trim(f,75); r=b.rings(f); after=b.inside(r)
ok('a ring that lies wholly north is left out',len(r)==1)
ok('nothing north of the line is counted',0<len(after)<len(before) and min(after)>min(before))
low=int((1-b.math.asinh(b.math.tan(b.math.radians(69)))/b.math.pi)/2*4096)
ok('the part south of it stays as it was',all(after[y]==v for y,v in before.items() if y>low) and max(after)==max(before))
ok('a notch in the outline stays out',any(len(v)==4 for v in after.values()))
write(body); before=b.inside(b.rings(f)); b.trim(f,89); ok('a line beyond the region changes nothing',b.inside(b.rings(f))==before)
