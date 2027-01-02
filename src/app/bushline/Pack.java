package app.bushline;
import android.content.Context;
import java.io.*; import java.nio.ByteBuffer; import java.nio.channels.FileChannel; import java.util.*; import java.util.concurrent.ConcurrentSkipListMap; import java.util.zip.GZIPInputStream;

/** Trail regions the person has downloaded: one .blp file each. Squares are read straight from the file, so nothing is unpacked. */
final class Pack {
  private static Pack me; final File dir; private final ConcurrentSkipListMap<String,R> regs=new ConcurrentSkipListMap<>(); private volatile int turn;
  static synchronized Pack get(Context c){ if(me==null) me=new Pack(c.getApplicationContext()); return me; }
  private Pack(Context c){ dir=new File(c.getFilesDir(),"trails"); dir.mkdirs(); File[] l=dir.listFiles();
    if(l!=null) for(File f:l) if(f.getName().endsWith(".blp")) try{ R r=new R(f); regs.put(r.id,r); }catch(Exception e){} }

  static final class R { final String id,head; final File f; final FileChannel ch; final long base,no; final int nl; final org.json.JSONObject cells;
    R(File f) throws Exception { this.f=f; ch=new FileInputStream(f).getChannel();
      try{ ByteBuffer b=read(0,8); if(b.getInt()!=0x424C5033) throw new IOException("not a trail region"); int n=b.getInt(); if(n<=0||n>50000000||n>ch.size()) throw new IOException("damaged");
        head=new String(all(new GZIPInputStream(new ByteArrayInputStream(read(8,n).array()))),"UTF-8"); org.json.JSONObject h=new org.json.JSONObject(head); id=h.getString("id"); if(!id.matches("[a-z0-9-]{1,40}")) throw new IOException("bad name");
        cells=h.getJSONObject("cells"); base=8+n; no=base+h.getJSONArray("names").getLong(0); nl=h.getJSONArray("names").getInt(1); if(no+nl!=ch.size()) throw new IOException("incomplete"); }
      catch(Exception e){ ch.close(); throw e; } }
    ByteBuffer read(long at,int n) throws IOException { ByteBuffer b=ByteBuffer.allocate(n); while(b.hasRemaining()){ int k=ch.read(b,at+b.position()); if(k<0) throw new EOFException(); } b.flip(); return b; }
    /** The names in this region, unpacked. Kept between searches while memory allows, because unpacking is most of the work. */
    private java.lang.ref.SoftReference<byte[]> kept; byte[] held(){ java.lang.ref.SoftReference<byte[]> k=kept; return k==null?null:k.get(); }
    synchronized byte[] names(boolean keep) throws IOException { byte[] t=held(); if(t==null){ t=all(new GZIPInputStream(new ByteArrayInputStream(read(no,nl).array()),65536)); if(keep) kept=new java.lang.ref.SoftReference<>(t); } return t; } }

