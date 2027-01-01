package app.bushline;
import android.app.*; import android.content.*; import android.content.pm.ServiceInfo; import android.os.*;

/** Keeps the app running while something downloads, so that the person can use other apps or lock the phone. The download itself is run by the page and MainActivity, as before.
    What it says comes from dl.tell() in phone.js. All of it runs on the main thread. */
public class DlService extends Service {
  private static String text=""; private static int pc; private static boolean want; private static DlService me; private PowerManager.WakeLock wl;
  private static final long QUIET=900000; // without news for this long the page is gone, and nothing is downloading any more
  private final Handler h=new Handler(Looper.getMainLooper()); private final Runnable lost=new Runnable(){ public void run(){ off(DlService.this); }};
  /** Starts, or changes what the notification says. p: percent, or -1 when it isn't known. */
  static void on(Context c,String t,int p){ text=t; pc=p; if(want&&me!=null){ me.show(); return; } if(want) return; want=true;
    try{ c.startForegroundService(new Intent(c,DlService.class)); }catch(Exception e){ want=false; } } // Android refuses this to an app that isn't on the screen. The download then goes on for as long as it is let.
  /** A service that hasn't come up yet must do so first, or Android counts it as a crash. onStartCommand sees to it. */
  static void off(Context c){ want=false; if(me!=null) me.stopSelf(); }
  public IBinder onBind(Intent i){ return null; }
  public int onStartCommand(Intent in,int f,int id){
    if(in!=null&&"stop".equals(in.getAction())){ MainActivity a=MainActivity.live; if(a!=null) a.js("nat.dlStop()"); else off(this); if(me==null) stopSelf(); return START_NOT_STICKY; }
    me=this; channels(this);
    try{ if(Build.VERSION.SDK_INT>=29) startForeground(3,note(),ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(3,note()); }catch(Exception e){ want=false; }
    if(!want){ stopSelf(); return START_NOT_STICKY; }
    wl=((PowerManager)getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"bushline:dl"); wl.setReferenceCounted(false); hold();
    return START_NOT_STICKY; }
  private void hold(){ if(wl!=null) wl.acquire(QUIET); h.removeCallbacks(lost); h.postDelayed(lost,QUIET); }
  private void show(){ hold(); ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(3,note()); }
  private Notification note(){ return new Notification.Builder(this,"dl").setGroup("dl").setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle("Downloading").setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setOnlyAlertOnce(true).setOngoing(true).setShowWhen(false).setProgress(100,Math.max(0,pc),pc<0)
      .setContentIntent(open(this,"app.bushline.DOWNLOADS")).addAction(new Notification.Action.Builder(null,"Stop",PendingIntent.getService(this,1,new Intent(this,DlService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE)).build()).build(); }
  static void channels(Context c){ NotificationManager m=(NotificationManager)c.getSystemService(NOTIFICATION_SERVICE); m.createNotificationChannel(new NotificationChannel("dl","Downloads in progress",NotificationManager.IMPORTANCE_LOW)); m.createNotificationChannel(new NotificationChannel("dlend","Finished downloads",NotificationManager.IMPORTANCE_DEFAULT)); }
  static PendingIntent open(Context c,String action){ return PendingIntent.getActivity(c,0,new Intent(c,Quick.class).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),PendingIntent.FLAG_IMMUTABLE); }
  /** How a download ended, for someone who is not looking at the app. */
  static void tell(Context c,String title,String t,String action){ try{ channels(c); ((NotificationManager)c.getSystemService(NOTIFICATION_SERVICE)).notify(4,new Notification.Builder(c,"dlend").setSmallIcon(R.drawable.st).setContentTitle(title).setContentText(t).setStyle(new Notification.BigTextStyle().bigText(t)).setAutoCancel(true).setContentIntent(open(c,action)).build()); }catch(Exception e){} }
  /** Swiping the app away closes the page that runs the download. What is here stays, and dl.again() in phone.js picks up the rest. */
  static void cut(Context c){ if(want) tell(c,"Download paused","Bushline was closed. Tap to carry on.","app.bushline.CARRY"); off(c); }
  public void onTaskRemoved(Intent i){ cut(this); }
  public void onDestroy(){ me=null; h.removeCallbacksAndMessages(null); if(wl!=null&&wl.isHeld()) wl.release(); super.onDestroy(); }
}
