package app.bushline;
import android.app.*; import android.content.*; import android.content.pm.ServiceInfo; import android.location.*; import android.os.*;

/** Records the GPS track with the screen off. Each point goes straight to disk, so a crash or dead battery loses nothing already recorded. */
public class RecService extends Service implements LocationListener {
  private PowerManager.WakeLock wl; private long rec; private LocationManager lm;
  static SharedPreferences prefs(Context c){ return c.getSharedPreferences("s",0); }
  public IBinder onBind(Intent i){ return null; }
  public int onStartCommand(Intent in,int f,int id){
    rec=prefs(this).getLong("rec",0); if(rec==0){ stopSelf(); return START_NOT_STICKY; }
    try{
      NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
      nm.createNotificationChannel(new NotificationChannel("rec","Track recording",NotificationManager.IMPORTANCE_LOW));
      PendingIntent p=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
      Notification n=new Notification.Builder(this,"rec").setSmallIcon(R.drawable.st).setContentTitle("Recording your track").setContentText("Tap to open Bushline").setOngoing(true).setContentIntent(p).build();
      if(Build.VERSION.SDK_INT>=29) startForeground(1,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(1,n);
      if(wl==null){ wl=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"bushline:rec"); wl.acquire(24*3600000L); }
      if(lm==null){ lm=(LocationManager)getSystemService(LOCATION_SERVICE); lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,4,this); }
    }catch(Exception e){ paused(); stopSelf(); return START_NOT_STICKY; }
    return START_STICKY;
  }
  /** Android can refuse to restart GPS in the background, so say so rather than stop silently. */
  private void paused(){ try{ NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    nm.createNotificationChannel(new NotificationChannel("warn","Recording problems",NotificationManager.IMPORTANCE_HIGH));
    nm.notify(2,new Notification.Builder(this,"warn").setSmallIcon(R.drawable.st).setContentTitle("Track recording paused").setContentText("Tap to open Bushline and resume").setAutoCancel(true).setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE)).build()); }catch(Exception e){} }
  public void onLocationChanged(Location l){
    if(l.hasAccuracy()&&l.getAccuracy()>35) return;
    Store.get(this).pt(rec,l.getTime(),l.getLongitude(),l.getLatitude(),l.hasAltitude()?l.getAltitude():0,l.getSpeed(),l.getAccuracy()); }
  public void onProviderEnabled(String p){} public void onProviderDisabled(String p){} public void onStatusChanged(String p,int s,Bundle b){}
  public void onDestroy(){ if(lm!=null) lm.removeUpdates(this); if(wl!=null&&wl.isHeld()) wl.release(); super.onDestroy(); }
}