  static byte[] all(InputStream i) throws IOException { ByteArrayOutputStream o=new ByteArrayOutputStream(); byte[] b=new byte[16384]; int n; while((n=i.read(b))>0) o.write(b,0,n); return o.toByteArray(); }
  Set<String> ids(){ return new HashSet<>(regs.keySet()); }
  byte[] headers() throws IOException { StringBuilder s=new StringBuilder("["); for(R r:regs.values()){ if(s.length()>1) s.append(','); s.append("{\"bytes\":").append(r.f.length()).append(',').append(r.head.substring(1)); } return s.append(']').toString().getBytes("UTF-8"); }
  /** Everything known about one square: the person's own saved copy first, then each region that touches it. */
  byte[] cell(String id,InputStream saved) throws Exception { ByteArrayOutputStream o=new ByteArrayOutputStream(); o.write('['); boolean any=false;
    if(saved!=null){ o.write("{\"id\":\"\",\"c\":".getBytes()); o.write(all(saved)); o.write('}'); any=true; }
    for(R r:regs.values()){ org.json.JSONArray a=r.cells.optJSONArray(id); if(a==null) continue; if(any) o.write(','); any=true;
      o.write(("{\"id\":\""+r.id+"\",\"c\":").getBytes()); o.write(all(new GZIPInputStream(new ByteArrayInputStream(r.read(r.base+a.getLong(0),a.getInt(1)).array())))); o.write('}'); }
    if(!any) return null; o.write(']'); return o.toByteArray(); }
  /** Checks a finished file before it replaces the old one, so a bad download never costs a working region. */
  synchronized String install(File part) throws Exception { R t=new R(part); String id=t.id; t.ch.close(); File f=new File(dir,id+".blp"); R old=regs.remove(id); if(old!=null) old.ch.close();
    if(!part.renameTo(f)) throw new IOException("could not save"); regs.put(id,new R(f)); return id; }
  synchronized void remove(String id) throws IOException { R r=regs.remove(id); if(r!=null){ r.ch.close(); r.f.delete(); } }
  private boolean room(){ long n=0; for(R r:regs.values()){ byte[] t=r.held(); if(t!=null) n+=t.length; } return n<Runtime.getRuntime().maxMemory()/8; }
  /** Reads through every name in the downloaded regions and keeps the closest fits. A newer search stops an older one.
      kinds and regions are lists split by commas, and has is a pattern the name must hold. Empty means any. With no words, the nearest come first. */
  String find(String q,double lon,double lat,String kinds,String has,String regions,int max){ final int t=++turn; final boolean near=q.isEmpty(); final java.util.regex.Pattern re=has.isEmpty()?null:java.util.regex.Pattern.compile(has); final String ks=","+kinds+",",gs=","+regions+","; List<Object[]> hits=new ArrayList<>(); double k=Math.cos(Math.toRadians(lat)); Match m=new Match(q);
    Comparator<Object[]> by=new Comparator<Object[]>(){ public int compare(Object[] a,Object[] b){ return Double.compare((Double)a[0],(Double)b[0]); }};
    for(R g:regs.values()) if(regions.isEmpty()||gs.contains(","+g.id+",")) try{ if(t!=turn) return "[]"; byte[] b=g.names(room()); int n=0;
      /* A line is: folded name, name, kind, lon, lat. Only the lines that could fit are made into text. */
      for(int at=0,end;at<b.length;at=end+1){ if((++n&4095)==0&&t!=turn) return "[]";
        int a=0,f=0,i=at; for(boolean gap=true;i<b.length&&b[i]!='\t';i++){ int v=Match.bit(b[i]); if(v!=0){ a|=v; if(gap) f|=v; } gap=v==0; }
        end=i; while(end<b.length&&b[end]!='\n') end++; if(!near&&!m.may(a,f)) continue;
        if(kinds.length()>0){ int u=i+1; while(u<end&&b[u]!='\t') u++; int v=++u; while(v<end&&b[v]!='\t') v++; if(u>=end||!ks.contains(","+new String(b,u,v-u,"UTF-8")+",")) continue; }
        String s=new String(b,at,i-at,"UTF-8"); int c=near?0:m.cost(s); if(c<0||re!=null&&!re.matcher(s).find()) continue;
        String[] p=new String(b,at,end-at,"UTF-8").split("\t"); if(p.length<5) continue; double x=Integer.parseInt(p[3])/1e5,y=Integer.parseInt(p[4])/1e5;
        double d=Math.hypot((x-lon)*k,y-lat)*111.2;
        hits.add(new Object[]{near?d:c+Match.far(d),p}); if(hits.size()>2000){ Collections.sort(hits,by); hits.subList(max,hits.size()).clear(); } }
    }catch(IOException e){}
    Collections.sort(hits,by); org.json.JSONArray o=new org.json.JSONArray();
    for(Object[] h:hits.subList(0,Math.min(max,hits.size()))){ String[] p=(String[])h[1]; o.put(new org.json.JSONArray().put(p[1]).put(p[2]).put(Integer.parseInt(p[3])).put(Integer.parseInt(p[4]))); }
    return o.toString(); }
}
