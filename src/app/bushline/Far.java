package app.bushline;
import android.content.Context; import java.io.*; import java.util.*; import java.util.zip.GZIPInputStream; import org.json.*;

/** Trails of regions that aren't on the phone, for the car's screen: one square at a time out of the region files on Bushline's own website, the way the website itself reads them.
    What was read stays in the phone's cache for a while, so a stretch without signal doesn't empty the map. */
final class Far {
  static final String[] SITES={"https://racial1.github.io/Bushline/","https://racial1.github.io/bushline-regions/"}; // one GitHub site can't hold every region (web/build.py)
  private static final long DAY=86400000L, KEEP=30*DAY, ROOM=80L<<20; private static final int BIG=8<<20;
  private static Far me; static synchronized Far get(Context c){ if(me==null) me=new Far(c.getApplicationContext()); return me; }
  private final Context c; private final File dir; private final Map<String,JSONObject> regs=new LinkedHashMap<>(); private long at, tried; private int kept;
  private Far(Context c){ this.c=c; dir=new File(c.getCacheDir(),"far"); dir.mkdirs(); tidy(); }

  /** The newest list of regions. An old one is better than none, and a server that fails isn't asked again for a minute. */
  private synchronized Map<String,JSONObject> list(boolean again) throws Exception { File f=new File(dir,"list"); long now=System.currentTimeMillis();
    if(regs.isEmpty()&&f.exists()) try{ take(new JSONArray(text(f))); at=f.lastModified(); }catch(JSONException e){ f.delete(); }
    if((regs.isEmpty()||again||now-at>DAY||at>now)&&now-tried>60000&&Net.online(c)){ tried=now; Map<String,JSONObject> m=new LinkedHashMap<>(); boolean all=true;
      for(String s:SITES) try{ JSONArray a=new JSONArray(new String(Net.get(s+"packs.json",20000,BIG),"UTF-8"));
        for(int i=0;i<a.length();i++){ JSONObject o=a.getJSONObject(i); String id=o.getString("id"),n=o.getString("file"); if(!id.matches("[a-z0-9-]{1,40}")||!n.matches("[\\w.-]{1,90}")||!o.getString("date").matches("\\d{4}-\\d\\d-\\d\\d")) continue;
          JSONObject b=m.get(id); if(b!=null&&b.getString("date").compareTo(o.getString("date"))>=0) continue; o.put("url",s+"trails/"+n); m.put(id,o); } }catch(Exception e){ all=false; }
      if(!m.isEmpty()&&(all||regs.isEmpty())){ JSONArray a=new JSONArray(); for(JSONObject o:m.values()) a.put(o); regs.clear(); regs.putAll(m); at=all?now:now-DAY+600000; write(f,a.toString().getBytes("UTF-8")); f.setLastModified(at); } }
    return new LinkedHashMap<>(regs); }
  private void take(JSONArray a) throws JSONException { regs.clear(); for(int i=0;i<a.length();i++){ JSONObject o=a.getJSONObject(i); regs.put(o.getString("id"),o); } }

  private File file(JSONObject r,String id) throws JSONException { return new File(dir,"r."+r.getString("id")+"."+id+"."+r.getString("date")); }
  private File own(String id){ return new File(dir,"o."+id); }
  static boolean square(String id){ return id.matches("-?\\d{1,3}_-?\\d{1,3}"); }

