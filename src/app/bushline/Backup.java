package app.bushline;
import android.app.*; import android.app.job.*; import android.content.*; import android.database.Cursor; import android.database.sqlite.*; import android.net.Uri; import android.os.*;
import android.provider.DocumentsContract; import android.provider.DocumentsContract.Document; import android.util.Base64;
import java.io.*; import java.security.*; import java.text.SimpleDateFormat; import java.util.*; import org.json.*;

/** Saves waypoints, routes, tracks, photos and trail reports to a folder the person picked, as a locked file (see Vault), and loads such a file again.
    The settings are kept apart from the database, so Android's own backup never carries the key to the file. */
final class Backup {
  static final int JOB=11, KEEP=5; static final long DAY=86400000L;
  private static final Object LOCK=new Object(); static volatile boolean busy;
  /** Nothing else is ever loaded from a file: a setting such as where updates come from must not be changeable this way. */
  static boolean ours(String k){ return k.matches("(wp|rte|trk|trkd|ph|rep)/[A-Za-z0-9_.-]{1,64}"); }
  static SharedPreferences prefs(Context c){ return c.getSharedPreferences("bk",0); }
  static final class Stopped extends IOException {}
  static final class Full extends Vault.Wrong { Full(){ super("Not enough free space on this phone"); } }
  static boolean full(Throwable e){ return e instanceof Full||e instanceof SQLiteFullException||(""+e+e.getCause()).contains("ENOSPC"); }
  static final long SPARE=100L<<20; // left free, so recording a track never runs out of room because of a backup
  interface Halt { boolean now(); }

  static String state(Context c){ SharedPreferences p=prefs(c); JSONObject o=new JSONObject();
    try{ o.put("on",p.getBoolean("on",false)).put("folder",p.contains("tree")?p.getString("folder",""):"").put("every",p.getInt("every",1)).put("ok",p.getLong("ok",0)).put("saved",p.getLong("saved",0)).put("size",p.getLong("size",0)).put("err",p.getString("err","")).put("busy",busy).put("copy",p.getBoolean("on",false)&&last(p)!=null); }catch(JSONException e){}
    return o.toString(); }

