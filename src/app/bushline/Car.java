package app.bushline;
import android.Manifest; import android.app.*; import android.content.*; import android.content.pm.*; import android.graphics.*; import android.hardware.display.*; import android.location.*; import android.media.*; import android.net.Uri; import android.os.*; import android.speech.tts.*; import android.webkit.*;
import androidx.car.app.*; import androidx.car.app.constraints.ConstraintManager; import androidx.car.app.model.*; import androidx.car.app.navigation.*; import androidx.car.app.navigation.model.*; import androidx.car.app.validation.HostValidator; import androidx.core.graphics.drawable.IconCompat; import androidx.lifecycle.*;
import java.util.*; import java.util.concurrent.*; import org.json.*;

/** Bushline on the car's screen (Android Auto). The map is the app's own page on a display of its own, opened as index.html?car (dash.js). Android Auto only lets an app fill in
    ready-made buttons, lists and turn cards over that map, so those are here and the page tells them what to say. */
public class Car extends CarAppService {
  static volatile Ride live;
  static boolean here(){ return live!=null; }
  /** The phone's screen started, changed or ended a route. */
  static void told(){ Ride r=live; if(r!=null) r.js("window.nat&&nat.nav&&nat.nav()"); }
  /** The phone's screen was left, perhaps with other settings. */
  static void settings(){ Ride r=live; if(r!=null) r.js("window.dash&&dash.fresh()"); }
  /** Google's own list of the programs that may show apps in a car. Anything else could read the person's places. */
  public HostValidator createHostValidator(){ return (getApplicationInfo().flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0?HostValidator.ALLOW_ALL_HOSTS_VALIDATOR:new HostValidator.Builder(this).addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample).build(); }
  public Session onCreateSession(){ return new Ride(this); }

