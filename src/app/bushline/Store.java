package app.bushline;
import android.content.*; import android.database.Cursor; import android.database.sqlite.*;
import java.io.*; import java.util.zip.*;

/** Two databases: map.db (re-downloadable tiles and trail cells) and user.db (waypoints, routes, tracks; the only one Android backs up). */
final class Store {
  private static Store me;
  final SQLiteDatabase map, user;
  static synchronized Store get(Context c){ if(me==null) me=new Store(c.getApplicationContext()); return me; }
  private Store(Context c){
    map=new H(c,"map.db"){ public void onCreate(SQLiteDatabase d){
      d.execSQL("create table t(s text,z int,x int,y int,pin int,ts int,d blob,primary key(s,z,x,y)) without rowid");
      d.execSQL("create index tp on t(pin,ts)");
      d.execSQL("create table kv(k text primary key,v blob)");}}.getWritableDatabase();
    user=new H(c,"user.db"){ public void onCreate(SQLiteDatabase d){
      d.execSQL("create table kv(k text primary key,v blob)");
      d.execSQL("create table pts(id integer primary key,rec int,t int,lon real,lat real,ele real,spd real,acc real)");}}.getWritableDatabase();
  }
  private abstract static class H extends SQLiteOpenHelper {
    H(Context c,String n){ super(c,n,null,1); setWriteAheadLoggingEnabled(true); }
    public void onUpgrade(SQLiteDatabase d,int a,int b){}
  }
  /** Trail cells and their search indexes are large and replaceable, so they stay out of the backed-up file. Photos do too: they would push it over Android's 25 MB backup limit. */
  private SQLiteDatabase db(String k){ return k.startsWith("cell/")||k.startsWith("idx/")||k.startsWith("sys/")||k.startsWith("wx/")||k.startsWith("ph/")?map:user; }
  /** Android's cursor window rejects rows over ~2 MB, so blobs are read back in slices. */
  private static byte[] blob(SQLiteDatabase d,String table,String col,String where,String[] a){
    Cursor c=d.rawQuery("select length("+col+") from "+table+" where "+where,a); long n;
    try{ if(!c.moveToFirst()) return null; n=c.getLong(0);}finally{c.close();}
    ByteArrayOutputStream o=new ByteArrayOutputStream((int)n); final int S=900000;
    for(long i=1;i<=n;i+=S){ c=d.rawQuery("select substr("+col+","+i+","+S+") from "+table+" where "+where,a);
      try{ if(!c.moveToFirst()) return null; byte[] b=c.getBlob(0); o.write(b,0,b.length);}finally{c.close();}}
    return o.toByteArray();
  }
  byte[] tile(String s,int z,int x,int y){ return blob(map,"t","d","s=? and z="+z+" and x="+x+" and y="+y,new String[]{s}); }
  /** Which pieces of one zoom are saved for good in this range, as x/y,x/y. */
  String held(String s,int z,int x0,int x1,int y0,int y1){ StringBuilder b=new StringBuilder();
    Cursor c=map.rawQuery("select x,y from t where s=? and z="+z+" and x between "+x0+" and "+x1+" and y between "+y0+" and "+y1+" and pin=1",new String[]{s});
    try{ while(c.moveToNext()){ if(b.length()>0) b.append(','); b.append(c.getInt(0)).append('/').append(c.getInt(1)); } }finally{c.close();} return b.toString(); }
  boolean pinIfHave(String s,int z,int x,int y){
    ContentValues v=new ContentValues(); v.put("pin",1);
    return map.update("t",v,"s=? and z="+z+" and x="+x+" and y="+y,new String[]{s})>0; }
  void putTile(String s,int z,int x,int y,byte[] b,boolean pin){
    ContentValues v=new ContentValues(); v.put("s",s);v.put("z",z);v.put("x",x);v.put("y",y);v.put("pin",pin?1:0);v.put("ts",System.currentTimeMillis()/1000);v.put("d",b);
    map.insertWithOnConflict("t",null,v,pin?SQLiteDatabase.CONFLICT_REPLACE:SQLiteDatabase.CONFLICT_IGNORE); }
  void delTile(String s,int z,int x,int y){ map.execSQL("delete from t where s=? and z=? and x=? and y=?",new Object[]{s,z,x,y}); }
  /** Looking at a kept photo again makes it newer, once a day at most, so what is trimmed is what hasn't been looked at. Not the background map or NASA's images: those change, so they have to age and be fetched again. */
  void touch(String s,int z,int x,int y){ if(s.equals("ch")||s.equals("base")||s.startsWith("nasa-")) return; long n=System.currentTimeMillis()/1000; map.execSQL("update t set ts=? where s=? and z=? and x=? and y=? and pin=0 and ts<?",new Object[]{n,s,z,x,y,n-86400}); }
  /** Browsing cache only; saved areas are pinned and never trimmed. About 400 MB, or 150 MB on a phone that is nearly full. Swiss photos aren't meant to be kept, so those go after a day. */
  void trim(boolean full){ long n=full?8000:20000; Cursor c=map.rawQuery("select avg(length(d)) from (select d from t where pin=0 order by ts desc limit 500)",null); try{ if(c.moveToFirst()) n=Math.min(n,(long)((full?1.5e8:4e8)/Math.max(1,c.getDouble(0)))); } finally { c.close(); } // some photos are ten times the size of others
    // The satellite photos changed from 2016 to 2025. Looked-at pieces of the old ones are dropped once, so that the two don't mix. Saved areas keep theirs.
    try{ if(kv("sys/sat2025")==null){ map.execSQL("delete from t where s='sat' and pin=0"); put("sys/sat2025","1"); } }catch(IOException e){}
    map.execSQL("delete from t where pin=0 and s='base' and ts<(select ts from t where pin=0 and s='base' order by ts desc limit 1 offset 8000)"); map.execSQL("delete from t where pin=0 and s='ch' and ts<?",new Object[]{System.currentTimeMillis()/1000-86400}); map.execSQL("delete from t where pin=0 and ts<(select ts from t where pin=0 order by ts desc limit 1 offset "+n+")"); }
  void put(String k,String v) throws IOException {
    ByteArrayOutputStream o=new ByteArrayOutputStream(); GZIPOutputStream g=new GZIPOutputStream(o); g.write(v.getBytes("UTF-8")); g.close();
    ContentValues c=new ContentValues(); c.put("k",k); c.put("v",o.toByteArray()); db(k).insertWithOnConflict("kv",null,c,SQLiteDatabase.CONFLICT_REPLACE); }
  InputStream kv(String k) throws IOException { byte[] b=blob(db(k),"kv","v","k=?",new String[]{k}); return b==null?null:new GZIPInputStream(new ByteArrayInputStream(b)); }
  void del(String k){ db(k).delete("kv","k=?",new String[]{k}); }
  String keys(String p){ org.json.JSONArray a=new org.json.JSONArray();
    Cursor c=db(p).rawQuery("select k from kv where substr(k,1,?)=? order by k",new String[]{""+p.length(),p});
    /* rawQuery binds text; cast is not needed because substr coerces the length */
    try{ while(c.moveToNext()) a.put(c.getString(0)); }finally{c.close();} return a.toString(); }
  /** What a backup holds: everything the person made. A track's points come before the track, so a track is never listed without them. */
  java.util.List<String> mine(){ java.util.List<String> l=new java.util.ArrayList<>(); for(String p:new String[]{"wp/","ph/","rte/","trkd/","trk/","rep/"}){
    Cursor c=db(p).rawQuery("select k from kv where substr(k,1,"+p.length()+")=? order by k",new String[]{p}); try{ while(c.moveToNext()) if(Backup.ours(c.getString(0))) l.add(c.getString(0)); }finally{c.close();} } return l; }
  /** A value as it is stored, gzipped. */
  byte[] raw(String k){ return blob(db(k),"kv","v","k=?",new String[]{k}); }
  /** Adds values that aren't there yet. */
  void addNew(java.util.Map<String,byte[]> l){ for(SQLiteDatabase d:new SQLiteDatabase[]{user,map}){ d.beginTransaction(); try{
    for(String k:l.keySet()) if(db(k)==d){ ContentValues c=new ContentValues(); c.put("k",k); c.put("v",l.get(k)); d.insertWithOnConflict("kv",null,c,SQLiteDatabase.CONFLICT_IGNORE); } d.setTransactionSuccessful(); }finally{ d.endTransaction(); } } }
  void pt(long rec,long t,double lon,double lat,double ele,float spd,float acc){
    user.execSQL("insert into pts(rec,t,lon,lat,ele,spd,acc) values(?,?,?,?,?,?,?)",new Object[]{rec,t,lon,lat,ele,spd,acc}); }
  /** Hands the rows of a recording after number `after` to t, and returns the number of the last one. */
  long read(long rec,long after,Trip t){ Cursor c=user.rawQuery("select id,t,lon,lat,spd,acc from pts where rec="+rec+" and id>"+after+" order by id",null);
    try{ while(c.moveToNext()){ t.add(c.getLong(1),c.getDouble(2),c.getDouble(3),c.getDouble(4),c.getDouble(5)); after=c.getLong(0); } }finally{c.close();} return after; }
  String pts(long rec,long after){ StringBuilder b=new StringBuilder("[");
    Cursor c=user.rawQuery("select id,t,lon,lat,ele,spd,acc from pts where rec="+rec+" and id>"+after+" order by id",null);
    try{ while(c.moveToNext()){ if(b.length()>1)b.append(','); b.append('[').append(c.getLong(0)).append(',').append(c.getLong(1));
      for(int i=2;i<7;i++) b.append(',').append(c.getDouble(i)); b.append(']'); } }finally{c.close();} return b.append(']').toString(); }
  long mapBytes(Context c){ return c.getDatabasePath("map.db").length()+new File(c.getDatabasePath("map.db").getPath()+"-wal").length(); }
}
