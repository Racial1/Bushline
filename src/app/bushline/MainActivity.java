package app.bushline;
import android.*; import android.app.*; import android.content.*; import android.content.pm.PackageManager; import android.hardware.*; import android.location.*;
import android.net.Uri; import android.os.*; import android.speech.tts.TextToSpeech; import android.view.*; import android.webkit.*;
import java.io.*; import java.util.*; import java.util.concurrent.*; import java.util.concurrent.atomic.*;

public class MainActivity extends Activity implements LocationListener, SensorEventListener {
  static final String ORIGIN="https://bushline.local";
  WebView w; Store db; LocationManager lm; SensorManager sm; TextToSpeech tts;
  final ExecutorService net=Executors.newFixedThreadPool(6), dl=Executors.newFixedThreadPool(4), find=Executors.newFixedThreadPool(2), pk=Executors.newSingleThreadExecutor();
  static final ExecutorService mk=Executors.newSingleThreadExecutor(); // one for the whole app, so two screens never write the same map file
  volatile boolean gone, seen; static volatile MainActivity live; private boolean asked;
  final ConcurrentHashMap<Integer,byte[]> results=new ConcurrentHashMap<>(); final Set<Integer> cancelled=Collections.newSetFromMap(new ConcurrentHashMap<Integer,Boolean>());
  ValueCallback<Uri[]> picker; String exportText; long lastHead; float decl; boolean wantRec, wantInstall;

