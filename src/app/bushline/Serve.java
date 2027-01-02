package app.bushline;
import android.content.Context; import android.net.Uri; import android.webkit.*;
import java.io.*; import java.util.*; import java.util.concurrent.*;
/** Answers what the app's page asks for under https://bushline.local: its own files, map tiles, trails and saved things. The phone's screen and the car's each have one. */
class Serve {
  final Context c; final Store db; final ExecutorService net; final Map<Integer,byte[]> results;
  Serve(Context c,Store db,ExecutorService net,Map<Integer,byte[]> results){ this.c=c; this.db=db; this.net=net; this.results=results; }
  static WebResourceResponse resp(int code,String mime,InputStream in){
    Map<String,String> h=new HashMap<>(); h.put("Cache-Control","no-store");
    return new WebResourceResponse(mime,mime.startsWith("text")||mime.contains("json")||mime.contains("javascript")?"utf-8":null,code,code==200?"OK":"Unavailable",h,in); }
  static WebResourceResponse resp(int code,String mime,byte[] b){ return resp(code,mime,new ByteArrayInputStream(b)); }

  /** The background map, and what stands in for a map that isn't loading, have threads of their own, so that one server that hangs can't hold up the others. */
  static final ExecutorService tiles=Executors.newFixedThreadPool(8), vector=Executors.newFixedThreadPool(4), pics=Executors.newFixedThreadPool(4), slow=Executors.newFixedThreadPool(2), sharp=Executors.newFixedThreadPool(4), far=Executors.newFixedThreadPool(4), drawn=Executors.newFixedThreadPool(4);
  /** A tile still on its way from the internet. The page's requests share a few threads, so waiting inside serve() would also hold up trails and maps that are already on the phone. */
  static class Coming extends InputStream { final Future<byte[]> f; final byte[] spare; InputStream i;
    /** The spare is what a downloaded map has of a tile on its edge. It is shown if the internet can't deliver within a few seconds. */
    Coming(Future<byte[]> f,byte[] spare){ this.f=f; this.spare=spare; }
    InputStream in() throws IOException { if(i==null) try{ i=new ByteArrayInputStream(f.get(spare==null?45:4,TimeUnit.SECONDS)); }catch(Exception e){ if(spare!=null) return i=new ByteArrayInputStream(spare); f.cancel(false); throw new IOException("Tile not loaded"); } return i; }
    public int read() throws IOException { return in().read(); }
    public int read(byte[] b,int o,int n) throws IOException { return in().read(b,o,n); }
    public int available(){ return 0; }
    public void close(){ f.cancel(false); } }

  WebResourceResponse serve(Uri u) throws Exception {
    if("blob".equals(u.getScheme())||"data".equals(u.getScheme())) return null;
    if(!"bushline.local".equals(u.getHost())) return resp(403,"text/plain",new byte[0]);
    List<String> p=u.getPathSegments(); String a=p.isEmpty()?"index.html":p.get(0);
    if(a.equals("tile")){
      final String s=p.get(1); final int z=Integer.parseInt(p.get(2)),x=Integer.parseInt(p.get(3)),y=Integer.parseInt(p.get(4)); final boolean base=s.equals("base"),fresh=u.getQueryParameterNames().contains("fresh"); // fresh: is the server back? (standby.js)
      if(s.equals("osm")) return resp(200,"image/png",new Coming(pics.submit(new Callable<byte[]>(){ public byte[] call() throws Exception { try{ return fresh?Net.osmNow(c,z,x,y):Net.osm(c,z,x,y); }catch(IOException e){ return Net.refused(e); } }}),null)); // kept out of the map database, so it can't be saved for offline
      String type=base?"application/x-protobuf":s.equals("dem")?"image/png":"image/jpeg"; final Maps.Hit m=base&&!fresh?Maps.get(c).tile(z,x,y):null; if(m!=null&&m.whole) return resp(200,type,m.b); byte[] b=fresh?null:db.tile(s,z,x,y);
      if(b==null){ if(!Net.online(c)) return m!=null?resp(200,type,m.b):resp(404,"text/plain",new byte[0]);
        return resp(200,type,new Coming((s.equals("lidar")?slow:s.startsWith("h")?sharp:s.startsWith("yk")||s.equals("naip")||s.equals("cz")||s.matches("wa|sa|nt")||s.equals("pt")||s.matches("us_(ct|in|md|nc|ny|oh|pa|wv)")?drawn:base?vector:s.equals("weld")?pics:tiles).submit(new Callable<byte[]>(){ public byte[] call() throws Exception {
          byte[] n; try{ n=Net.tile(c,s,z,x,y); }catch(IOException e){ if(m!=null) throw e; return Net.refused(e); } if(!Net.blank(s,n)) db.putTile(s,z,x,y,n,false); return n; }}),m==null?null:m.b)); }
      if(!fresh) net.execute(new Runnable(){ public void run(){ try{ db.touch(s,z,x,y); }catch(Exception e){} }});
      if(b.length==0&&!base) return resp(404,"text/plain",b);
      return resp(200,type,b); }
    if(a.equals("cam")){ File f=Cam.file(c); return f.length()==0?resp(404,"text/plain",new byte[0]):resp(200,"image/jpeg",new FileInputStream(f)); }
    if(a.equals("kv")){ InputStream i=db.kv(u.getQueryParameter("k")); return i==null?resp(404,"text/plain",new byte[0]):resp(200,"application/json",Pack.all(i)); }
    if(a.equals("cell")){ byte[] b=Pack.get(c).cell(p.get(1),db.kv("cell/"+p.get(1))); return b==null?resp(404,"text/plain",new byte[0]):resp(200,"application/json",b); }
    if(a.equals("packs")) return resp(200,"application/json",Pack.get(c).headers());
    if(a.equals("far")){ final String id=p.size()>1?p.get(1):null; return resp(200,"application/json",new Coming(far.submit(new Callable<byte[]>(){ public byte[] call() throws Exception { return id==null?Far.get(c).regions():Far.get(c).cell(id); }}),null)); } // only the car's page asks (dash.js)
    if(a.equals("maps")) return resp(200,"application/json",Maps.get(c).list().getBytes("UTF-8"));
    if(a.equals("result")){ byte[] b=results.remove(Integer.parseInt(p.get(1))); return b==null?resp(404,"text/plain",new byte[0]):resp(200,"text/plain",b); }
    if(a.equals("pts")) return resp(200,"application/json",db.pts(Long.parseLong(p.get(1)),Long.parseLong(p.get(2))).getBytes("UTF-8"));
    String f=Page.file(p); if(f==null) return resp(404,"text/plain",new byte[0]);
    try{ return resp(200,Page.type(f),c.getAssets().open("www/"+f)); }
    catch(FileNotFoundException e){ return resp(404,"text/plain",new byte[0]); }
  }
}
