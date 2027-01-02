package app.bushline;
import android.content.*; import android.content.pm.*; import android.database.Cursor; import android.net.Uri; import android.os.*;
import java.io.*;
/** Android Auto only shows an app like this one when the phone has noted Google Play as the place it came from. People who want Bushline in their car install it with a tool that has
    Android's own installer write that note (docs/ANDROID-AUTO.md). Every later install replaces the note, so an update from inside the app has to ask for the same one, or Bushline would be gone from the car.
    This is only done for someone who already chose it. It is also what hands the downloaded update to the installer: that one file and nothing else. */
public class Mark extends ContentProvider {
  static final String PLAY="com.android.vending";
  /** "keep": Android's installer wrote the note, so it can do so again. "lose": another tool did, in a way an app can't repeat. */
  static String now(Context c){ PackageManager m=c.getPackageManager(); String n=c.getPackageName();
    try{ if(Build.VERSION.SDK_INT<30) return PLAY.equals(m.getInstallerPackageName(n))?"keep":""; InstallSourceInfo i=m.getInstallSourceInfo(n); String by=i.getInstallingPackageName(),ask=i.getInitiatingPackageName(); return !PLAY.equals(by)?"":ask!=null&&ask.endsWith(".packageinstaller")?"keep":"lose"; }catch(Exception e){ return ""; } }
  static Intent update(Context c){ return new Intent(Intent.ACTION_INSTALL_PACKAGE).setDataAndType(Uri.parse("content://"+c.getPackageName()+".update/Bushline.apk"),"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).putExtra(Intent.EXTRA_INSTALLER_PACKAGE_NAME,PLAY).putExtra(Intent.EXTRA_RETURN_RESULT,true); }
  private File file(){ return new File(getContext().getCacheDir(),"update.apk"); }
  public boolean onCreate(){ return true; }
  public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException { if(!"r".equals(mode)||!"/Bushline.apk".equals(u.getPath())) throw new FileNotFoundException(); return ParcelFileDescriptor.open(file(),ParcelFileDescriptor.MODE_READ_ONLY); }
  public String getType(Uri u){ return "application/vnd.android.package-archive"; }
  public Cursor query(Uri u,String[] p,String s,String[] a,String o){ android.database.MatrixCursor c=new android.database.MatrixCursor(new String[]{android.provider.OpenableColumns.DISPLAY_NAME,android.provider.OpenableColumns.SIZE}); c.addRow(new Object[]{"Bushline.apk",file().length()}); return c; }
  public Uri insert(Uri u,ContentValues v){ return null; } public int delete(Uri u,String s,String[] a){ return 0; } public int update(Uri u,ContentValues v,String s,String[] a){ return 0; }
}
