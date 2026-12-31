package app.bushline;
import java.io.*; import java.nio.*; import java.nio.channels.FileChannel; import java.util.*; import java.util.zip.GZIPInputStream;

/** Reads single tiles straight out of a PMTiles 3 file (docs.protomaps.com/pmtiles). Plain Java, so test/MapCheck.java can run it without Android. */
final class Pm {
  final FileChannel ch; final int min,max; private final long leaf,data; private final boolean gzDir,gzTile; private final D root;
  /** Zoom 12 squares that lie wholly inside the region: row -> first,last,first,last... Anything else is only half drawn here. */
  final Map<Integer,int[]> rows=new HashMap<>();
  private static final class D { final long[] id,off; final int[] run,len; D(int n){ id=new long[n]; off=new long[n]; run=new int[n]; len=new int[n]; } }
  private final LinkedHashMap<Long,D> seen=new LinkedHashMap<Long,D>(32,.75f,true){ protected boolean removeEldestEntry(Map.Entry<Long,D> e){ return size()>24; } };
  final String meta;

  Pm(File f) throws IOException { ch=new FileInputStream(f).getChannel(); boolean ok=false;
    try{ ByteBuffer h=read(0,127).order(ByteOrder.LITTLE_ENDIAN); byte[] m=new byte[7]; h.get(m); if(!new String(m,"US-ASCII").equals("PMTiles")||h.get(7)!=3) throw new IOException("not a background map");
      if(h.get(99)!=1||h.get(97)<1||h.get(97)>2||h.get(98)<1||h.get(98)>2) throw new IOException("unknown kind of map");
      for(int i=8;i<72;i+=16){ long o=h.getLong(i),n=h.getLong(i+8); if(o<0||n<0||n>ch.size()-o) throw new IOException("incomplete"); }
      gzDir=h.get(97)==2; gzTile=h.get(98)==2; min=h.get(100); max=h.get(101); leaf=h.getLong(40); data=h.getLong(56);
      root=dir(h.getLong(8),small(h.getLong(16))); meta=new String(body(h.getLong(24),small(h.getLong(32)),gzDir),"UTF-8"); ok=true; }
    finally{ if(!ok) ch.close(); } }
  private static int small(long n) throws IOException { if(n<0||n>50000000) throw new IOException("damaged"); return (int)n; }
  private ByteBuffer read(long at,int n) throws IOException { ByteBuffer b=ByteBuffer.allocate(n); while(b.hasRemaining()){ int k=ch.read(b,at+b.position()); if(k<0) throw new EOFException(); } b.flip(); return b; }
  private byte[] body(long at,int n,boolean gz) throws IOException { byte[] b=read(at,n).array(); if(!gz) return b;
    GZIPInputStream i=new GZIPInputStream(new ByteArrayInputStream(b),8192); ByteArrayOutputStream o=new ByteArrayOutputStream(n*3); byte[] c=new byte[16384]; int k; while((k=i.read(c))>0) o.write(c,0,k); return o.toByteArray(); }
  private static long num(ByteBuffer b) throws IOException { long v=0; for(int s=0;s<64;s+=7){ byte c=b.get(); v|=(long)(c&127)<<s; if(c>=0) return v; } throw new IOException("damaged"); }
  private D dir(long at,int n) throws IOException { try{ ByteBuffer b=ByteBuffer.wrap(body(at,n,gzDir)); long c=num(b); if(c<0||c>b.limit()) throw new IOException("damaged"); D d=new D((int)c); long id=0;
      for(int i=0;i<c;i++) d.id[i]=id+=num(b); for(int i=0;i<c;i++) d.run[i]=(int)num(b); for(int i=0;i<c;i++) d.len[i]=small(num(b));
      for(int i=0;i<c;i++){ long o=num(b); d.off[i]=o==0&&i>0?d.off[i-1]+d.len[i-1]:o-1; } return d; }
    catch(BufferUnderflowException e){ throw new IOException("damaged"); } }
  /** Tiles are numbered zoom by zoom along a Hilbert curve. */
  static long id(int z,int x,int y){ long d=((1L<<(2*z))-1)/3; for(int s=z-1;s>=0;s--){ int n=1<<s,a=(x&n)!=0?1:0,b=(y&n)!=0?1:0; d+=((3L*a)^b)<<(2*s);
      if(b==0){ if(a==1){ x=n-1-(x&(n-1)); y=n-1-(y&(n-1)); } int t=x; x=y; y=t; } } return d; }
  /** Null when the file has nothing for that tile. */
  byte[] tile(int z,int x,int y) throws IOException { if(z<min||z>max) return null; long t=id(z,x,y); D d=root;
    for(int depth=0;depth<4;depth++){ int i=Arrays.binarySearch(d.id,t); if(i<0) i=-i-2; if(i<0) return null;
      if(d.run[i]>0) return t-d.id[i]<d.run[i]?body(data+d.off[i],d.len[i],gzTile):null;
      long at=leaf+d.off[i]; D n; synchronized(seen){ n=seen.get(at); } if(n==null){ n=dir(at,d.len[i]); synchronized(seen){ seen.put(at,n); } } d=n; }
    return null; }
  /** Whether everything on this tile lies inside the region, so a blank there means nothing is mapped. */
  boolean whole(int z,int x,int y){ int s=12-z,x0=s>0?x<<s:x>>-s,x1=s>0?((x+1)<<s)-1:x0,y0=s>0?y<<s:y>>-s,y1=s>0?((y+1)<<s)-1:y0;
    for(int r=y0;r<=y1;r++){ int[] a=rows.get(r); boolean in=false; if(a!=null) for(int i=0;i+1<a.length&&!in;i+=2) in=x0>=a[i]&&x1<=a[i+1]; if(!in) return false; } return true; }
}
