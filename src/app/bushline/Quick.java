package app.bushline;
import android.app.Activity; import android.content.Intent; import android.os.Bundle;
/** Where the icon's shortcuts and the app's own notifications arrive. Android starts a shortcut by closing everything in its task, which would end a download,
    so this screen without a window has a task of its own and hands the request on to the one that is open. It is closed to other apps, so none of them can start a recording. */
public class Quick extends Activity {
  private static String ask;
  static synchronized String take(){ String a=ask; ask=null; return a; }
  private static synchronized void put(String a){ ask=a; }
  public void onCreate(Bundle b){ super.onCreate(b); String a=getIntent().getAction(); if(b==null&&a!=null) put(a.substring(a.lastIndexOf('.')+1)); startActivity(new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); finish(); }
}