  /** GPS stops when the phone's screen is off, unless a notification says that the app is at work. Android can refuse it, and then GPS may still run because the car shows the app. */
  void keep(String t){ try{ NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE); nm.createNotificationChannel(new NotificationChannel("car","On the car's screen",NotificationManager.IMPORTANCE_LOW));
      Notification n=new Notification.Builder(this,"car").setSmallIcon(R.drawable.st).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setCategory(Notification.CATEGORY_NAVIGATION).setContentTitle("Bushline is on your car's screen").setContentText(t).setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE)).build();
      if(Build.VERSION.SDK_INT>=29) startForeground(8,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(8,n); }catch(Exception e){} }

  /** What happens from connecting to the car until leaving it. */
  static class Ride extends Session implements LocationListener, SurfaceCallback {
    final Car s; final Handler h=new Handler(Looper.getMainLooper()); final ExecutorService net=Executors.newFixedThreadPool(6); final ConcurrentHashMap<Integer,byte[]> results=new ConcurrentHashMap<>();
    CarContext c; Store db; Serve serve; LocationManager lm; Say say; Home home; WebView w; Presentation p; VirtualDisplay d; int sw,sh,dpi; Rect seen=new Rect(), sure=new Rect(); boolean loaded; volatile boolean gone;
    JSONObject st=new JSONObject(); private boolean told; private String warn="",kept=""; private int asks; private final Map<Integer,Got> waits=new HashMap<>();
    interface Got { void got(JSONObject o); }
    Ride(Car s){ this.s=s; }
    public Screen onCreateScreen(Intent i){ c=getCarContext(); live=this; db=Store.get(c); serve=new Serve(c,db,net,results); lm=(LocationManager)c.getSystemService(Context.LOCATION_SERVICE); say=new Say(c); home=new Home(this);
      c.getCarService(AppManager.class).setSurfaceCallback(this);
      c.getCarService(NavigationManager.class).setNavigationManagerCallback(new NavigationManagerCallback(){ public void onStopNavigation(){ js("dash.stop()"); } }); // another app started guiding
      getLifecycle().addObserver(new DefaultLifecycleObserver(){ public void onDestroy(LifecycleOwner o){ end(); } });
      if(allowed()) listen(); MainActivity.car(); go(i); return home; }
    public void onNewIntent(Intent i){ go(i); }
    public void onCarConfigurationChanged(android.content.res.Configuration x){ night(); }
    void end(){ gone=true; if(live==this) live=null; lm.removeUpdates(this); blank(); say.end(); net.shutdownNow(); h.removeCallbacksAndMessages(null); s.stopForeground(true); MainActivity.car(); }

    /** "Navigate to…" from the car's assistant: a position, or words to look for. */
    private void go(Intent i){ Uri u=i==null?null:i.getData(); if(u==null||!"geo".equals(u.getScheme())) return; String t=u.getSchemeSpecificPart(),q=""; int k=t.indexOf('?'); if(k>=0) for(String a:t.substring(k+1).split("&")) if(a.startsWith("q=")) q=Uri.decode(a.substring(2).replace('+',' ')).trim();
      if(k>=0) t=t.substring(0,k); double[] at=null; String name=""; for(String x:new String[]{q,t}){ java.util.regex.Matcher m=java.util.regex.Pattern.compile("^(-?\\d+(?:\\.\\d+)?),\\s*(-?\\d+(?:\\.\\d+)?)(?:,[^(]*)?\\s*(?:\\((.*)\\))?$").matcher(x); if(m.find()){ double a=Double.parseDouble(m.group(1)),b=Double.parseDouble(m.group(2)); if((a!=0||b!=0)&&Math.abs(a)<=90&&Math.abs(b)<=180){ at=new double[]{b,a}; if(m.group(3)!=null) name=m.group(3); break; } } }
      final Screen n=at!=null?new Plan(this,"to",at[0]+","+at[1]+","+(name.isEmpty()?"Chosen place":name),name.isEmpty()?"Chosen place":name):q.isEmpty()?null:new Look(this,q); if(n!=null) h.post(new Runnable(){ public void run(){ if(gone) return; ScreenManager m=c.getCarService(ScreenManager.class); m.popToRoot(); m.push(n); }}); }

    /* ---- the map: the page on a display that the car shows ---- */
    public void onSurfaceAvailable(SurfaceContainer k){ if(k.getSurface()==null) return; if(d!=null&&k.getWidth()==sw&&k.getHeight()==sh&&k.getDpi()==dpi){ d.setSurface(k.getSurface()); return; }
      blank(); sw=k.getWidth(); sh=k.getHeight(); dpi=k.getDpi();
      d=((DisplayManager)c.getSystemService(Context.DISPLAY_SERVICE)).createVirtualDisplay("bushline",sw,sh,dpi,k.getSurface(),DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION|DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY); page(); }
    private void page(){ p=new Presentation(c,d.getDisplay()); loaded=false; w=new WebView(p.getContext()); w.setBackgroundColor(0xFF16231C); WebSettings o=w.getSettings(); o.setJavaScriptEnabled(true); o.setDomStorageEnabled(true); o.setAllowFileAccess(false); o.setAllowContentAccess(false); o.setTextZoom(100); o.setUseWideViewPort(true); o.setLoadWithOverviewMode(true);
      w.addJavascriptInterface(new Bridge(),"CarNative");
      w.setWebViewClient(new WebViewClient(){
        public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){ return true; }
        public void onPageFinished(WebView v,String u){ loaded=true; area(); night(); }
        public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail g){ h.post(new Runnable(){ public void run(){ if(gone||d==null) return; off(); page(); }}); return true; }
        public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){ try{ return serve.serve(r.getUrl()); }catch(Exception e){ return Serve.resp(504,"text/plain",new byte[0]); } }});
      p.setContentView(w); p.show(); w.loadUrl(MainActivity.ORIGIN+"/index.html?car"); }
    private void off(){ if(w!=null){ w.destroy(); w=null; } if(p!=null){ p.dismiss(); p=null; } }
    private void blank(){ off(); if(d!=null){ d.release(); d=null; } }
    public void onSurfaceDestroyed(SurfaceContainer k){ if(d!=null) d.setSurface(null); } // the page stays, so that coming back to it takes no time
    public void onVisibleAreaChanged(Rect r){ seen=new Rect(r); area(); }
    public void onStableAreaChanged(Rect r){ sure=new Rect(r); area(); }
    /** What the car's own parts leave free of the map. The stable area stays the same while buttons come and go, but on a small screen little can be left of it. */
    private void area(){ if(!loaded||sw==0) return; Rect r=sure.width()*3>=sw&&sure.height()*3>=sh?sure:seen; if(r.isEmpty()) return; float k=dpi/160f; js("dash.area("+Math.round(r.left/k)+","+Math.round(r.top/k)+","+Math.round((sw-r.right)/k)+","+Math.round((sh-r.bottom)/k)+")"); }
    private void night(){ if(loaded) js("dash.night("+c.isDarkMode()+")"); }
    public void onScroll(float x,float y){ js("dash.pan("+x*160/dpi+","+y*160/dpi+")"); }
    public void onFling(float x,float y){}
    public void onScale(float x,float y,float f){ if(f>0) js("dash.zoom("+f+","+x*160/dpi+","+y*160/dpi+")"); }
    public void onClick(float x,float y){}
    void js(final String t){ h.post(new Runnable(){ public void run(){ if(w!=null&&loaded) w.evaluateJavascript(t.startsWith("dash.")?"window.dash&&"+t:t,null); }}); }
    void ask(String what,String arg,Got g){ int id=++asks; waits.put(id,g); js("dash.ask("+id+","+JSONObject.quote(what)+","+JSONObject.quote(arg)+")"); }

    /* ---- GPS and what the page says ---- */
    boolean allowed(){ return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED; }
    void listen(){ s.keep("Tap to open it on the phone"); kept="Tap to open it on the phone"; try{ lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this); }catch(Exception e){} }
    public void onLocationChanged(Location l){ loc(l,false); }
    private void loc(Location l,boolean old){ js(MainActivity.fix(l,old)); }
    public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
    private void state(JSONObject o){ if(gone) return; boolean first=st.length()==0; st=o; if(first&&allowed()) try{ Location l=lm.getLastKnownLocation(LocationManager.GPS_PROVIDER); if(l!=null&&!o.optBoolean("gps")) loc(l,true); }catch(Exception e){}
      boolean on=o.optBoolean("on"); NavigationManager m=c.getCarService(NavigationManager.class);
      try{ if(on&&!told){ m.navigationStarted(); told=true; } else if(!on&&told){ m.navigationEnded(); told=false; }
        if(told) m.updateTrip(trip(o)); }catch(Exception e){} // the car's cluster is an extra
      String k=on?"Following "+o.optString("name"):"Tap to open it on the phone"; if(!k.equals(kept)&&allowed()){ kept=k; s.keep(k); }
      String v=o.optString("warn"),kind=v.replaceAll("[\\d.,]+ ?(km|mi|m|ft)?\\b",""); /* said once, not again for every metre closer */ if(!kind.equals(warn)){ warn=kind; if(!v.isEmpty()) CarToast.makeText(c,v,CarToast.LENGTH_LONG).show(); }
      home.invalidate(); }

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

    /* ---- turning what the page says into the car's own parts ---- */
    static Distance far(JSONArray a){ String u=a.optString(1); return Distance.create(Math.max(0,a.optDouble(0,0)),u.equals("m")?Distance.UNIT_METERS:u.equals("km1")?Distance.UNIT_KILOMETERS_P1:u.equals("km")?Distance.UNIT_KILOMETERS:u.equals("ft")?Distance.UNIT_FEET:u.equals("mi1")?Distance.UNIT_MILES_P1:Distance.UNIT_MILES); }
    static String words(JSONArray a){ String u=a.optString(1); double n=a.optDouble(0,0); return (n==Math.rint(n)?""+(long)n:""+n)+" "+u.replace("1",""); }
    private final Map<String,CarIcon> icons=new HashMap<>();
    /** Draws one of the page's 24 by 24 line pictures. */
    CarIcon icon(String path){ CarIcon i=icons.get(path); if(i!=null) return i; Bitmap b=Bitmap.createBitmap(144,144,Bitmap.Config.ARGB_8888); Canvas v=new Canvas(b); v.scale(6,6); Paint a=new Paint(Paint.ANTI_ALIAS_FLAG); a.setColor(0xFFFFFFFF); a.setStyle(Paint.Style.STROKE); a.setStrokeWidth(2.4f); a.setStrokeCap(Paint.Cap.ROUND); a.setStrokeJoin(Paint.Join.ROUND);
      android.graphics.Path q=androidx.core.graphics.PathParser.createPathFromPathData(spaced(path)); if(q!=null) v.drawPath(q,a); i=new CarIcon.Builder(IconCompat.createWithBitmap(b)).build(); icons.put(path,i); return i; }
    private static final java.util.regex.Pattern ARC=java.util.regex.Pattern.compile("(-?[\\d.]+)[ ,]+(-?[\\d.]+)[ ,]+(-?[\\d.]+)[ ,]+([01])[ ,]*([01])[ ,]*(-?\\d*\\.?\\d+)[ ,]*(-?\\d*\\.?\\d+)");
    /** The page writes the two flags of an arc together ("0 100 10"), as browsers allow. The library here wants a space after each. */
    static String spaced(String p){ java.util.regex.Matcher m=java.util.regex.Pattern.compile("[aA][^a-zA-Z]*").matcher(p); StringBuffer b=new StringBuffer(); while(m.find()) m.appendReplacement(b,m.group().charAt(0)+ARC.matcher(m.group().substring(1)).replaceAll("$1 $2 $3 $4 $5 $6 $7 ")); return m.appendTail(b).toString(); }
    private static int kind(String k,boolean cw,int ex){ switch(k){ case "l": return Maneuver.TYPE_TURN_NORMAL_LEFT; case "r": return Maneuver.TYPE_TURN_NORMAL_RIGHT; case "sll": return Maneuver.TYPE_TURN_SLIGHT_LEFT; case "slr": return Maneuver.TYPE_TURN_SLIGHT_RIGHT; case "shl": return Maneuver.TYPE_TURN_SHARP_LEFT; case "shr": return Maneuver.TYPE_TURN_SHARP_RIGHT;
      case "s": return Maneuver.TYPE_STRAIGHT; case "u": return cw?Maneuver.TYPE_U_TURN_RIGHT:Maneuver.TYPE_U_TURN_LEFT; case "kl": return Maneuver.TYPE_KEEP_LEFT; case "kr": return Maneuver.TYPE_KEEP_RIGHT; case "exl": return Maneuver.TYPE_OFF_RAMP_SLIGHT_LEFT; case "exr": return Maneuver.TYPE_OFF_RAMP_SLIGHT_RIGHT; case "ml": return Maneuver.TYPE_MERGE_LEFT; case "mr": return Maneuver.TYPE_MERGE_RIGHT;
      case "ra": return ex>0?(cw?Maneuver.TYPE_ROUNDABOUT_ENTER_AND_EXIT_CW:Maneuver.TYPE_ROUNDABOUT_ENTER_AND_EXIT_CCW):cw?Maneuver.TYPE_ROUNDABOUT_ENTER_CW:Maneuver.TYPE_ROUNDABOUT_ENTER_CCW; case "el": return Maneuver.TYPE_DESTINATION_LEFT; case "er": return Maneuver.TYPE_DESTINATION_RIGHT; case "end": return Maneuver.TYPE_DESTINATION; default: return Maneuver.TYPE_UNKNOWN; } }
    Step step(JSONObject t){ int ex=t.optInt("ex"); Maneuver.Builder m=new Maneuver.Builder(kind(t.optString("ic"),t.optBoolean("cw"),ex)).setIcon(icon(t.optString("svg"))); if(ex>0&&t.optString("ic").equals("ra")) m.setRoundaboutExitNumber(ex);
      String cue=t.optString("say"); Step.Builder b=new Step.Builder(cue.isEmpty()?"Continue":cue).setManeuver(m.build()); String r=t.optString("road"); if(!r.isEmpty()) b.setRoad(r); return b.build(); }
    /** Nothing where the time isn't known, as on most trails: Android Auto has no way to show a distance left without an arrival time. */
    static TravelEstimate left(JSONObject o){ long n=o.optLong("secs",-1); JSONArray f=o.optJSONArray("left"); if(f==null) return null; TravelEstimate.Builder b=new TravelEstimate.Builder(far(f),DateTimeWithZone.create(System.currentTimeMillis()+Math.max(0,n)*1000,TimeZone.getDefault())); return b.setRemainingTimeSeconds(n>=0?n:TravelEstimate.REMAINING_TIME_UNKNOWN).build(); }
    private androidx.car.app.navigation.model.Trip trip(JSONObject o){ androidx.car.app.navigation.model.Trip.Builder b=new androidx.car.app.navigation.model.Trip.Builder(); JSONObject t=o.optJSONObject("turn"); TravelEstimate e=left(o); if(e!=null) b.addDestination(new Destination.Builder().setName(o.optString("name","Route")).build(),e);
      if(t==null) return b.setLoading(true).build(); return b.addStep(step(t),new TravelEstimate.Builder(far(o.optJSONArray("dist")),DateTimeWithZone.create(System.currentTimeMillis(),TimeZone.getDefault())).setRemainingTimeSeconds(TravelEstimate.REMAINING_TIME_UNKNOWN).build()).build(); }
    Action button(String title,OnClickListener l){ return new Action.Builder().setTitle(title).setOnClickListener(l).build(); }
    Action picture(String path,OnClickListener l){ return new Action.Builder().setIcon(icon(path)).setOnClickListener(l).build(); }
    void open(Screen n){ c.getCarService(ScreenManager.class).push(n); }
    /** Zoom, back to the vehicle, and on screens that can only be tapped a switch for moving the map. */
    ActionStrip tools(){ return new ActionStrip.Builder().addAction(Action.PAN).addAction(picture("M12 3v4M12 17v4M3 12h4M17 12h4M12 7a5 5 0 100 10 5 5 0 000-10z",new OnClickListener(){ public void onClick(){ js("dash.look()"); }}))
      .addAction(picture("M12 5v14M5 12h14",new OnClickListener(){ public void onClick(){ js("dash.zoom(2,-1,-1)"); }})).addAction(picture("M5 12h14",new OnClickListener(){ public void onClick(){ js("dash.zoom(.5,-1,-1)"); }})).build(); }
  }

  /** The map, with the next turn while a route is followed. */
  static class Home extends Screen { final Ride r; Home(Ride r){ super(r.c); this.r=r; }
    public Template onGetTemplate(){ if(!r.allowed()) return new MessageTemplate.Builder("Bushline needs your precise location to show where you are and to guide you. Allow it on your phone.").setTitle("Bushline").setHeaderAction(Action.APP_ICON)
        .addAction(r.button("Allow on phone",ParkedOnlyOnClickListener.create(new OnClickListener(){ public void onClick(){ r.c.requestPermissions(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION),new OnRequestPermissionsListener(){ public void onRequestPermissionsResult(List<String> y,List<String> n){ if(r.allowed()) r.listen(); invalidate(); }}); }}))).build();
      final JSONObject o=r.st; final boolean on=o.optBoolean("on"); NavigationTemplate.Builder b=new NavigationTemplate.Builder(); ActionStrip.Builder a=new ActionStrip.Builder();
      if(on) a.addAction(r.button(o.optInt("end")==1?"Done":"End",new OnClickListener(){ public void onClick(){ r.js("dash.stop()"); }}));
      OnClickListener find=new OnClickListener(){ public void onClick(){ r.open(new Look(r,"")); }}; if(on) a.addAction(r.picture("M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21",find));
      else a.addAction(r.button("Search",find)).addAction(r.button("My Places",new OnClickListener(){ public void onClick(){ r.open(new Pick(r,"saved","My Places")); }})).addAction(r.button("Trails",new OnClickListener(){ public void onClick(){ r.open(new Pick(r,"near","Trails near me")); }}));
      b.setActionStrip(a.build()); if(r.c.getCarAppApiLevel()>=2) b.setMapActionStrip(r.tools());
      String need=o.optString("need"); JSONObject t=o.optJSONObject("turn");
      if(!need.isEmpty()) b.setNavigationInfo(new MessageInfo.Builder(need).build());
      else if(o.length()==0) b.setNavigationInfo(new RoutingInfo.Builder().setLoading(true).build());
      else if(!on){ if(!o.optBoolean("gps")) b.setNavigationInfo(new MessageInfo.Builder("Waiting for GPS").build()); }
      else if(o.optInt("end")==1) b.setNavigationInfo(new MessageInfo.Builder("You have arrived").setText(o.optString("name")).build());
      else if(o.optInt("off")==1) b.setNavigationInfo(new MessageInfo.Builder("Off the route").setText(o.optString("msg")).build());
      else if(t!=null){ RoutingInfo.Builder i=new RoutingInfo.Builder().setCurrentStep(r.step(t),Ride.far(o.optJSONArray("dist"))); JSONObject n=o.optJSONObject("then"); if(n!=null) i.setNextStep(r.step(n)); b.setNavigationInfo(i.build()); if(o.optLong("secs",-1)>=0) b.setDestinationTravelEstimate(Ride.left(o)); }
      else b.setNavigationInfo(new MessageInfo.Builder("Waiting for GPS").setText(o.optString("name")).build());
      return b.build(); } }

  /** Rows of places: a name, how far, and a word on what it is. */
  static ItemList rows(final Ride r,JSONObject o,String none){ ItemList.Builder l=new ItemList.Builder(); JSONArray a=o==null?null:o.optJSONArray("rows"); if(a==null||a.length()==0) return l.setNoItemsMessage(o==null?none:o.optString("why",none)).build();
    int max=r.c.getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST); for(int i=0;i<a.length()&&i<max;i++){ final int k=i; final JSONObject x=a.optJSONObject(i); final String n=x.optString("t").trim().isEmpty()?"No name":x.optString("t"); Row.Builder b=new Row.Builder().setTitle(n); JSONArray f=x.optJSONArray("d"); String t=x.optString("s");
      if(f!=null){ android.text.SpannableString p=new android.text.SpannableString(t.isEmpty()?" ":"  ·  "+t); p.setSpan(DistanceSpan.create(Ride.far(f)),0,1,0); b.addText(p); } else if(!t.isEmpty()) b.addText(t);
      l.addItem(b.setBrowsable(true).setOnClickListener(new OnClickListener(){ public void onClick(){ r.open(new Plan(r,"plan",""+k,n)); }}).build()); } return l.build(); }

  /** My Places, or the trails near here. */
  static class Pick extends Screen implements Ride.Got { final Ride r; final String title; JSONObject got; Pick(Ride r,String what,String title){ super(r.c); this.r=r; this.title=title; r.ask(what,"",this); }
    public void got(JSONObject o){ got=o; invalidate(); }
    public Template onGetTemplate(){ ListTemplate.Builder b=new ListTemplate.Builder().setTitle(title).setHeaderAction(Action.BACK); return (got==null?b.setLoading(true):b.setSingleList(rows(r,got,"Nothing here yet."))).build(); } }

  /** Search by voice or with the car's own keyboard, which Android Auto only opens while parked. */
  static class Look extends Screen implements Ride.Got, SearchTemplate.SearchCallback { final Ride r; final String first; JSONObject got; boolean busy; Look(Ride r,String q){ super(r.c); this.r=r; first=q; if(!q.isEmpty()) onSearchSubmitted(q); }
    public void got(JSONObject o){ if("Stopped".equals(o.optString("why"))) return; got=o; busy=false; invalidate(); }
    public void onSearchTextChanged(String t){} public void onSearchSubmitted(String t){ if(t.trim().isEmpty()) return; busy=true; r.ask("find",t.trim(),this); invalidate(); }
    public Template onGetTemplate(){ SearchTemplate.Builder b=new SearchTemplate.Builder(this).setHeaderAction(Action.BACK).setSearchHint("Trail, place or address").setShowKeyboardByDefault(first.isEmpty()); if(!first.isEmpty()) b.setInitialSearchText(first); return (busy?b.setLoading(true):b.setItemList(rows(r,got,"Trails, places, addresses and coordinates"))).build(); } }

  /** The way to a place on the map, and Go. */
  static class Plan extends Screen implements Ride.Got { final Ride r; final String name; JSONObject got; boolean went; Plan(final Ride r,String what,String arg,String name){ super(r.c); this.r=r; this.name=name; r.ask(what,arg,this);
      getLifecycle().addObserver(new DefaultLifecycleObserver(){ public void onDestroy(LifecycleOwner o){ if(!went) r.js("dash.drop()"); } }); }
    public void got(JSONObject o){ got=o; invalidate(); }
    public Template onGetTemplate(){ if(got!=null&&got.has("why")) return new MessageTemplate.Builder(got.optString("why")).setTitle(name).setHeaderAction(Action.BACK).build();
      RoutePreviewNavigationTemplate.Builder b=new RoutePreviewNavigationTemplate.Builder().setTitle(name).setHeaderAction(Action.BACK); if(got==null) return b.setLoading(true).build();
      long n=got.optLong("secs",-1); android.text.SpannableString t=new android.text.SpannableString(n>=0?"  ·   ":" "); if(n>=0){ t.setSpan(DurationSpan.create(n),0,1,0); t.setSpan(DistanceSpan.create(Ride.far(got.optJSONArray("len"))),5,6,0); } else t.setSpan(DistanceSpan.create(Ride.far(got.optJSONArray("len"))),0,1,0);
      Row.Builder w=new Row.Builder().setTitle(t); String note=got.optString("note"); w.addText(note.isEmpty()?"Check signs and conditions. Turn back if in doubt.":note);
      return b.setItemList(new ItemList.Builder().addItem(w.build()).setOnSelectedListener(new ItemList.OnSelectedListener(){ public void onSelected(int i){} }).build())
        .setNavigateAction(new Action.Builder().setTitle("Go").setOnClickListener(new OnClickListener(){ public void onClick(){ went=true; r.js("dash.go()"); r.c.getCarService(ScreenManager.class).popToRoot(); }}).build()).build(); } }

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
