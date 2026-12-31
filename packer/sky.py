"""Makes assets/www/sky.bin, the night sky overlay, from satellite night lights.

  pip install numpy scipy rasterio pillow
  python packer/sky.py packer/work/sky

Input: VIIRS Day/Night Band monthly composites in the World Bank's Light Every Night archive, CC BY 4.0
  https://registry.opendata.aws/wb-light-every-night/
Method: Duriscoe et al. 2018, https://doi.org/10.1016/j.jqsrt.2018.04.028, equations 9 and 11. For every place, the light within
300 km is added up with a weight that falls with distance. The result (ALR) is artificial glow averaged over the whole sky, as a
multiple of the natural night sky: 0 is untouched, 1 is twice as bright as natural. The authors fitted the one constant, 562.72, to
all-sky camera measurements by the US National Park Service. Terrain, weather, moonlight and snow are not modelled.

sky.bin: 4 bytes header length, JSON {"z/x/y":[offset,length]}, then PNG tiles. A tile that is not listed is dark all over."""
import io,json,os,re,struct,sys,threading,time,urllib.request,warnings
from concurrent.futures import ThreadPoolExecutor
import numpy as np
warnings.simplefilter('ignore',RuntimeWarning)   # squares with no data in any month
from scipy import fft,ndimage
KM=111.195;STEP=1/120;R=300;C=562.72
S3='https://globalnightlight.s3.amazonaws.com/'
# Autumn and spring, to stay clear of snow and of the bright summer nights in the north. The middle value of the five drops fires and most aurora.
MONTHS=['npp_202309','npp_202310','npp_202409','j01_202410','npp_202504']
# Years with a quiet sun, for telling towns from northern lights north of 48 N.
QUIET=['npp_201809','npp_201810','npp_201909','npp_201910','npp_202010'];NORTH=(-172,48,-48,75)
# Whole degrees W,S,E,N. What is shown, and what is read: at least 300 km more on each side.
REGIONS=[((-169,14,-51,72),(-172,11,-48,75)),((112,-48,180,-10),(109,-51,180,-7))]
BANDS=[.1,1/3,1,3,10]                       # keep in step with the legend in app.js
COLORS=[(91,75,168,70),(150,64,170,105),(214,72,120,130),(244,132,52,150),(255,214,80,175)]
Z0,Z1=2,7