  /** The regions the phone doesn't have. Without a connection only the squares that were read before count. own: squares from the trail server, for places no region covers. */
  byte[] regions() throws Exception { boolean on=Net.online(c); Set<String> here=Pack.get(c).ids(); Map<String,Set<String>> held=new HashMap<>(); JSONArray a=new JSONArray(),o=new JSONArray(); String[] l=dir.list();
    if(l!=null) for(String n:l){ String[] p=n.split("\\."); if(p[0].equals("o")&&p.length==2) o.put(p[1]); else if(p[0].equals("r")&&p.length==4){ String k=p[1]+"."+p[3]; if(!held.containsKey(k)) held.put(k,new HashSet<String>()); held.get(k).add(p[2]); } }
    for(JSONObject r:list(false).values()){ String id=r.getString("id"); if(here.contains(id)) continue; JSONObject cells=r.getJSONObject("cells");
      if(!on){ Set<String> h=held.get(id+"."+r.getString("date")); if(h==null) continue; JSONObject some=new JSONObject(); for(String k:h) if(cells.has(k)) some.put(k,cells.get(k)); cells=some; }
      JSONObject t=new JSONObject(); for(String k:new String[]{"id","name","country","date","who","ways","bbox","missing"}) if(r.has(k)) t.put(k,r.get(k)); a.put(t.put("bytes",0).put("web",1).put("cells",cells)); }
    return new JSONObject().put("on",on).put("regs",a).put("own",o).toString().getBytes("UTF-8"); }

  /** One square, in the form Pack.cell() gives it. Empty if nothing is known there; an error if it can't be had now. */
  byte[] cell(String id) throws Exception { if(!square(id)) throw new IOException("Not a square"); Set<String> here=Pack.get(c).ids(); ByteArrayOutputStream o=new ByteArrayOutputStream(); o.write('['); boolean any=false;
    File f=own(id); if(f.exists()){ o.write("{\"id\":\"\",\"c\":".getBytes()); o.write(bytes(f)); o.write('}'); any=true; }
    for(String k:list(false).keySet()){ if(here.contains(k)) continue; byte[] b=part(k,id); if(b==null) continue; if(any) o.write(','); any=true; o.write(("{\"id\":\""+k+"\",\"c\":").getBytes()); o.write(Pack.all(new GZIPInputStream(new ByteArrayInputStream(b)))); o.write('}'); }
    o.write(']'); return o.toByteArray(); }
  private byte[] part(String reg,String id) throws Exception { for(int n=0;;n++){ JSONObject r=list(false).get(reg); JSONArray a=r==null?null:r.getJSONObject("cells").optJSONArray(id); if(a==null) return null;
      File f=file(r,id); if(f.exists()){ f.setLastModified(System.currentTimeMillis()); return bytes(f); } int len=a.getInt(1); if(len<=0||len>BIG) return null;
      try{ byte[] b=Net.part(r.getString("url"),r.getLong("base")+a.getLong(0),len); write(f,b); if(++kept%60==0) tidy(); return b; }
      catch(Net.Http e){ /* Regions are rebuilt every week, under a new file name. */ if(n>0||e.code!=404) throw e; list(true); } } }

  /** A square the page fetched from the trail server itself. */
  void keep(String id,String json) throws IOException { if(square(id)&&json.length()<BIG) write(own(id),json.getBytes("UTF-8")); }

  /** Forgets what wasn't used for a month, and the oldest when there is too much. */
  private synchronized void tidy(){ File[] l=dir.listFiles(); if(l==null) return; final Map<File,Long> t=new HashMap<>(); for(File f:l) t.put(f,f.lastModified()); Arrays.sort(l,new Comparator<File>(){ public int compare(File a,File b){ return Long.compare(t.get(b),t.get(a)); }});
    long n=0,now=System.currentTimeMillis(); for(File f:l){ n+=f.length(); if(!f.getName().equals("list")&&(n>ROOM||now-t.get(f)>KEEP)) f.delete(); } }
  private static byte[] bytes(File f) throws IOException { InputStream i=new FileInputStream(f); try{ return Pack.all(i); }finally{ i.close(); } }
  private static String text(File f) throws IOException { return new String(bytes(f),"UTF-8"); }
  private static void write(File f,byte[] b) throws IOException { File t=File.createTempFile("new",null,f.getParentFile()); try{ FileOutputStream o=new FileOutputStream(t); try{ o.write(b); }finally{ o.close(); } if(!t.renameTo(f)) throw new IOException("could not save"); }finally{ t.delete(); } }
}
