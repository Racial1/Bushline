package app.bushline;
import android.app.*; import android.content.*; import android.content.pm.ServiceInfo; import android.location.*; import android.os.*;

/** Records the GPS track with the screen off. Each point goes straight to disk, so a crash or dead battery loses nothing already recorded. */
public class RecService extends Service implements LocationListener {
  private PowerManager.WakeLock wl; private long rec; private LocationManager lm;
  private Trip trip; private long read; private boolean due,hidden; private final Handler h=new Handler(Looper.getMainLooper()); private String said="";
  static SharedPreferences prefs(Context c){ return c.getSharedPreferences("s",0); }
  /** Pausing stops GPS but keeps the service up, so Resume also works from the notification with the screen off. The pause goes into the log as a row
      with accuracy -1, and resuming as -2, so the times survive a crash and the table stays the same for older recordings. */
  static synchronized void pause(Context c,boolean on){ SharedPreferences p=prefs(c); long r=p.getLong("rec",0); if(r==0||p.getBoolean("paused",false)==on) return;
    p.edit().putBoolean("paused",on).commit(); Store.get(c).pt(r,System.currentTimeMillis(),0,0,0,0,on?-1:-2);
    try{ c.startService(new Intent(c,RecService.class)); }catch(Exception e){} }
  public IBinder onBind(Intent i){ return null; }
  public int onStartCommand(Intent in,int f,int id){
    rec=prefs(this).getLong("rec",0); if(rec==0){ stopSelf(); return START_NOT_STICKY; }
    if(in!=null&&"hide".equals(in.getAction())){ hidden=true; return START_STICKY; }
    if(in!=null&&in.hasExtra("pause")){ pause(this,in.getBooleanExtra("pause",false)); return START_STICKY; } // the call above starts this again to apply it
    boolean off=prefs(this).getBoolean("paused",false);
    try{
      ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(new NotificationChannel("rec","Track recording",NotificationManager.IMPORTANCE_LOW));
      hidden=false; Notification n=note(off);
      if(Build.VERSION.SDK_INT>=29) startForeground(1,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(1,n);
      if(off){ rest(); return START_STICKY; }
      if(wl==null){ wl=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"bushline:rec"); wl.acquire(24*3600000L); }
      if(lm==null){ lm=(LocationManager)getSystemService(LOCATION_SERVICE); lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,4,this); }
    }catch(Exception e){ if(!off) stopped(); stopSelf(); return START_NOT_STICKY; }
    return START_STICKY;
  }
  private PendingIntent call(String what,int code){ Intent i=new Intent(this,RecService.class).setAction(what); if(!what.equals("hide")) i.putExtra("pause",what.equals("pause")); return PendingIntent.getService(this,code,i,PendingIntent.FLAG_IMMUTABLE); }
  /** The distance is read from the log, as the Record screen does. The time is a clock that Android itself keeps running, so it costs nothing and never lags. */
  private Notification note(boolean off){ String d=""; long now=System.currentTimeMillis();
    try{ if(trip==null||tripOf!=rec){ trip=new Trip(); tripOf=rec; read=0; } read=Store.get(this).read(rec,read,trip); d=Trip.dist(trip.metres(),miles()); }catch(Exception e){} // the recording itself matters more than its figures
    long gone=trip==null?0:(off&&trip.paused!=0?trip.paused:now)-rec-trip.off; said=d;
    Notification.Builder b=new Notification.Builder(this,"rec").setGroup("rec").setSmallIcon(R.drawable.st).setOnlyAlertOnce(true).setOngoing(true).setDeleteIntent(call("hide",3))
      .setContentTitle(off?"Recording paused":d.isEmpty()?"Recording your track":d+" recorded").setContentText(off?(d.isEmpty()?"":d+" in ")+Trip.hm(gone)+" (h:mm) so far":"Tap to open Bushline").setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE))
      .addAction(new Notification.Action.Builder(null,off?"Resume":"Pause",call(off?"resume":"pause",off?2:1)).build());
    if(off) b.setShowWhen(false); else b.setShowWhen(true).setUsesChronometer(true).setWhen(now-gone);
    return b.build(); }
  private long tripOf;
  /** Distance in miles or kilometres, as picked in Settings. */
  private boolean miles() throws Exception { java.io.InputStream i=Store.get(this).kv("set/ui"); if(i==null) return false; org.json.JSONObject o=new org.json.JSONObject(new String(Pack.all(i),"UTF-8")); String u=o.optString("units"); return "imp".equals(u.equals("mix")?o.optString("uD"):u); }
  /** A new distance is shown within five seconds. Nothing is redrawn while it stays the same, or after the person swiped the notification away. */
  private void soon(){ if(due||hidden) return; due=true; h.postDelayed(new Runnable(){ public void run(){ due=false; if(lm==null||hidden) return; String was=said; Notification n=note(false); if(!said.equals(was)) ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(1,n); }},5000); }
  /** Android can refuse to restart GPS in the background, so say so rather than stop silently. */
  private void stopped(){ try{ NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    nm.createNotificationChannel(new NotificationChannel("warn","Recording problems",NotificationManager.IMPORTANCE_HIGH));
    nm.notify(2,new Notification.Builder(this,"warn").setSmallIcon(R.drawable.st).setContentTitle("Track recording stopped").setContentText("Tap to open Bushline and carry on").setAutoCancel(true).setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE)).build()); }catch(Exception e){} }
  public void onLocationChanged(Location l){
    if(l.hasAccuracy()&&l.getAccuracy()>35) return;
    Store.get(this).pt(rec,l.getTime(),l.getLongitude(),l.getLatitude(),l.hasAltitude()?l.getAltitude():0,l.getSpeed(),l.getAccuracy()); soon(); }
  public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
  private void rest(){ if(lm!=null) lm.removeUpdates(this); lm=null; if(wl!=null&&wl.isHeld()) wl.release(); wl=null; }
  public void onDestroy(){ rest(); h.removeCallbacksAndMessages(null); super.onDestroy(); }
}