def fetch(month,box,out):
    """The 15 second grid, averaged two by two."""
    if os.path.exists(out):return
    import rasterio;from rasterio.windows import Window
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='6',GDAL_HTTP_RETRY_DELAY='2')
    ls=urllib.request.urlopen(f'{S3}?list-type=2&prefix=composites/{month}').read().decode()
    url='/vsicurl/'+S3+re.search(r'<Key>([^<]+slexcl[^<]+avg_rade9\.tif)<',ls)[1]
    W,S,E,N=box;x0,y0,w,h=(W+180)*240,(75-N)*240,(E-W)*240,(N-S)*240;o=np.zeros((h//2,w//2),'f4');T=720;loc=threading.local()
    def one(ij):
        i,j=ij
        for k in range(5):
            try:
                if not hasattr(loc,'d'):loc.d=rasterio.open(url)
                a=loc.d.read(1,window=Window(x0+i,y0+j,min(T,w-i),min(T,h-j)));break
            except rasterio.errors.RasterioIOError:
                if k==4:raise
                time.sleep(2)
        a=np.nan_to_num(a);o[j//2:(j+a.shape[0])//2,i//2:(i+a.shape[1])//2]=a.reshape(a.shape[0]//2,2,-1,2).mean((1,3))
    with ThreadPoolExecutor(16) as p:list(p.map(one,[(i,j) for j in range(0,h,T) for i in range(0,w,T)]))
    np.save(out+'.part.npy',o);os.replace(out+'.part.npy',out)

def lit(ms):
    """Where a town, road or mine stands out from its surroundings in most months. Northern lights are smooth and move about."""
    def stand(m,n=12):
        a=np.array(m);h,w=a.shape;g=a.reshape(h//n,n,w//n,n).transpose(0,2,1,3).reshape(h//n,w//n,-1)
        gap=ndimage.maximum_filter((g<=0).mean(2)>.2,3);b=ndimage.zoom(ndimage.median_filter(np.median(g,2),3),n,order=1,grid_mode=True,mode='nearest')
        c=np.where(a>15,a,a-b).astype('f4');c[(a<=0)|np.repeat(np.repeat(gap,n,0),n,1)]=np.nan;return c
    with ThreadPoolExecutor(4) as p:c=np.stack(list(p.map(stand,ms)))
    def often(s):
        v=np.sort(c[:,s:s+120],0);n=(~np.isnan(v)).sum(0);q=lambda f:np.take_along_axis(v,np.maximum(((n-1)*f).astype(int),0)[None],0)[0]
        return (n>=3)&(q(.25)>.3)&(q(.5)>.6)
    with ThreadPoolExecutor(4) as p:o=np.concatenate(list(p.map(often,range(0,c.shape[1],120))))
    return ndimage.binary_dilation(o,iterations=2)|(ndimage.uniform_filter(o.astype('f4'),25)>.25)   # the second part fills in suburbs

def lights(ms,thr=.25):
    """Middle value of the months, where 0 means no data. The local background (airglow, aurora) is taken off, then anything weak goes."""
    def mid(s):
        a=np.stack([m[s:s+240] for m in ms]).astype('f4');a[a<=0]=np.nan
        return np.nan_to_num(np.nanmedian(a,0))
    with ThreadPoolExecutor(4) as p:m=np.concatenate(list(p.map(mid,range(0,ms[0].shape[0],240))))
    n=60;h,w=m.shape;b=np.percentile(m.reshape(h//n,n,w//n,n).transpose(0,2,1,3).reshape(h//n,w//n,-1),20,axis=2)
    b=np.minimum(ndimage.median_filter(b,5),3)   # half-degree blocks; the filter keeps big cities out of the background
    b=ndimage.zoom(b,n,order=1);x=m-b
    return np.where(x>=np.maximum(thr,b*.5),x,0).astype('f4')

def kernel(lat):
    ry=int(R/(KM*STEP))+1;rx=int(R/(KM*STEP*np.cos(np.radians(lat))))+1
    y=np.arange(-ry,ry+1)*STEP;x=np.arange(-rx,rx+1)*STEP;p0,p,l=np.radians(lat),np.radians(lat+y)[:,None],np.radians(x)[None]
    d=np.maximum(2*6371*np.arcsin(np.sqrt(np.sin((p-p0)/2)**2+np.cos(p0)*np.cos(p)*np.sin(l/2)**2)),.35)
    return np.where(d<=R,d**-(2.3*(d/350)**.28)*(KM*STEP)**2*np.cos(p)/.45**2/C,0).astype('f4')   # rows run south to north

def alr(L,north,band=60):
    out=np.zeros_like(L);H,W=L.shape
    def one(s):
        e=min(H,s+band);k=kernel(north-(s+e)/2*STEP);ry,rx=k.shape[0]//2,k.shape[1]//2;t,u=max(0,s-ry),min(H,e+ry)
        a=np.zeros((e-s+2*ry,W),'f4');a[t-s+ry:u-s+ry]=L[t:u];S=[fft.next_fast_len(n,True) for n in(a.shape[0]+2*ry,W+2*rx)]
        out[s:e]=np.maximum(fft.irfft2(fft.rfft2(a,S)*fft.rfft2(k,S),S)[2*ry:2*ry+e-s,rx:rx+W],0)
    with ThreadPoolExecutor(4) as p:list(p.map(one,range(0,H,band)))
    return out

def tiles(A,show,box):
    from PIL import Image
    n=2**Z1*256;px=lambda lon:int((lon+180)/360*n);py=lambda lat:int((1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n)
    W,S,E,N=show;f=256*2**(Z1-Z0);x0,x1,y0,y1=px(W)//f*f,-(-px(E)//f)*f,py(N)//f*f,-(-py(S)//f)*f
    lon=(np.arange(x0,x1)+.5)/n*360-180;lat=np.degrees(np.arctan(np.sinh(np.pi*(1-2*(np.arange(y0,y1)+.5)/n))))
    G=np.zeros((y1-y0,x1-x0),'f4');i=np.flatnonzero((lon>=W)&(lon<E));j=np.flatnonzero((lat>=S)&(lat<N))
    c=np.meshgrid((box[3]-lat[j])/STEP-.5,(lon[i]-box[0])/STEP-.5,indexing='ij')
    G[j[0]:j[-1]+1,i[0]:i[-1]+1]=ndimage.map_coordinates(A,c,order=1,mode='nearest')
    o={}
    for z in range(Z1,Z0-1,-1):
        B=np.digitize(G,BANDS).astype('u1');X,Y=x0>>(Z1-z+8),y0>>(Z1-z+8)
        for v in range(0,B.shape[0],256):
            for u in range(0,B.shape[1],256):
                t=B[v:v+256,u:u+256]
                if not t.any():continue
                im=Image.fromarray(t,'P');im.putpalette([0,0,0]+[q for k in COLORS for q in k[:3]]);b=io.BytesIO()
                im.save(b,'PNG',optimize=True,bits=4,transparency=bytes([0]+[k[3] for k in COLORS]));o[f'{z}/{X+u//256}/{Y+v//256}']=b.getvalue()
        G=G.reshape(G.shape[0]//2,2,-1,2).mean((1,3))
    return o

if __name__=='__main__':
    work=sys.argv[1];os.makedirs(work,exist_ok=True);T={}
    for n,(show,box) in enumerate(REGIONS):
        for m in MONTHS:fetch(m,box,f'{work}/{n}_{m}.npy')
        ms=[np.load(f'{work}/{n}_{m}.npy',mmap_mode='r') for m in MONTHS];L=lights(ms)
        if n==0:
            for m in QUIET:fetch(m,NORTH,f'{work}/q_{m}.npy')
            h=(NORTH[3]-NORTH[1])*120;L[:h]*=lit([m[:h] for m in ms]+[np.load(f'{work}/q_{m}.npy',mmap_mode='r') for m in QUIET])
        else:L[int((box[3]+44.5)*120):,:(163-box[0])*120]=0   # southern lights over open ocean, south of Tasmania
        A=alr(L,box[3]);np.save(f'{work}/alr{n}.npy',A)
        T.update(tiles(A,show,box));print(show,len(T),'tiles',flush=True)
    ix,at={},0
    for k,b in T.items():ix[k]=[at,len(b)];at+=len(b)
    h=json.dumps(ix,separators=(',',':')).encode()
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/www/sky.bin'),'wb') as f:f.write(struct.pack('>I',len(h))+h+b''.join(T.values()));print(f.tell(),'bytes')