  /* ---- the folder ---- */
  static void folder(Context c,Uri tree) throws IOException { synchronized(LOCK){ ContentResolver r=c.getContentResolver(); SharedPreferences p=prefs(c); String old=p.getString("tree","");
    try{ r.takePersistableUriPermission(tree,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }catch(SecurityException e){ throw new IOException("Bushline may not write to that folder. Choose another one."); }
    if(old.equals(tree.toString())){ p.edit().remove("sum").commit(); return; }
    part(c,p); p.edit().putString("tree",tree.toString()).putString("folder",name(r,home(tree))).remove("sum").remove("files").remove("saved").remove("size").remove("err").commit(); // files in the old folder stay there
    if(!old.isEmpty()) try{ r.releasePersistableUriPermission(Uri.parse(old),Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION); }catch(Exception e){} } }
  private static Uri home(Uri tree){ return DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree)); }
  static String name(ContentResolver r,Uri u){ try{ Cursor q=r.query(u,new String[]{Document.COLUMN_DISPLAY_NAME},null,null,null); if(q!=null) try{ if(q.moveToFirst()&&q.getString(0)!=null) return q.getString(0); }finally{ q.close(); } }catch(Exception e){} return "Chosen folder"; }
  static boolean there(ContentResolver r,Uri u){ try{ Cursor q=r.query(u,new String[]{Document.COLUMN_DOCUMENT_ID},null,null,null); if(q!=null) try{ return q.moveToFirst(); }finally{ q.close(); } }catch(Exception e){} return false; }
  private static boolean drop(Context c,String u){ try{ return DocumentsContract.deleteDocument(c.getContentResolver(),Uri.parse(u)); }catch(Exception e){ return false; } }
  /** Clears up a file that was being written when the phone died. */
  private static void part(Context c,SharedPreferences p){ String u=p.getString("part",null); if(u!=null){ drop(c,u); p.edit().remove("part").commit(); } }
  /** The files this phone made, oldest first. Only these are ever deleted, never another phone's or an earlier install's. */
  private static List<String> files(SharedPreferences p){ List<String> l=new ArrayList<>(); try{ JSONArray a=new JSONArray(p.getString("files","[]")); for(int i=0;i<a.length();i++) l.add(a.getString(i)); }catch(JSONException e){} return l; }
  static Uri last(SharedPreferences p){ List<String> l=files(p); return l.isEmpty()?null:Uri.parse(l.get(l.size()-1)); }

  /* ---- saving ---- */
  static void on(Context c,String pass,int every) throws GeneralSecurityException { byte[] s=Vault.salt(),k=Vault.key(pass,s,Vault.ROUNDS);
    synchronized(LOCK){ prefs(c).edit().putBoolean("on",true).putInt("every",every).putString("key",Base64.encodeToString(k,Base64.NO_WRAP)).putString("salt",Base64.encodeToString(s,Base64.NO_WRAP)).putInt("rounds",Vault.ROUNDS).remove("sum").remove("err").commit(); }
    plan(c,true); }
  static void off(Context c){ job(c).cancel(JOB); synchronized(LOCK){ prefs(c).edit().putBoolean("on",false).remove("key").remove("salt").remove("sum").remove("err").commit(); } }
  static void every(Context c,int d){ prefs(c).edit().putInt("every",d).commit(); if(prefs(c).getBoolean("on",false)) plan(c,true); }
  private static JobScheduler job(Context c){ return (JobScheduler)c.getSystemService(Context.JOB_SCHEDULER_SERVICE); }
  /** Planning again starts the wait over, so at every start of the app this only fills in a plan that is missing. */
  static void plan(Context c,boolean fresh){ if(!prefs(c).getBoolean("on",false)||!fresh&&job(c).getPendingJob(JOB)!=null) return;
    job(c).schedule(new JobInfo.Builder(JOB,new ComponentName(c,BackupJob.class)).setPeriodic(prefs(c).getInt("every",1)*DAY).setPersisted(true).setRequiresBatteryNotLow(true).build()); }
  /** Phones that stop background work still get their backup, the next time the app is open. */
  static boolean due(Context c){ SharedPreferences p=prefs(c); long n=System.currentTimeMillis()-p.getLong("ok",0); return p.getBoolean("on",false)&&(n<0||n>p.getInt("every",1)*DAY||p.contains("err")); }

  private static byte[] sum(Store s,List<String> keys,Halt h,long[] size) throws IOException, GeneralSecurityException { MessageDigest m=MessageDigest.getInstance("SHA-256"); for(String k:keys){ if(h.now()) throw new Stopped(); byte[] v=s.raw(k); if(v!=null){ mix(m,k,v); size[0]+=v.length; } } return m.digest(); }
  private static void mix(MessageDigest m,String k,byte[] v){ m.update((k+"\n"+v.length+"\n").getBytes()); m.update(v); }
  private static JSONObject count(Collection<String> keys) throws JSONException { JSONObject o=new JSONObject(); for(String t:new String[]{"wp","rte","trk","ph","rep"}){ int n=0; for(String k:keys) if(k.startsWith(t+"/")) n++; o.put(t,n); } return o; }

  /** Returns what went wrong, or null. A file only counts once it has been read back from the folder and opens. */
  static String run(Context c,Halt h){ synchronized(LOCK){ SharedPreferences p=prefs(c); if(!p.getBoolean("on",false)) return null; busy=true;
    try{ save(c,p,h); p.edit().putLong("ok",System.currentTimeMillis()).remove("err").commit(); return null; }
    catch(Stopped e){ part(c,p); return null; }
    catch(Throwable e){ part(c,p); String m=e instanceof OutOfMemoryError?"Not enough memory to make the backup":full(e)?"Not enough free space for the backup":e instanceof SQLiteException?"Bushline couldn't read what is saved on this phone":e instanceof Vault.Wrong?"The backup could not be read back from the folder. Choose another one.":"Bushline couldn't save to the backup folder. Choose it again.";
      p.edit().putString("err",m).commit(); return m; }
    finally{ busy=false; } } }
  private static void save(Context c,SharedPreferences p,Halt h) throws Exception { ContentResolver r=c.getContentResolver(); Store s=Store.get(c); List<String> keys=s.mine(),l=files(p); part(c,p);
    Uri tree=Uri.parse(p.getString("tree","")); if(!there(r,home(tree))) throw new IOException("No folder"); if(keys.isEmpty()) return;
    long[] need={0}; if(Base64.encodeToString(sum(s,keys,h,need),Base64.NO_WRAP).equals(p.getString("sum",""))&&!l.isEmpty()&&there(r,Uri.parse(l.get(l.size()-1)))) return;
    if(tree.toString().contains("/primary%3A")&&c.getFilesDir().getUsableSpace()<need[0]+SPARE) throw new Full(); // a memory card has its own space
    byte[] key=Base64.decode(p.getString("key",""),0); long now=System.currentTimeMillis(); MessageDigest m=MessageDigest.getInstance("SHA-256");
    /* The date comes first because file pickers cut long names short. */
    String name=new SimpleDateFormat("yyyy-MM-dd HHmm",Locale.US).format(new Date(now))+" Bushline "+Build.MODEL.replaceAll("[^A-Za-z0-9 _-]","")+".bushline";
    Uri u=DocumentsContract.createDocument(r,home(tree),"application/octet-stream",name+".part"); if(u==null) throw new IOException("No file"); p.edit().putString("part",u.toString()).commit();
    ParcelFileDescriptor d=r.openFileDescriptor(u,"w"); if(d==null) throw new IOException("No file"); FileOutputStream f=new ParcelFileDescriptor.AutoCloseOutputStream(d); List<String> in=new ArrayList<>();
    Vault.Writer w=new Vault.Writer(f,key,Base64.decode(p.getString("salt",""),0),p.getInt("rounds",0));
    try{ w.add("meta",count(keys).put("t",now).put("phone",Build.MODEL).toString().getBytes("UTF-8"));
      for(String k:keys){ if(h.now()) throw new Stopped(); byte[] v=s.raw(k); if(v==null) continue; mix(m,k,v); w.add(k,v); in.add(k); } // null: deleted since the list was made
      w.finish(); try{ f.getFD().sync(); }catch(IOException e){} }finally{ w.close(); }
    int n=0; long size=0; Vault.Reader t=new Vault.Reader(new BufferedInputStream(open(r,u),1<<16)); try{ t.open(key); for(String k;(k=t.key())!=null;n++) if(h.now()) throw new Stopped(); }finally{ t.close(); }
    if(n!=in.size()+1) throw new Vault.Wrong("Incomplete");
    Uri done=null; try{ done=DocumentsContract.renameDocument(r,u,name); }catch(Exception e){} if(done==null) done=u; // some storage can't rename. The file is complete, so it is kept as it is
    Cursor q=r.query(done,new String[]{Document.COLUMN_SIZE},null,null,null); if(q!=null) try{ if(q.moveToFirst()) size=q.getLong(0); }finally{ q.close(); }
    l.add(done.toString()); List<String> old=new ArrayList<>(); while(l.size()>KEEP) old.add(l.remove(0));
    p.edit().remove("part").putString("files",new JSONArray(l).toString()).putString("sum",Base64.encodeToString(m.digest(),Base64.NO_WRAP)).putLong("saved",now).putLong("size",size).commit();
    for(String o:old) drop(c,o); }
  private static InputStream open(ContentResolver r,Uri u) throws IOException { InputStream i=r.openInputStream(u); if(i==null) throw new IOException("Can't open"); return i; }

  /* ---- loading. The file is copied first, checked from start to end, and only then added. ---- */
  static File copy(Context c){ return new File(c.getCacheDir(),"load.bushline"); }
  /** The name of a file that is ready to open. The page collects it, so it isn't lost when Android restarts the screen behind the file picker. */
  static volatile String file="";
  static synchronized String take(){ String f=file; file=""; return f; }
  static void fetch(Context c,Uri u) throws IOException { File f=copy(c); boolean ok=false;
    try{ BufferedInputStream i=new BufferedInputStream(open(c.getContentResolver(),u),1<<16); try{ i.mark(1024); new Vault.Reader(i); i.reset(); OutputStream o=new FileOutputStream(f); try{ byte[] b=new byte[65536]; long at=0; int n; while((n=i.read(b))>0){ if(at>>20!=(at+=n)>>20&&c.getCacheDir().getUsableSpace()<SPARE) throw new Full(); o.write(b,0,n); } }finally{ o.close(); } }finally{ i.close(); }
      file=name(c.getContentResolver(),u); ok=true; }finally{ if(!ok) f.delete(); } }
  private static Vault.Reader read(File f) throws IOException { InputStream i=new BufferedInputStream(new FileInputStream(f),1<<16); boolean ok=false; try{ Vault.Reader r=new Vault.Reader(i); ok=true; return r; }finally{ if(!ok) i.close(); } }
  static byte[] key(Context c,String pass) throws IOException, GeneralSecurityException { Vault.Reader r=read(copy(c)); try{ return Vault.key(pass,r.salt(),r.rounds()); }finally{ r.close(); } }
  /** What is in the file, once all of it has been checked. */
  static JSONObject look(Context c,byte[] key) throws Exception { Vault.Reader r=read(copy(c)); JSONObject meta=new JSONObject(); List<String> in=new ArrayList<>();
    try{ r.open(key); for(String k;(k=r.key())!=null;) if(k.equals("meta")) meta=new JSONObject(new String(r.value,"UTF-8")); else if(ours(k)&&sound(k,r.value)) in.add(k); }finally{ r.close(); }
    return count(in).put("t",meta.optLong("t")).put("phone",meta.optString("phone")); }
  /** Adds what this phone doesn't have. Anything already on it stays as it is. Returns how many of each were added.
      It goes in small steps, because a track being recorded has to wait for each one. Stopping halfway is fine: loading again adds the rest. */
  static JSONObject load(Context c,byte[] key) throws Exception { Store s=Store.get(c); Set<String> had=new HashSet<>(s.mine()),added=new HashSet<>(); Map<String,byte[]> step=new LinkedHashMap<>(); long size=0; Vault.Reader r=read(copy(c));
    try{ r.open(key); for(String k;(k=r.key())!=null;){ if(!ours(k)||had.contains(k)||!sound(k,r.value)||k.startsWith("ph/")&&!wants(s,had,k)) continue;
        step.put(k,r.value); size+=r.value.length; if(step.size()==50||size>2<<20){ if(c.getFilesDir().getUsableSpace()<SPARE) throw new Full(); s.addNew(step); added.addAll(step.keySet()); step.clear(); size=0; } }
      s.addNew(step); added.addAll(step.keySet()); }finally{ r.close(); }
    copy(c).delete(); return count(added); }
  /** Whether the app can use this value. One that isn't what its name says, from a file someone tampered with before locking it, could stop the app from starting. */
  private static boolean sound(String k,byte[] gz){ try{ InputStream i=new java.util.zip.GZIPInputStream(new ByteArrayInputStream(gz)); ByteArrayOutputStream o=new ByteArrayOutputStream(); byte[] b=new byte[65536]; int n; while((n=i.read(b))>0){ o.write(b,0,n); if(o.size()>Vault.MOST) return false; }
      String t=k.substring(0,k.indexOf('/')),id=k.substring(t.length()+1),v=o.toString("UTF-8"); if(t.equals("ph")) return v.startsWith("\"data:image/")&&v.endsWith("\"")&&v.indexOf('"',1)==v.length()-1;
      if(t.equals("trkd")){ JSONArray a=new JSONArray(v); for(int q=0;q<a.length();q++) if(!place(a.getJSONArray(q))) return false; return a.length()>0; }
      JSONObject j=new JSONObject(v); if(!id.equals(j.get("id"))||!(j.opt("name")instanceof String)&&!t.equals("rep")) return false;
      if(t.equals("wp")||t.equals("rep")) return place(new JSONArray().put(j.get("x")).put(j.get("y"))); if(t.equals("trk")) return true;
      JSONArray a=j.getJSONArray("c"); for(int q=0;q<a.length();q++) if(!place(a.getJSONArray(q))) return false; return a.length()>1;
    }catch(Exception e){ return false; } }
  private static boolean place(JSONArray p) throws JSONException { return p.get(0) instanceof Number&&p.get(1) instanceof Number&&Math.abs(p.getDouble(1))<=90; }
  /** Android's own backup brings waypoints back without their photos, so those are filled in. A waypoint here that never had a photo doesn't get one. */
  private static boolean wants(Store s,Set<String> had,String k) throws Exception { String w="wp/"+k.substring(3); if(!had.contains(w)) return true; InputStream i=s.kv(w); return i!=null&&new JSONObject(new String(Pack.all(i),"UTF-8")).optBoolean("ph"); }

  static void warn(Context c,String m){ try{ NotificationManager n=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE); n.createNotificationChannel(new NotificationChannel("bk","Backup problems",NotificationManager.IMPORTANCE_DEFAULT));
    n.notify(3,new Notification.Builder(c,"bk").setSmallIcon(R.drawable.st).setContentTitle("Automatic backup failed").setContentText(m).setStyle(new Notification.BigTextStyle().bigText(m)).setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE)).build()); }catch(Exception e){} }
}
