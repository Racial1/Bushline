package app.bushline;
import android.*; import android.app.*; import android.content.*; import android.content.pm.*; import android.hardware.display.*; import android.location.*; import android.os.*; import android.media.*; import android.speech.tts.*; import android.view.Surface; import android.webkit.*;
import java.util.*; import java.util.concurrent.*; import org.json.*;

/** The app's own page on a display of its own, opened as index.html?car (dash.js), for whatever shows it in a car: Car.java puts it on the car's screen, Tune.java takes pictures of it. */
class Board implements LocationListener {
  /** Who shows it. state: what the page says about the route. */
  interface Host { void state(JSONObject o); void ready(); void listening(); }
  interface Got { void got(JSONObject o); }
  static volatile Board live;
  final Context c; final Host o; final Handler h=new Handler(Looper.getMainLooper()); final ExecutorService net=Executors.newFixedThreadPool(6); final ConcurrentHashMap<Integer,byte[]> results=new ConcurrentHashMap<>();
  final Store db; final Serve serve; final LocationManager lm; final Say say; WebView w; Presentation p; VirtualDisplay d; int sw,sh,dpi; boolean loaded; volatile boolean gone; private boolean told; private int asks; private final Map<Integer,Got> waits=new HashMap<>();
  Board(Context c,Host o){ this.c=c; this.o=o; db=Store.get(c); serve=new Serve(c,db,net,results); lm=(LocationManager)c.getSystemService(Context.LOCATION_SERVICE); say=new Say(c); live=this; }
  void end(){ gone=true; if(live==this) live=null; lm.removeUpdates(this); blank(); say.end(); net.shutdownNow(); h.removeCallbacksAndMessages(null); }