  public void onCreate(Bundle b){
    super.onCreate(b); live=this; db=Store.get(this); lm=(LocationManager)getSystemService(LOCATION_SERVICE); sm=(SensorManager)getSystemService(SENSOR_SERVICE);
    w=new WebView(this); w.setBackgroundColor(0xFF16231C); setContentView(w);
    WebSettings s=w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    w.addJavascriptInterface(new Bridge(),"Native");
    w.setWebChromeClient(new WebChromeClient(){
      public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
        if(picker!=null) picker.onReceiveValue(null); picker=cb;
        if(p.isCaptureEnabled()) try{ Cam.file(MainActivity.this).delete(); Uri u=Cam.uri(MainActivity.this); Intent c=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT,u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
          c.setClipData(ClipData.newRawUri("",u)); startActivityForResult(c,8); return true; }catch(Exception e){} // no camera app: pick a photo instead
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(p.getAcceptTypes().length>0&&p.getAcceptTypes()[0].startsWith("image/")?"image/*":"*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
        try{ startActivityForResult(i,2); }catch(Exception e){ picker=null; return false; } return true; }});
    w.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
        String u=r.getUrl().toString(); if(u.startsWith(ORIGIN+"/")) return false;
        if(u.startsWith("https://")) try{ startActivity(new Intent(Intent.ACTION_VIEW,r.getUrl())); }catch(Exception e){} return true; }
      public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){ recreate(); return true; }
      public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
        try{ return serve(r.getUrl()); }catch(Exception e){ return resp(504,"text/plain",new byte[0]); } }});
    if(!quick()&&b==null) take(getIntent()); // otherwise it was answered already, and this is the same screen coming back
    w.loadUrl(ORIGIN+"/index.html");
    net.execute(new Runnable(){ public void run(){ try{ db.trim(getFilesDir().getUsableSpace()<2L<<30); }catch(Exception e){} }});
    if(b==null) Cam.file(this).delete(); Backup.copy(this).delete(); Backup.plan(this,false);
    if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)
      requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},1);
  }
  /** What another app, a shortcut or a notification asked for, until the page is ready to answer it. */
  private final AtomicReference<String> given=new AtomicReference<>("");
  private void give(String k,String v){ try{ given.set(new org.json.JSONObject().put("k",k).put("v",v).toString()); js("window.nat&&nat.given&&nat.given()"); }catch(org.json.JSONException e){} }
  protected void onNewIntent(Intent i){ super.onNewIntent(i); setIntent(i); if(!quick()) take(i); }
  private boolean quick(){ String q=Quick.take(); if(q!=null) give(q,""); return q!=null; }
  private void take(Intent i){ if(i==null||(i.getFlags()&Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)!=0) return; String a=i.getAction();
    try{ if(Intent.ACTION_VIEW.equals(a)&&i.getData()!=null){ if("content".equals(i.getData().getScheme())) file(i.getData()); else give("LINK",i.getData().toString()); }
      if(Intent.ACTION_SEND.equals(a)){ Object u=i.getParcelableExtra(Intent.EXTRA_STREAM); CharSequence t=i.getCharSequenceExtra(Intent.EXTRA_TEXT); if(u instanceof Uri&&"content".equals(((Uri)u).getScheme())) file((Uri)u); else if(t!=null) give("LINK",t.length()>20000?t.subSequence(0,20000).toString():t.toString()); }
    }catch(Exception e){} } // another app can put anything in there
  /** Only files that other apps offer (content:), never a path: that could point at the app's own storage. */
  private void file(final Uri u){ net.execute(new Runnable(){ public void run(){ String n="";
    try{ android.database.Cursor c=getContentResolver().query(u,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null); if(c!=null) try{ if(c.moveToFirst()&&c.getString(0)!=null) n=c.getString(0); }finally{ c.close(); } }catch(Exception e){}
    try{ ByteArrayOutputStream o=new ByteArrayOutputStream(); InputStream i=getContentResolver().openInputStream(u); try{ byte[] b=new byte[65536]; int k; while((k=i.read(b))>0){ o.write(b,0,k); if(o.size()>30<<20) throw new IOException("big"); } }finally{ i.close(); } results.put(-1,o.toByteArray()); give("GPX",n);
    }catch(Exception e){ give("BAD","big".equals(e.getMessage())?"big":""); } }}); }
  static WebResourceResponse resp(int code,String mime,InputStream in){
    Map<String,String> h=new HashMap<>(); h.put("Cache-Control","no-store");
    return new WebResourceResponse(mime,mime.startsWith("text")||mime.contains("json")||mime.contains("javascript")?"utf-8":null,code,code==200?"OK":"Unavailable",h,in); }
  static WebResourceResponse resp(int code,String mime,byte[] b){ return resp(code,mime,new ByteArrayInputStream(b)); }

  /** The background map, and what stands in for a map that isn't loading, have threads of their own, so that one server that hangs can't hold up the others. */
  static final ExecutorService tiles=Executors.newFixedThreadPool(8), vector=Executors.newFixedThreadPool(4), pics=Executors.newFixedThreadPool(4), slow=Executors.newFixedThreadPool(2), sharp=Executors.newFixedThreadPool(4), drawn=Executors.newFixedThreadPool(4);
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
      if(s.equals("osm")) return resp(200,"image/png",new Coming(pics.submit(new Callable<byte[]>(){ public byte[] call() throws Exception { try{ return fresh?Net.osmNow(MainActivity.this,z,x,y):Net.osm(MainActivity.this,z,x,y); }catch(IOException e){ return Net.refused(e); } }}),null)); // kept out of the map database, so it can't be saved for offline
      String type=base?"application/x-protobuf":s.equals("dem")?"image/png":"image/jpeg"; final Maps.Hit m=base&&!fresh?Maps.get(this).tile(z,x,y):null; if(m!=null&&m.whole) return resp(200,type,m.b); byte[] b=fresh?null:db.tile(s,z,x,y);
      if(b==null){ if(!Net.online(this)) return m!=null?resp(200,type,m.b):resp(404,"text/plain",new byte[0]);
        return resp(200,type,new Coming((s.equals("lidar")?slow:s.startsWith("h")?sharp:s.startsWith("yk")||s.equals("naip")||s.equals("cz")||s.matches("wa|sa|nt")||s.equals("pt")||s.matches("us_(ct|in|md|nc|ny|oh|pa|wv)")?drawn:base?vector:s.equals("weld")?pics:tiles).submit(new Callable<byte[]>(){ public byte[] call() throws Exception {
          byte[] n; try{ n=Net.tile(MainActivity.this,s,z,x,y); }catch(IOException e){ if(m!=null) throw e; return Net.refused(e); } if(!Net.blank(s,n)) db.putTile(s,z,x,y,n,false); return n; }}),m==null?null:m.b)); }
      if(!fresh) net.execute(new Runnable(){ public void run(){ try{ db.touch(s,z,x,y); }catch(Exception e){} }});
      if(b.length==0&&!base) return resp(404,"text/plain",b);
      return resp(200,type,b); }
    if(a.equals("cam")){ File f=Cam.file(this); return f.length()==0?resp(404,"text/plain",new byte[0]):resp(200,"image/jpeg",new FileInputStream(f)); }
    if(a.equals("kv")){ InputStream i=db.kv(u.getQueryParameter("k")); return i==null?resp(404,"text/plain",new byte[0]):resp(200,"application/json",Pack.all(i)); }
    if(a.equals("cell")){ byte[] b=Pack.get(this).cell(p.get(1),db.kv("cell/"+p.get(1))); return b==null?resp(404,"text/plain",new byte[0]):resp(200,"application/json",b); }
    if(a.equals("packs")) return resp(200,"application/json",Pack.get(this).headers());
    if(a.equals("maps")) return resp(200,"application/json",Maps.get(this).list().getBytes("UTF-8"));
    if(a.equals("result")){ byte[] b=results.remove(Integer.parseInt(p.get(1))); return b==null?resp(404,"text/plain",new byte[0]):resp(200,"text/plain",b); }
    if(a.equals("pts")) return resp(200,"application/json",db.pts(Long.parseLong(p.get(1)),Long.parseLong(p.get(2))).getBytes("UTF-8"));
    String f=Page.file(p); if(f==null) return resp(404,"text/plain",new byte[0]);
    try{ return resp(200,Page.type(f),getAssets().open("www/"+f)); }
    catch(FileNotFoundException e){ return resp(404,"text/plain",new byte[0]); }
  }
  static final Backup.Halt never=new Backup.Halt(){ public boolean now(){ return false; }};
  static final ExecutorService bk=Executors.newSingleThreadExecutor(); static byte[] bkKey; static long tried=-3600000;
  /** The app can stay open in the background for days, so this is looked at each time it comes back, at most once an hour. */
  void catchUp(){ long n=SystemClock.elapsedRealtime(); if(n-tried<3600000||!Backup.due(this)) return; tried=n; w.postDelayed(new Runnable(){ public void run(){ if(w!=null) backUp(); }},4000); }
  void backUp(){ bk.execute(new Runnable(){ public void run(){ Backup.run(getApplicationContext(),never); js("nat.bk('state')"); }}); }
  void bkErr(Throwable e){ js("nat.bk('err',"+org.json.JSONObject.quote(Backup.full(e)?"Not enough free space on this phone":e instanceof Vault.Wrong?e.getMessage():e instanceof OutOfMemoryError?"Not enough memory to open this backup":"That file couldn't be opened")+")"); }
  void js(final String s){ runOnUiThread(new Runnable(){ public void run(){ if(w!=null) w.evaluateJavascript(s,null); }}); }

  class Bridge {
    @JavascriptInterface public void put(String k,String v) throws IOException { db.put(k,v); }
    @JavascriptInterface public void del(String k){ db.del(k); }
    @JavascriptInterface public String keys(String p){ return db.keys(p); }
    @JavascriptInterface public boolean online(){ return Net.online(MainActivity.this); }
    /** For the data saver: the speed Android expects, whether the connection is paid by use, and whether Android's own Data Saver is on. */
    @JavascriptInterface public String net(){ android.net.ConnectivityManager m=(android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE); android.net.Network n=m.getActiveNetwork(); android.net.NetworkCapabilities k=n==null?null:m.getNetworkCapabilities(n);
      return "{\"kbps\":"+(k==null?0:k.getLinkDownstreamBandwidthKbps())+",\"metered\":"+m.isActiveNetworkMetered()+",\"saver\":"+(m.getRestrictBackgroundStatus()==android.net.ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED)+"}"; }
    @JavascriptInterface public boolean metered(){ return Net.metered(MainActivity.this); }
    @JavascriptInterface public String space(){ return db.mapBytes(MainActivity.this)+","+getFilesDir().getUsableSpace(); }
    @JavascriptInterface public void fetch(final int id,final String url){ net.execute(new Runnable(){ public void run(){
      int c=200; try{ results.put(id,Net.get(url,120000,90<<20)); }catch(Net.Http e){ c=e.code; }catch(Throwable e){ c=0; }
      js("nat.got("+id+","+c+")"); }}); }
    @JavascriptInterface public void seek(final int id,final String q,final double lon,final double lat,final String kinds,final String has,final String regions,final int max){ find.execute(new Runnable(){ public void run(){
      try{ results.put(id,Pack.get(MainActivity.this).find(q,lon,lat,kinds,has,regions,Math.min(500,max)).getBytes("UTF-8")); }catch(Exception e){} js("nat.got("+id+",200)"); }}); }
    /** Four at a time: the limit OpenFreeMap sets for offline downloads. */
    @JavascriptInterface public void dl(final int job,final String src,String csv,final double maxBytes,final boolean fresh){
      final String[] t=csv.split(","); final AtomicInteger done=new AtomicInteger(),fail=new AtomicInteger(); final AtomicLong bytes=new AtomicLong(),last=new AtomicLong();
      for(final String q:t) dl.execute(new Runnable(){ public void run(){
        if(!cancelled.contains(job)&&bytes.get()<maxBytes) try{
          String[] a=q.split("/"); int z=Integer.parseInt(a[0]),x=Integer.parseInt(a[1]),y=Integer.parseInt(a[2]);
          if(fresh||!db.pinIfHave(src,z,x,y)){ byte[] b=null;
            for(int k=0;b==null;k++) try{ b=Net.tile(MainActivity.this,src,z,x,y); }catch(IOException e){ if(k==2||cancelled.contains(job)) throw e; Thread.sleep(1500<<k); }
            if(!Net.blank(src,b)) db.putTile(src,z,x,y,b,true); bytes.addAndGet(b.length); }
        }catch(Exception e){ fail.incrementAndGet(); }
        else fail.incrementAndGet();
        int n=done.incrementAndGet(); long now=SystemClock.elapsedRealtime();
        if(n==t.length||now-last.get()>300){ last.set(now); js("nat.prog("+job+","+n+","+t.length+","+bytes.get()+","+fail.get()+")"); } }}); }
    @JavascriptInterface public String held(String src,int z,int x0,int x1,int y0,int y1){ return db.held(src,z,x0,x1,y0,y1); }
    @JavascriptInterface public void cancel(int job){ cancelled.add(job); }
    @JavascriptInterface public void free(final String src,final String csv){ net.execute(new Runnable(){ public void run(){
      db.map.beginTransaction(); try{ for(String q:csv.split(",")){ String[] a=q.split("/"); db.delTile(src,Integer.parseInt(a[0]),Integer.parseInt(a[1]),Integer.parseInt(a[2])); } db.map.setTransactionSuccessful(); }finally{ db.map.endTransaction(); } }}); }
    /** A download is going on (phone.js). An empty text means that it is over. */
    @JavascriptInterface public void busy(final String t,final int pc){ runOnUiThread(new Runnable(){ public void run(){ if(gone) return; if(t.isEmpty()){ DlService.off(MainActivity.this); return; } DlService.on(MainActivity.this,t,pc);
      if(!asked){ asked=true; ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).cancel(4); if(seen&&Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},4); } }}); }
    /** Says how a download ended, unless the app is on the screen, where the page says so itself. */
    @JavascriptInterface public void done(final String title,final String t){ runOnUiThread(new Runnable(){ public void run(){ if(!seen&&!gone) DlService.tell(MainActivity.this,title,t,"app.bushline.DOWNLOADS"); }}); }
    @JavascriptInterface public String given(){ return given.getAndSet(""); }
    /** Whether web links to maps open here: "on", "off", or nothing where Android asks each time (before Android 12). */
    @JavascriptInterface public String links(){ if(Build.VERSION.SDK_INT<31) return ""; try{ android.content.pm.verify.domain.DomainVerificationUserState s=getSystemService(android.content.pm.verify.domain.DomainVerificationManager.class).getDomainVerificationUserState(getPackageName()); if(s==null||!s.isLinkHandlingAllowed()) return "off";
      for(int v:s.getHostToStateMap().values()) if(v!=android.content.pm.verify.domain.DomainVerificationUserState.DOMAIN_STATE_NONE) return "on"; }catch(Exception e){} return "off"; }
    @JavascriptInterface public void linksSet(){ try{ startActivity(new Intent(android.provider.Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS,Uri.parse("package:"+getPackageName()))); }catch(Exception e){ js("toast('Look for Bushline under Apps in the phone settings, then Open by default')"); } }
    @JavascriptInterface public void keepOn(final boolean on){ runOnUiThread(new Runnable(){ public void run(){ if(on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }}); }
    @JavascriptInterface public String rec(){ return ""+RecService.prefs(MainActivity.this).getLong("rec",0); }
    @JavascriptInterface public void recStart(){ runOnUiThread(new Runnable(){ public void run(){ startRec(); }}); }
    @JavascriptInterface public void recStop(){ RecService.prefs(MainActivity.this).edit().putLong("rec",0).commit(); stopService(new Intent(MainActivity.this,RecService.class)); }
    @JavascriptInterface public void recPause(boolean on){ RecService.pause(MainActivity.this,on); }
    @JavascriptInterface public void recDrop(String rec){ db.user.delete("pts","rec=?",new String[]{""+Long.parseLong(rec)}); }
    @JavascriptInterface public void say(final String t){ runOnUiThread(new Runnable(){ public void run(){
      if(tts==null) tts=new TextToSpeech(MainActivity.this,new TextToSpeech.OnInitListener(){ public void onInit(int s){ if(s==0&&tts!=null){ onPhone(tts); tts.speak(t,TextToSpeech.QUEUE_ADD,null,"a"); } }});
      else tts.speak(t,TextToSpeech.QUEUE_ADD,null,"a"); }}); }
    @JavascriptInterface public void packGet(final int job,final String url,final double size,final String sha){ pk.execute(new Runnable(){ public void run(){ final long[] last={0};
      try{ if(cancelled.contains(job)) throw new IOException("Stopped"); if(!sha.matches("[0-9a-f]{64}")) throw new IOException("Bad catalogue"); if(getFilesDir().getUsableSpace()<size*1.05+50e6) throw new IOException("Not enough free space on this phone");
        File part=new File(Pack.get(MainActivity.this).dir,sha.substring(0,16)+".part");
        Net.file(url,part,(long)size,sha,new Net.Tick(){ public boolean at(long d){ long n=SystemClock.elapsedRealtime(); if(n-last[0]>250){ last[0]=n; js("nat.pk("+job+",'p',"+d+")"); } return !cancelled.contains(job); }});
        Pack.get(MainActivity.this).install(part); js("nat.pk("+job+",'ok')");
      }catch(Exception e){ js("nat.pk("+job+",'err',"+org.json.JSONObject.quote(e.getMessage()==null?"Download failed":e.getMessage())+")"); } }}); }
    /** Background maps have their own thread, so trail regions don't wait behind a big one. */
    @JavascriptInterface public void mapGet(final int job,final String id,final String url,final double size,final String sha){ mk.execute(new Runnable(){ public void run(){ final long[] last={0};
      try{ if(gone||cancelled.contains(job)) throw new IOException("Stopped"); if(!Maps.ok(id)||!sha.matches("[0-9a-f]{64}")) throw new IOException("Bad catalogue"); Maps m=Maps.get(MainActivity.this); File part=m.part(id,sha);
        if(getFilesDir().getUsableSpace()<size-part.length()+100e6) throw new IOException("Not enough free space on this phone");
        Net.file(url,part,(long)size,sha,new Net.Tick(){ public boolean at(long d){ long n=SystemClock.elapsedRealtime(); if(n-last[0]>250){ last[0]=n; js("nat.mp("+job+",'p',"+d+")"); } return !gone&&!cancelled.contains(job); }});
        m.install(part,id); js("nat.mp("+job+",'ok')");
      }catch(Exception e){ js("nat.mp("+job+",'err',"+org.json.JSONObject.quote(e.getMessage()==null?"Download failed":e.getMessage())+")"); } }}); }
    @JavascriptInterface public void mapDel(String id){ try{ Maps.get(MainActivity.this).remove(id); }catch(IOException e){} }
    @JavascriptInterface public String version(){ try{ return getPackageManager().getPackageInfo(getPackageName(),0).versionName; }catch(Exception e){ return "?"; } }
    /** Fetches a new version of the app. It is checked here, and Android itself refuses anything not signed with the same key. */
    @JavascriptInterface public void appGet(final int job,final String url,final double size,final String sha){ net.execute(new Runnable(){ public void run(){ final long[] last={0};
      try{ File part=new File(getCacheDir(),"update.part"); part.delete();
        Net.file(url,part,(long)size,sha,new Net.Tick(){ public boolean at(long d){ long n=SystemClock.elapsedRealtime(); if(n-last[0]>120){ last[0]=n; js("nat.ap("+job+",'p',"+d+")"); } return !cancelled.contains(job); }});
        PackageManager m=getPackageManager(); android.content.pm.PackageInfo p=m.getPackageArchiveInfo(part.getPath(),0);
        if(p==null||!getPackageName().equals(p.packageName)) throw new IOException("That file isn't a Bushline update"); if(p.versionCode<=m.getPackageInfo(getPackageName(),0).versionCode) throw new IOException("You already have this version");
        File f=new File(getCacheDir(),"update.apk"); f.delete(); if(!part.renameTo(f)) throw new IOException("Could not save the update"); js("nat.ap("+job+",'ok')");
      }catch(Exception e){ js("nat.ap("+job+",'err',"+org.json.JSONObject.quote(e.getMessage()==null?"Download failed":e.getMessage())+")"); } }}); }
    /** The version that is downloaded and waiting to be installed, or nothing. A file that has been installed since is cleared away. */
    @JavascriptInterface public String appReady(){ try{ File f=new File(getCacheDir(),"update.apk"); if(!f.exists()) return ""; PackageManager m=getPackageManager(); android.content.pm.PackageInfo p=m.getPackageArchiveInfo(f.getPath(),0);
      if(p!=null&&getPackageName().equals(p.packageName)&&p.versionCode>m.getPackageInfo(getPackageName(),0).versionCode) return p.versionName; f.delete(); }catch(Exception e){} return ""; }
    @JavascriptInterface public void appInstall(){ runOnUiThread(new Runnable(){ public void run(){ install(); }}); }
    @JavascriptInterface public void packDel(String id){ try{ Pack.get(MainActivity.this).remove(id); }catch(IOException e){} }
    @JavascriptInterface public void packOpen(){ runOnUiThread(new Runnable(){ public void run(){ try{ startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),5); }catch(Exception e){ js("toast('No file app found')"); } }}); }
    /** Which country's phone network this is, or the SIM's when there's no signal. Needs no permission. */
    @JavascriptInterface public String country(){ try{ android.telephony.TelephonyManager t=(android.telephony.TelephonyManager)getSystemService(TELEPHONY_SERVICE); String c=t.getNetworkCountryIso(); return c==null||c.isEmpty()?"sim:"+t.getSimCountryIso():c; }catch(Exception e){ return ""; } }
    @JavascriptInterface public void dial(String n){ open(new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",n,null))); }
    @JavascriptInterface public void sms(String t){ open(new Intent(Intent.ACTION_SENDTO,Uri.parse("smsto:")).putExtra("sms_body",t)); }
    private void open(Intent i){ try{ startActivity(i); }catch(Exception e){ js("toast('No app on this phone can do that')"); } }
    @JavascriptInterface public void buzz(){ ((Vibrator)getSystemService(VIBRATOR_SERVICE)).vibrate(VibrationEffect.createOneShot(400,255)); }
    @JavascriptInterface public void share(String t){ startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t),"Share")); }
    @JavascriptInterface public void save(final String name,final String text){ runOnUiThread(new Runnable(){ public void run(){ exportText=text;
      try{ startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/gpx+xml").putExtra(Intent.EXTRA_TITLE,name),3); }catch(Exception e){ js("toast('No file app found')"); } }}); }
    @JavascriptInterface public String bkState(){ return Backup.state(MainActivity.this); }
    @JavascriptInterface public String bkTake(){ return Backup.take(); }
    /** Opens at Documents: Android doesn't allow picking the top of the storage or Download itself. */
    @JavascriptInterface public void bkFolder(){ runOnUiThread(new Runnable(){ public void run(){ try{ startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI,android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents","primary:Documents")),6); }catch(Exception e){ js("toast('No file app found')"); } }}); }
    @JavascriptInterface public void bkOn(final String pass,final int days){
      if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) runOnUiThread(new Runnable(){ public void run(){ requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},4); }}); // to tell when a backup fails
      bk.execute(new Runnable(){ public void run(){ try{ Backup.on(getApplicationContext(),pass,days); }catch(Exception e){ js("nat.bk('state')"); return; } backUp(); }}); }
    @JavascriptInterface public void bkEvery(int days){ Backup.every(MainActivity.this,days); }
    @JavascriptInterface public void bkNow(){ backUp(); }
    @JavascriptInterface public void bkOff(){ bk.execute(new Runnable(){ public void run(){ Backup.off(getApplicationContext()); js("nat.bk('state')"); }}); }
    @JavascriptInterface public void bkShare(){ Uri u=Backup.last(Backup.prefs(MainActivity.this)); if(u==null||!Backup.there(getContentResolver(),u)){ js("toast('That file is gone. Tap Back up now first.')"); return; } open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("application/octet-stream").putExtra(Intent.EXTRA_STREAM,u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),"Send a copy")); }
    @JavascriptInterface public void bkOpen(){ runOnUiThread(new Runnable(){ public void run(){ try{ startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),7); }catch(Exception e){ js("toast('No file app found')"); } }}); }
    @JavascriptInterface public void bkRead(final String pass){ bk.execute(new Runnable(){ public void run(){ try{ byte[] k=Backup.key(getApplicationContext(),pass); String o=Backup.look(getApplicationContext(),k).toString(); bkKey=k; js("nat.bk('read',"+o+")"); }catch(Throwable e){ bkErr(e); } }}); }
    @JavascriptInterface public void bkLoad(){ bk.execute(new Runnable(){ public void run(){ try{ String o=Backup.load(getApplicationContext(),bkKey).toString(); bkKey=null; js("nat.bk('done',"+o+")"); }catch(Throwable e){ bkErr(e); } }}); }
    @JavascriptInterface public void askLoc(){ runOnUiThread(new Runnable(){ public void run(){ requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},1); }}); }
    @JavascriptInterface public String gps(){ return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED?"denied":lm.isProviderEnabled(LocationManager.GPS_PROVIDER)?"ok":"off"; }
    @JavascriptInterface public void exit(){ runOnUiThread(new Runnable(){ public void run(){ moveTaskToBack(true); }}); }
  }
  /** Some voices send the words to a server to be spoken. Where the phone has a voice of its own for the language, that one is used. */
  static void onPhone(TextToSpeech t){ try{ android.speech.tts.Voice v=t.getVoice(),best=null; if(v==null||!v.isNetworkConnectionRequired()) return;
    for(android.speech.tts.Voice o:t.getVoices()) if(!o.isNetworkConnectionRequired()&&!o.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)&&o.getLocale().getLanguage().equals(v.getLocale().getLanguage())&&(best==null||o.getLocale().equals(v.getLocale())&&!best.getLocale().equals(v.getLocale()))) best=o;
    if(best!=null) t.setVoice(best); }catch(Exception e){} }
  BroadcastReceiver installed;
  void install(){
    if(!getPackageManager().canRequestPackageInstalls()){ wantInstall=true; js("nat.ap(0,'allow')"); try{ startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName()))); }catch(Exception e){} return; }
    final String done="app.bushline.INSTALL";
    if(installed==null){ installed=new BroadcastReceiver(){ public void onReceive(Context c,Intent i){ int s=i.getIntExtra(android.content.pm.PackageInstaller.EXTRA_STATUS,-99);
        if(s==android.content.pm.PackageInstaller.STATUS_PENDING_USER_ACTION){ Intent ask=i.getParcelableExtra(Intent.EXTRA_INTENT); if(ask!=null) try{ startActivity(ask); }catch(Exception e){ js("nat.ap(0,'fail','Android could not open the installer')"); } }
        else if(s!=android.content.pm.PackageInstaller.STATUS_SUCCESS) js("nat.ap(0,'fail',"+org.json.JSONObject.quote(s==android.content.pm.PackageInstaller.STATUS_FAILURE_ABORTED?"Update cancelled":s==android.content.pm.PackageInstaller.STATUS_FAILURE_CONFLICT||s==android.content.pm.PackageInstaller.STATUS_FAILURE_INCOMPATIBLE?"This update was made by someone else, so Android refused it":"Android couldn't install it")+")"); }};
      if(Build.VERSION.SDK_INT>=33) registerReceiver(installed,new IntentFilter(done),Context.RECEIVER_NOT_EXPORTED); else registerReceiver(installed,new IntentFilter(done)); }
    net.execute(new Runnable(){ public void run(){ android.content.pm.PackageInstaller.Session s=null;
      try{ File f=new File(getCacheDir(),"update.apk"); android.content.pm.PackageInstaller pi=getPackageManager().getPackageInstaller(); android.content.pm.PackageInstaller.SessionParams q=new android.content.pm.PackageInstaller.SessionParams(android.content.pm.PackageInstaller.SessionParams.MODE_FULL_INSTALL); q.setAppPackageName(getPackageName());
        s=pi.openSession(pi.createSession(q)); OutputStream o=s.openWrite("app",0,f.length()); InputStream i=new FileInputStream(f); try{ byte[] b=new byte[65536]; int n; while((n=i.read(b))>0) o.write(b,0,n); s.fsync(o); }finally{ i.close(); o.close(); }
        PendingIntent p=PendingIntent.getBroadcast(MainActivity.this,7,new Intent(done).setPackage(getPackageName()),PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0)); // Android fills in the result, so this one has to be mutable
        s.commit(p.getIntentSender());
      }catch(Exception e){ if(s!=null) s.abandon(); js("nat.ap(0,'fail','The update could not be started. Download it again.')"); }finally{ if(s!=null) s.close(); } }}); }
  void startRec(){
    if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){ wantRec=true; requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},1); return; }
    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},4);
    SharedPreferences p=RecService.prefs(this); if(p.getLong("rec",0)==0) p.edit().putLong("rec",System.currentTimeMillis()).remove("paused").commit();
    startForegroundService(new Intent(this,RecService.class)); js("nat.recOn()"); }
  public void onRequestPermissionsResult(int c,String[] p,int[] g){ if(c!=1) return; listen();
    if(wantRec){ wantRec=false; if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED) startRec(); else js("toast('Recording needs precise location')"); } }
  protected void onActivityResult(int q,int r,Intent d){
    Uri u=r==RESULT_OK&&d!=null?d.getData():null;
    if(q==2&&picker!=null){ Uri[] l=u==null?null:new Uri[]{u}; ClipData c=r==RESULT_OK&&d!=null?d.getClipData():null; if(c!=null&&c.getItemCount()>0){ l=new Uri[c.getItemCount()]; for(int i=0;i<l.length;i++) l[i]=c.getItemAt(i).getUri(); } picker.onReceiveValue(l); picker=null; }
    if(q==8){ boolean ok=r==RESULT_OK&&Cam.file(this).length()>0; if(picker!=null){ picker.onReceiveValue(ok?new Uri[]{Cam.uri(this)}:null); picker=null; } else if(ok) give("CAM",""); } // without a picker, Android closed this screen while the camera was open
    if(q==3&&u!=null&&exportText!=null) try{ OutputStream o=getContentResolver().openOutputStream(u,"wt"); o.write(exportText.getBytes("UTF-8")); o.close(); js("toast('Saved')"); }catch(Exception e){ js("toast('Could not save the file')"); }
    if(q==3) exportText=null;
    if(q==6&&u!=null){ final Uri t=u; bk.execute(new Runnable(){ public void run(){ try{ Backup.folder(getApplicationContext(),t); }catch(Exception e){ js("toast("+org.json.JSONObject.quote(e instanceof IOException?e.getMessage():"That folder can't be used")+")"); return; } js("nat.bk('folder')"); if(Backup.prefs(getApplicationContext()).getBoolean("on",false)) backUp(); }}); }
    if(q==7&&u!=null){ final Uri t=u; js("nat.bk('open')"); bk.execute(new Runnable(){ public void run(){ try{ Backup.fetch(getApplicationContext(),t); js("window.nat&&nat.bk('file')"); }catch(Throwable e){ bkErr(e); } }}); }
    if(q==5&&r==RESULT_OK&&d!=null){ final List<Uri> l=new ArrayList<>(); if(d.getClipData()!=null) for(int i=0;i<d.getClipData().getItemCount();i++) l.add(d.getClipData().getItemAt(i).getUri()); else if(d.getData()!=null) l.add(d.getData());
      js("toast('Loading')"); pk.execute(new Runnable(){ public void run(){ int ok=0; for(Uri x:l){ File t=new File(Pack.get(MainActivity.this).dir,"load.part");
        try{ InputStream i=getContentResolver().openInputStream(x); OutputStream o=new FileOutputStream(t); try{ byte[] b=new byte[65536]; int n; while((n=i.read(b))>0) o.write(b,0,n); }finally{ o.close(); i.close(); } Pack.get(MainActivity.this).install(t); ok++; }catch(Exception e){ t.delete(); } }
        js("nat.pkLoaded("+ok+","+l.size()+")"); }}); } }
  void listen(){ if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED) return;
    lm.removeUpdates(this);
    try{ lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this); Location l=lm.getLastKnownLocation(LocationManager.GPS_PROVIDER); if(l!=null) loc(l,true); }catch(Exception e){} }
  protected void onResume(){ super.onResume(); seen=true; w.onResume(); listen(); Sensor s=sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR); if(s!=null) sm.registerListener(this,s,SensorManager.SENSOR_DELAY_UI);
    if(RecService.prefs(this).getLong("rec",0)!=0) try{ startForegroundService(new Intent(this,RecService.class)); }catch(Exception e){}
    catchUp(); js("window.nat&&nat.resume()");
    if(wantInstall){ wantInstall=false; if(getPackageManager().canRequestPackageInstalls()){ js("nat.ap(0,'go')"); install(); } } } // back from the "Allow from this source" switch
  protected void onPause(){ super.onPause(); seen=false; sm.unregisterListener(this); lm.removeUpdates(this); }
  protected void onDestroy(){ gone=true; if(live==this) live=null; DlService.cut(this); if(installed!=null) unregisterReceiver(installed); if(tts!=null) tts.shutdown(); net.shutdownNow(); dl.shutdownNow(); find.shutdownNow(); pk.shutdownNow(); WebView v=w; w=null; v.destroy(); super.onDestroy(); }
  void loc(Location l,boolean old){ decl=new GeomagneticField((float)l.getLatitude(),(float)l.getLongitude(),(float)l.getAltitude(),System.currentTimeMillis()).getDeclination(); js("window.nat&&nat.loc("+l.getLongitude()+","+l.getLatitude()+","+(l.hasAltitude()?l.getAltitude():"null")+","+l.getSpeed()+","+(l.hasBearing()?l.getBearing():"null")+","+l.getAccuracy()+","+l.getTime()+","+old+")"); }
  public void onLocationChanged(Location l){ loc(l,false); }
  public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
  public void onAccuracyChanged(Sensor s,int a){}
  public void onSensorChanged(SensorEvent e){ long n=SystemClock.elapsedRealtime(); if(n-lastHead<200) return; lastHead=n;
    float[] r=new float[9],m=new float[9],o=new float[3]; SensorManager.getRotationMatrixFromVector(r,e.values);
    int d=getWindowManager().getDefaultDisplay().getRotation();
    if(d==Surface.ROTATION_90) SensorManager.remapCoordinateSystem(r,SensorManager.AXIS_Y,SensorManager.AXIS_MINUS_X,m);
    else if(d==Surface.ROTATION_270) SensorManager.remapCoordinateSystem(r,SensorManager.AXIS_MINUS_Y,SensorManager.AXIS_X,m); else m=r;
    SensorManager.getOrientation(m,o); js("window.nat&&nat.head("+Math.round((Math.toDegrees(o[0])+decl+360)%360)+")"); }
  public void onBackPressed(){ js("nat.back()"); }
}
