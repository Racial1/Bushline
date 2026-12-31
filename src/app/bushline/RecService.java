package app.bushline;
import android.app.*; import android.content.*; import android.content.pm.ServiceInfo; import android.location.*; import android.os.*;

/** Records the GPS track with the screen off. Each point goes straight to disk, so a crash or dead battery loses nothing already recorded. */
public class RecService extends Service implements LocationListener {
  private PowerManager.WakeLock wl; private long rec; private LocationManager lm;
  static SharedPreferences prefs(Context c){ return c.getSharedPreferences("s",0); }
  /** Pausing stops GPS but keeps the service up, so Resume also works from the notification with the screen off. The pause goes into the log as a row
      with accuracy -1, and resuming as -2, so the times survive a crash and the table stays the same for older recordings. */
  static synchronized void pause(Context c,boolean on){ SharedPreferences p=prefs(c); long r=p.getLong("rec",0); if(r==0||p.getBoolean("paused",false)==on) return;
    p.edit().putBoolean("paused",on).commit(); Store.get(c).pt(r,System.currentTimeMillis(),0,0,0,0,on?-1:-2);
    try{ c.startService(new Intent(c,RecService.class)); }catch(Exception e){} }
  public IBinder onBind(Intent i){ return null; }
  public int onStartCommand(Intent in,int f,int id){
    rec=prefs(this).getLong("rec",0); if(rec==0){ stopSelf(); return START_NOT_STICKY; }
    if(in!=null&&in.hasExtra("pause")){ pause(this,in.getBooleanExtra("pause",false)); return START_STICKY; } // the call above starts this again to apply it
    boolean off=prefs(this).getBoolean("paused",false);
    try{
      NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
      nm.createNotificationChannel(new NotificationChannel("rec","Track recording",NotificationManager.IMPORTANCE_LOW));
      PendingIntent p=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
      Notification n=new Notification.Builder(this,"rec").setSmallIcon(R.drawable.st).setContentTitle(off?"Recording paused":"Recording your track").setContentText("Tap to open Bushline").setOngoing(true).setContentIntent(p)
        .addAction(new Notification.Action.Builder(null,off?"Resume":"Pause",PendingIntent.getService(this,off?2:1,new Intent(this,RecService.class).setAction(off?"resume":"pause").putExtra("pause",!off),PendingIntent.FLAG_IMMUTABLE)).build()).build();
      if(Build.VERSION.SDK_INT>=29) startForeground(1,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(1,n);
      if(off){ rest(); return START_STICKY; }
      if(wl==null){ wl=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"bushline:rec"); wl.acquire(24*3600000L); }
      if(lm==null){ lm=(LocationManager)getSystemService(LOCATION_SERVICE); lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,4,this); }
    }catch(Exception e){ if(!off) stopped(); stopSelf(); return START_NOT_STICKY; }
    return START_STICKY;
  }
  /** Android can refuse to restart GPS in the background, so say so rather than stop silently. */
  private void stopped(){ try{ NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    nm.createNotificationChannel(new NotificationChannel("warn","Recording problems",NotificationManager.IMPORTANCE_HIGH));
    nm.notify(2,new Notification.Builder(this,"warn").setSmallIcon(R.drawable.st).setContentTitle("Track recording stopped").setContentText("Tap to open Bushline and carry on").setAutoCancel(true).setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE)).build()); }catch(Exception e){} }
  public void onLocationChanged(Location l){
    if(l.hasAccuracy()&&l.getAccuracy()>35) return;
    Store.get(this).pt(rec,l.getTime(),l.getLongitude(),l.getLatitude(),l.hasAltitude()?l.getAltitude():0,l.getSpeed(),l.getAccuracy()); }
  public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
  private void rest(){ if(lm!=null) lm.removeUpdates(this); lm=null; if(wl!=null&&wl.isHeld()) wl.release(); wl=null; }
  public void onDestroy(){ rest(); super.onDestroy(); }
}
