package app.bushline;
import java.io.*; import java.util.*; import java.util.concurrent.*; import java.util.zip.*;

/** Sharp heights for the steepness layer, as 258 pixel PNG tiles coded like the Terrarium ones: height = R*256 + G + B/256 - 32768, and all zeros means unknown.
    The extra pixel on each side is the neighbours' edge, so that a slope can be worked out right up to the tile's own edge.
    "hca" is Canada's lidar mosaic, read piece by piece from its public files. "hus" is the USGS 3DEP service. No Android classes here, so test/dem.js can run it. */
final class Dem {
  /** Bytes from..from+len of an address, or all of it when len is 0. A file that isn't there is a FileNotFoundException. */
  interface Web { byte[] get(String url,long from,int len) throws IOException; }
  static final int N=258; static final float NONE=Float.NaN;
  private static final double W=40075016.68557849,A=6378137,E2=0.00669438002290,RAD=Math.PI/180;
  private final Web web; Dem(Web w){ web=w; }

  /** An empty answer means there are no heights here. */
  byte[] tile(String src,int z,int x,int y) throws IOException {
    float[] h=src.equals("hca")?canada(z,x,y):usa(z,x,y); if(h==null) return new byte[0];
    byte[] raw=new byte[N*N*3]; boolean any=false;
    for(int i=0;i<h.length;i++){ if(!(h[i]>-1000&&h[i]<9000)) continue; any=true; int v=Math.round((h[i]+32768)*16); raw[i*3]=(byte)(v>>12); raw[i*3+1]=(byte)(v>>4); raw[i*3+2]=(byte)((v&15)<<4); }
    return any?png(raw):new byte[0]; }

  /* ---- US ---- */
  private float[] usa(int z,int x,int y) throws IOException { double w=W/(1<<z),l=-W/2+x*w,t=W/2-y*w,m=w/256;
    byte[] b=web.get(String.format(Locale.US,"https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=%.3f,%.3f,%.3f,%.3f&bboxSR=3857&imageSR=3857&size=258,258&format=tiff&pixelType=F32&compression=LZW&interpolation=RSP_BilinearInterpolation&noData=-9999&f=image",l-m,t-w-m,l+w+m,t+m),0,0);
    if(b.length<8||b[0]!='I'||b[1]!='I') throw new IOException("Not a picture"); // errors come as text with status 200
    Map<Integer,long[]> d=new HashMap<>(); int o=(int)le(b,4,4),n=(int)le(b,o,2); for(int i=0;i<n;i++){ int p=o+2+12*i; long[] v=field(b,p+2,4); if(v!=null) d.put((int)le(b,p,2),v); }
    if(d.get(256)[0]!=N||d.get(257)[0]!=N||d.get(258)[0]!=32||!d.containsKey(322)) throw new IOException("Unexpected picture");
    int tw=(int)d.get(322)[0],th=(int)d.get(323)[0],across=(N+tw-1)/tw; long[] at=d.get(324),len=d.get(325); float[] h=new float[N*N]; Arrays.fill(h,NONE);
    for(int k=0;k<at.length;k++){ float[] q=floats(Arrays.copyOfRange(b,(int)at[k],(int)(at[k]+len[k])),(int)d.get(259)[0],tw*th); int X=k%across*tw,Y=k/across*th; for(int j=0;j<th&&Y+j<N;j++) for(int i=0;i<tw&&X+i<N;i++){ float v=q[j*tw+i]; if(v>-1000&&v<9000) h[(Y+j)*N+X+i]=v; } }
    return h; }

  /* ---- Canada: one file for each 500 km square of the EPSG:3979 grid, holding the same heights at 1, 2, 4, 8... metres in blocks of 512 ---- */
  static final String MOSAIC="https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/";
  static final int SIDE=500000,B=512; // files are named column_row: 6_2 has its top left corner at the centre of the grid, columns count east and rows north
  /** NAD83 longitude and latitude to metres on Canada's Lambert grid (49 and 77 degrees, centred on 95 W, 49 N). */
  static double[] lambert(double lon,double lat){ double r=LA*F*Math.pow(ts(lat),NN),t=NN*(lon+95)*RAD; return new double[]{r*Math.sin(t),R0-r*Math.cos(t)}; }
  private static double ts(double lat){ double e=Math.sqrt(E2),s=e*Math.sin(lat*RAD); return Math.tan(Math.PI/4-lat*RAD/2)/Math.pow((1-s)/(1+s),e/2); }
  private static double ms(double lat){ double s=Math.sin(lat*RAD); return Math.cos(lat*RAD)/Math.sqrt(1-E2*s*s); }
  private static final double LA=A,NN=Math.log(ms(49)/ms(77))/Math.log(ts(49)/ts(77)),F=ms(49)/(NN*Math.pow(ts(49),NN)),R0=LA*F*Math.pow(ts(49),NN);

