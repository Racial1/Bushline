package app.bushline;
import android.content.Context; import java.io.*; import java.util.*; import java.util.concurrent.ConcurrentSkipListMap; import org.json.*;

/** Background maps for whole regions: one .pmtiles file each, read in place. packer/build_map.py makes them and adds the "bushline" part to their notes. */
final class Maps {
  private static Maps me; final File dir; private final ConcurrentSkipListMap<String,M> all=new ConcurrentSkipListMap<>();
  static synchronized Maps get(Context c){ if(me==null) me=new Maps(c.getApplicationContext()); return me; }
  private Maps(Context c){ dir=new File(c.getFilesDir(),"maps"); dir.mkdirs(); File[] l=dir.listFiles();
    if(l!=null) for(File f:l) if(f.getName().endsWith(".pmtiles")) try{ M m=new M(f); all.put(m.id,m); }catch(Exception e){} }

  private static final class M { final String id,head; final File f; final Pm pm;
    M(File f) throws Exception { this.f=f; pm=new Pm(f); try{ JSONObject h=new JSONObject(pm.meta).getJSONObject("bushline"); head=h.toString(); id=h.getString("id"); if(!ok(id)) throw new IOException("bad name");
        JSONObject r=h.getJSONObject("rows"); for(Iterator<String> i=r.keys();i.hasNext();){ String k=i.next(); JSONArray a=r.getJSONArray(k); int[] v=new int[a.length()]; for(int j=0;j<v.length;j++) v[j]=a.getInt(j); pm.rows.put(Integer.parseInt(k),v); } }
      catch(Exception e){ pm.ch.close(); throw e; } } }
  static boolean ok(String id){ return id.matches("[a-z0-9-]{1,40}"); }
  static final class Hit { final byte[] b; final boolean whole; Hit(byte[] b,boolean w){ this.b=b; whole=w; } }
  /** Whole tiles need nothing else. On a region's edge the file only has its own side, so that one is a stand-in for when the internet can't help. */
  Hit tile(int z,int x,int y){ Hit h=null; for(M m:all.values()) try{ byte[] b=m.pm.tile(z,x,y); if(m.pm.whole(z,x,y)) return new Hit(b==null?new byte[0]:b,true); if(b!=null&&(h==null||b.length>h.b.length)) h=new Hit(b,false); }catch(Exception e){} return h; }
  /** The maps on this phone, and how much of each unfinished download is here. */
  String list() throws JSONException { StringBuilder s=new StringBuilder("{\"maps\":["); String c=""; for(M m:all.values()){ s.append(c).append("{\"bytes\":").append(m.f.length()).append(',').append(m.head.substring(1)); c=","; }
    JSONObject p=new JSONObject(); File[] l=dir.listFiles(); if(l!=null) for(File f:l) if(f.getName().endsWith(".part")) p.put(f.getName().split("\\.")[0],new JSONObject().put("n",f.length()).put("sha",f.getName().split("\\.")[1])); return s.append("],\"parts\":").append(p).append('}').toString(); }
  /** Where a download waits. Leftovers of an older version of the same map go, because they can never be finished. */
  File part(String id,String sha){ File p=new File(dir,id+"."+sha.substring(0,16)+".part"); drop(id,p); return p; }
  private void drop(String id,File keep){ File[] l=dir.listFiles(); if(l!=null) for(File f:l) if(f.getName().startsWith(id+".")&&f.getName().endsWith(".part")&&!f.equals(keep)) f.delete(); }
  /** Checks a finished file before it replaces the old one. */
  synchronized void install(File part,String want) throws Exception { try{ M t=new M(part); t.pm.ch.close(); if(!t.id.equals(want)) throw new IOException("That is the map of another region"); }catch(java.nio.channels.ClosedByInterruptException e){ throw new IOException("Stopped"); }catch(Exception e){ part.delete(); throw e; } // interrupted only means the app was closed: the file is fine
    File f=new File(dir,want+".pmtiles"); if(!part.renameTo(f)) throw new IOException("Could not save the map"); M old=all.put(want,new M(f)); if(old!=null) old.pm.ch.close(); }
  synchronized void remove(String id) throws IOException { drop(id,null); M m=all.remove(id); if(m!=null){ m.pm.ch.close(); m.f.delete(); } }
}