  void show(Surface s,int w,int h,int dpi){ if(d!=null&&w==sw&&h==sh&&dpi==this.dpi){ d.setSurface(s); return; }
    blank(); sw=w; sh=h; this.dpi=dpi; d=((DisplayManager)c.getSystemService(Context.DISPLAY_SERVICE)).createVirtualDisplay("bushline",sw,sh,dpi,s,DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION|DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY); page(); }
  void hide(){ if(d!=null) d.setSurface(null); } // the page stays, so that coming back to it takes no time
  private void page(){ p=new Presentation(c,d.getDisplay()); loaded=false; w=new WebView(p.getContext()); w.setBackgroundColor(0xFF16231C); WebSettings q=w.getSettings(); q.setJavaScriptEnabled(true); q.setDomStorageEnabled(true); q.setAllowFileAccess(false); q.setAllowContentAccess(false); q.setTextZoom(100); q.setUseWideViewPort(true); q.setLoadWithOverviewMode(true);
    w.addJavascriptInterface(new Bridge(),"CarNative");
    w.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){ return true; }
      public void onPageFinished(WebView v,String u){ loaded=true; o.ready(); }
      public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail g){ h.post(new Runnable(){ public void run(){ if(gone||d==null) return; off(); page(); }}); return true; }
      public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){ try{ return serve.serve(r.getUrl()); }catch(Exception e){ return Serve.resp(504,"text/plain",new byte[0]); } }});
    p.setContentView(w); p.show(); w.loadUrl(MainActivity.ORIGIN+"/index.html?car"); }
  private void off(){ if(w!=null){ w.destroy(); w=null; } if(p!=null){ p.dismiss(); p=null; } }
  void blank(){ off(); if(d!=null){ d.release(); d=null; } }
  void js(final String t){ h.post(new Runnable(){ public void run(){ if(w!=null&&loaded) w.evaluateJavascript(t.startsWith("dash.")?"window.dash&&"+t:t,null); }}); }
  void ask(String what,String arg,Got g){ int id=++asks; waits.put(id,g); js("dash.ask("+id+","+JSONObject.quote(what)+","+JSONObject.quote(arg)+")"); }

  /* ---- GPS and what the page says ---- */
  boolean allowed(){ return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED; }
  void listen(){ o.listening(); try{ lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this); }catch(Exception e){} }
  public void onLocationChanged(Location l){ loc(l,false); }
  void loc(Location l,boolean old){ js(MainActivity.fix(l,old)); }
  public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
  private void state(JSONObject j){ if(gone) return; boolean first=!told; told=true; if(first&&allowed()) try{ Location l=lm.getLastKnownLocation(LocationManager.GPS_PROVIDER); if(l!=null&&!j.optBoolean("gps")) loc(l,true); }catch(Exception e){} o.state(j); }

  /** What the page may ask for. The rest of Android's side (MainActivity) is answered with nothing by dash.js. It can't change what is saved, except for the route being followed. */
  class Bridge {
    @JavascriptInterface public void put(String k,String v) throws java.io.IOException { if(k.equals("set/nav")){ db.put(k,v); MainActivity.car(); } else if(k.startsWith("cell/")) Far.get(c).keep(k.substring(5),v); /* goes into the cache, not among the saved things */ }
    @JavascriptInterface public void del(String k){ if(k.equals("set/nav")){ db.del(k); MainActivity.car(); } }
    /** How wide the car's screen is in the units of a page, and how many of its dots go in one. Android's web view goes by the phone's own screen, which is often three times as fine. */
    @JavascriptInterface public String size(){ float k=dpi/160f; return sw/k+","+k; }
    @JavascriptInterface public String keys(String p){ return db.keys(p); }
    @JavascriptInterface public boolean online(){ return Net.online(c); }
    @JavascriptInterface public String net(){ return Net.speed(c); }
    @JavascriptInterface public boolean metered(){ return Net.metered(c); }
    @JavascriptInterface public String space(){ return db.mapBytes(c)+","+c.getFilesDir().getUsableSpace(); }
    @JavascriptInterface public void fetch(final int id,final String url){ run(new Runnable(){ public void run(){ int k=200; try{ results.put(id,Net.get(url,120000,90<<20)); }catch(Net.Http e){ k=e.code; }catch(Throwable e){ k=0; } js("nat.got("+id+","+k+")"); }}); }
    @JavascriptInterface public void seek(final int id,final String q,final double lon,final double lat,final String kinds,final String has,final String regions,final int max){ run(new Runnable(){ public void run(){ try{ results.put(id,Pack.get(c).find(q,lon,lat,kinds,has,regions,Math.min(500,max)).getBytes("UTF-8")); }catch(Exception e){} js("nat.got("+id+",200)"); }}); }
    private void run(Runnable r){ try{ net.execute(r); }catch(RejectedExecutionException e){} }
    @JavascriptInterface public String held(String src,int z,int x0,int x1,int y0,int y1){ return db.held(src,z,x0,x1,y0,y1); }
    @JavascriptInterface public String rec(){ return ""+RecService.prefs(c).getLong("rec",0); }
    @JavascriptInterface public String version(){ try{ return c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName; }catch(Exception e){ return "?"; } }
    @JavascriptInterface public String country(){ return Net.country(c); }
    @JavascriptInterface public String gps(){ return !allowed()?"denied":lm.isProviderEnabled(LocationManager.GPS_PROVIDER)?"ok":"off"; }
    @JavascriptInterface public void say(final String t){ h.post(new Runnable(){ public void run(){ if(!gone) say.say(t); }}); }
    @JavascriptInterface public void dash(final String t){ h.post(new Runnable(){ public void run(){ try{ state(new JSONObject(t)); }catch(JSONException e){} }}); }
    @JavascriptInterface public void answer(final int id,final String t){ h.post(new Runnable(){ public void run(){ Got g=waits.remove(id); if(g!=null&&!gone) try{ g.got(new JSONObject(t)); }catch(JSONException e){} }}); }
  }

  /** The voice, through the car's speakers. Music gets quieter while it speaks. */
  static class Say { final AudioManager am; final Context c; TextToSpeech t; boolean ok; final List<String> wait=new ArrayList<>(); int n,left; final Handler h=new Handler(Looper.getMainLooper());
    final AudioAttributes how=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(); final AudioFocusRequest q=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(how).build();
    Say(Context c){ this.c=c; am=(AudioManager)c.getSystemService(Context.AUDIO_SERVICE); }
    void say(String s){ if(t==null){ wait.add(s); t=new TextToSpeech(c,new TextToSpeech.OnInitListener(){ public void onInit(final int k){ h.post(new Runnable(){ public void run(){ if(k!=0||t==null) return; ok=true; MainActivity.onPhone(t); t.setAudioAttributes(how); t.setOnUtteranceProgressListener(new UtteranceProgressListener(){ public void onStart(String i){} public void onDone(String i){ over(); } public void onError(String i){ over(); } }); for(String x:wait) now(x); wait.clear(); }}); }}); }
      else if(ok) now(s); else wait.add(s); }
    private void now(String s){ if(left++==0) am.requestAudioFocus(q); if(t.speak(s,TextToSpeech.QUEUE_ADD,null,""+(++n))!=TextToSpeech.SUCCESS) over(); }
    private void over(){ h.post(new Runnable(){ public void run(){ if(left>0&&--left==0) am.abandonAudioFocusRequest(q); }}); }
    void end(){ h.removeCallbacksAndMessages(null); if(t!=null) t.shutdown(); t=null; am.abandonAudioFocusRequest(q); } }
}
