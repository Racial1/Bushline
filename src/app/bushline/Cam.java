package app.bushline;
import android.content.*; import android.database.*; import android.net.Uri; import android.os.ParcelFileDescriptor; import android.provider.OpenableColumns;
import java.io.*;

/** Lends the phone's camera app one file to put a photo in, so Bushline needs no camera permission and the photo lands nowhere else. Closed to every app that wasn't handed the address. */
public class Cam extends ContentProvider {
  static File file(Context c){ return new File(c.getCacheDir(),"cam.jpg"); }
  static Uri uri(Context c){ return Uri.parse("content://"+c.getPackageName()+".cam/photo.jpg"); }
  public boolean onCreate(){ return true; }
  public String getType(Uri u){ return "image/jpeg"; }
  public ParcelFileDescriptor openFile(Uri u,String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(getContext()),ParcelFileDescriptor.parseMode(mode)|(mode.contains("w")?ParcelFileDescriptor.MODE_CREATE:0)); }
  public Cursor query(Uri u,String[] p,String s,String[] a,String o){ if(p==null) p=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}; MatrixCursor c=new MatrixCursor(p,1); Object[] r=new Object[p.length];
    for(int i=0;i<p.length;i++) r[i]=p[i].equals(OpenableColumns.DISPLAY_NAME)?"photo.jpg":p[i].equals(OpenableColumns.SIZE)?(Object)file(getContext()).length():null; c.addRow(r); return c; }
  public Uri insert(Uri u,ContentValues v){ return null; }
  public int delete(Uri u,String s,String[] a){ return 0; }
  public int update(Uri u,ContentValues v,String s,String[] a){ return 0; }
}