  private float[] canada(int z,int x,int y) throws IOException { double n=1<<z,mid=Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/n))),px=W/n/256*Math.cos(mid);
    int lv=0; while(lv<5&&(2<<lv)<=px*1.7) lv++; int step=1<<lv; // the coarsest copy that still suits this zoom, which keeps the downloads small
    float[] h=new float[N*N]; boolean any=false; View s=new View(lv);
    for(int j=0;j<N;j++){ double lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+(j-.5)/256)/n)))/RAD;
      for(int i=0;i<N;i++){ double[] p=lambert((x+(i-.5)/256)/n*360-180,lat); double u=p[0]/step-.5,v=-p[1]/step-.5; int X=(int)Math.floor(u),Y=(int)Math.floor(v); double fx=u-X,fy=v-Y;
        double q=(s.at(X,Y)*(1-fx)+s.at(X+1,Y)*fx)*(1-fy)+(s.at(X,Y+1)*(1-fx)+s.at(X+1,Y+1)*fx)*fy; h[j*N+i]=(float)q; any|=q==q; } } // one unknown corner makes the pixel unknown
    return any?h:null; }
  /** The whole grid at one level as if it were a single picture, counted from the grid's centre. */
  private final class View { final int lv,side; final Map<Long,float[]> got=new HashMap<>(); long key=Long.MIN_VALUE; float[] f; View(int l){ lv=l; side=SIDE>>l; }
    float at(int X,int Y) throws IOException { int c=Math.floorDiv(X,side),r=Math.floorDiv(Y,side),i=X-c*side,j=Y-r*side; long k=((c*1024L+i/B)<<32)+r*1024L+j/B;
      if(k!=key){ f=got.get(k); if(f==null) got.put(k,f=block(lv,c,r,i/B,j/B)); key=k; }
      if(f.length==0) return NONE; float v=f[j%B*B+i%B]; return v>-1000&&v<9000?v:NONE; } }

  private static final float[] EMPTY=new float[0];
  /** The last few blocks and pieces of index. Tiles next to each other share them, and ask for them at the same moment. */
  private final Map<String,FutureTask<Object>> kept=new LinkedHashMap<String,FutureTask<Object>>(16,.75f,true);
  private Object keep(String k,Callable<Object> c) throws IOException { FutureTask<Object> t; boolean mine=false;
    synchronized(kept){ t=kept.get(k); if(t==null){ kept.put(k,t=new FutureTask<>(c)); mine=true; Iterator<String> i=kept.keySet().iterator(); while(kept.size()>24){ i.next(); i.remove(); } } }
    if(mine) t.run();
    try{ return t.get(); }catch(Exception e){ synchronized(kept){ if(kept.get(k)==t) kept.remove(k); } Throwable w=e instanceof ExecutionException?e.getCause():e; throw w instanceof IOException?(IOException)w:new IOException(w); } }

  private float[] block(final int lv,int c,int r,final int bx,final int by) throws IOException { final String f=MOSAIC+(c+6)+"_"+(2-r)+"-mosaic-1m-dtm.tif";
    final long[] d=index(f)[lv]; if(d==null) return EMPTY;
    return (float[])keep(f+lv+"/"+bx+"/"+by,new Callable<Object>(){ public Object call() throws IOException { long k=by*d[0]+bx,len=entry(f,d[3],(int)d[4],k); if(len==0) return EMPTY; // nothing surveyed in this block
      return floats(web.get(f,entry(f,d[1],(int)d[2],k),(int)len),5,B*B); }}); }
  /** One number out of a long list in the file. The numbers around it are fetched with it, because the next block needs those. */
  private long entry(final String f,long at,int size,long k) throws IOException { final int page=16384; final long from=at+k*size/page*page; byte[] b=(byte[])keep(f+"@"+from,new Callable<Object>(){ public Object call() throws IOException { return web.get(f,from,page); }}); return le(b,(int)(at+k*size-from),size); }

  private final ConcurrentHashMap<String,long[][]> files=new ConcurrentHashMap<>();
  /** For each level: blocks across, then where the list of block positions starts and how wide its numbers are, then the same for block lengths. */
  private long[][] index(String f) throws IOException { long[][] o=files.get(f); if(o!=null) return o; o=new long[6][]; byte[] b;
    try{ b=web.get(f,0,16384); }catch(FileNotFoundException e){ files.put(f,o); return o; } // a square with no lidar at all
    if(b[0]!='I'||le(b,2,2)!=43) throw new IOException("Unexpected heights file");
    for(long at=le(b,8,8);at>0&&at<b.length-512;){ int n=(int)le(b,(int)at,8),p=(int)at+8; long w=0,zip=0,bits=0; long[] d=new long[5];
      for(int i=0;i<n;i++,p+=20){ int g=(int)le(b,p,2),s=size((int)le(b,p+2,2)); long v=le(b,p+12,s); if(g==256) w=v; if(g==258) bits=v; if(g==259) zip=v; if(g==324){ d[1]=le(b,p+12,8); d[2]=s; } if(g==325){ d[3]=le(b,p+12,8); d[4]=s; } }
      for(int l=0;l<6;l++) if(w==SIDE>>l&&zip==5&&bits==32){ d[0]=(w+B-1)/B; o[l]=d; } at=le(b,p,8); }
    if(o[0]==null) throw new IOException("Unexpected heights file"); files.put(f,o); return o; }

  /* ---- reading TIFF ---- */
  private static int size(int type){ return type==3?2:type==4?4:type==16||type==12?8:1; }
  static long le(byte[] b,int p,int n){ long v=0; for(int i=n-1;i>=0;i--) v=v<<8|b[p+i]&255; return v; }
  /** The whole numbers of one field, starting at its type. */
  private static long[] field(byte[] b,int p,int w){ int t=(int)le(b,p,2),n=(int)le(b,p+2,w),s=size(t); if(t!=3&&t!=4) return null; int at=p+2+w; if((long)n*s>w) at=(int)le(b,at,w); long[] o=new long[n]; for(int i=0;i<n;i++) o[i]=le(b,at+i*s,s); return o; }
  static float[] floats(byte[] b,int packing,int n) throws IOException { byte[] r=packing==1?b:packing==5?lzw(b,n*4):null; if(r==null||r.length<n*4) throw new IOException("Unexpected heights file"); float[] f=new float[n]; for(int i=0;i<n;i++) f[i]=Float.intBitsToFloat((int)le(r,i*4,4)); return f; }
  static byte[] lzw(byte[] b,int n) throws IOException { byte[] o=new byte[n]; int[] at=new int[4097],len=new int[4097]; int next=258,bits=9,old=-1,w=0,have=0,buf=0; // each code is a run already written to o
    for(int p=0;w<n;){ while(have<bits){ if(p>=b.length) throw new IOException("Heights cut short"); buf=buf<<8|b[p++]&255; have+=8; } int c=buf>>>(have-bits)&((1<<bits)-1); have-=bits; buf&=(1<<have)-1;
      if(c==257) break; if(c==256){ next=258; bits=9; old=-1; continue; }
      int s=w; if(c<256) o[w++]=(byte)c; else { if(c>next||c==next&&old<0||c<258) throw new IOException("Damaged heights"); int a=c<next?at[c]:at[4096],l=c<next?len[c]:len[4096]+1; for(int i=0;i<l&&w<n;i++) o[w++]=o[a+i]; }
      if(old>=0&&next<4096){ at[next]=at[4096]; len[next]=len[4096]+1; next++; } // the last run plus the byte after it, which is where this one starts
      at[4096]=s; len[4096]=w-s; old=c; if(next>=(1<<bits)-1&&bits<12) bits++; }
    return o; }

  /* ---- writing PNG ---- */
  private static byte[] png(byte[] raw){ int S=N*3; byte[] l=new byte[(S+1)*N]; int o=0; // each byte is stored as its difference from the one above and beside it
    for(int j=0;j<N;j++){ l[o++]=4; for(int i=0;i<S;i++){ int p=j*S+i,a=i<3?0:raw[p-3]&255,b=j==0?0:raw[p-S]&255,c=i<3||j==0?0:raw[p-S-3]&255,q=a+b-c,x=Math.abs(q-a),y=Math.abs(q-b),z=Math.abs(q-c); l[o++]=(byte)(raw[p]-(x<=y&&x<=z?a:y<=z?b:c)); } }
    Deflater d=new Deflater(7); d.setInput(l); d.finish(); ByteArrayOutputStream z=new ByteArrayOutputStream(); byte[] t=new byte[16384]; while(!d.finished()) z.write(t,0,d.deflate(t)); d.end();
    ByteArrayOutputStream f=new ByteArrayOutputStream(); f.write(new byte[]{(byte)137,80,78,71,13,10,26,10},0,8); chunk(f,"IHDR",new byte[]{0,0,N>>8,(byte)N,0,0,N>>8,(byte)N,8,2,0,0,0}); chunk(f,"IDAT",z.toByteArray()); chunk(f,"IEND",new byte[0]); return f.toByteArray(); }
  private static void chunk(ByteArrayOutputStream f,String n,byte[] b){ byte[] t={(byte)n.charAt(0),(byte)n.charAt(1),(byte)n.charAt(2),(byte)n.charAt(3)}; CRC32 c=new CRC32(); c.update(t); c.update(b); be(f,b.length); f.write(t,0,4); f.write(b,0,b.length); be(f,(int)c.getValue()); }
  private static void be(ByteArrayOutputStream f,int v){ f.write(v>>>24); f.write(v>>>16); f.write(v>>>8); f.write(v); }
}
