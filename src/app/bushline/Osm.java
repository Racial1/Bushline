package app.bushline;
import android.content.*; import android.net.Uri; import android.util.Base64; import java.io.*; import java.net.*; import java.security.*;

/** Optional OpenStreetMap sign-in, and the few calls that corrections need. The sign-in happens in the phone's browser, and the page inside the app never gets the key it leads to. */
final class Osm {
  /** Public id of Bushline's registration at openstreetmap.org/oauth2/applications. Not a secret. While it is empty, the app shows no sign-in at all. */
  static final String CLIENT="";
  static final String BACK="app.bushline://oauth", SCOPE="read_prefs write_api write_notes";
  /** Everything the page may ask for. There is no way to delete anything or to change points, shapes or relations. */
  private static final String ALLOWED="GET (way/\\d+/full\\.json|notes\\.json\\?bbox=[-\\d.,]+&closed=0&limit=20)|POST notes\\.json|PUT (changeset/create|changeset/\\d+/close|way/\\d+)";
  private static String client; private static boolean dev;

  /** Test builds carry osm-dev.txt with an id from OpenStreetMap's development server. They can only reach that one. */
  private static synchronized String client(Context c){ if(client==null){ String t=""; try{ InputStream i=c.getAssets().open("www/osm-dev.txt"); try{ t=new String(Net.all(i,1000),"UTF-8").trim(); }finally{ i.close(); } }catch(IOException e){}
      dev=t.length()>0; client=dev?t:CLIENT; } return client; }
  private static String web(Context c){ client(c); return dev?"https://master.apis.dev.openstreetmap.org":"https://www.openstreetmap.org"; }
  private static String api(Context c){ client(c); return (dev?"https://master.apis.dev.openstreetmap.org":"https://api.openstreetmap.org")+"/api/0.6/"; }
  private static SharedPreferences prefs(Context c){ return c.getSharedPreferences("osm",0); } // left out of Android's backup, see res/xml

  static String state(Context c){ try{ SharedPreferences p=prefs(c); return new org.json.JSONObject().put("ready",client(c).length()>0).put("dev",dev).put("web",web(c)).put("in",p.contains("token")).put("name",p.getString("name","")).toString(); }catch(org.json.JSONException e){ return "{}"; } }

  private static String random(){ byte[] b=new byte[32]; new SecureRandom().nextBytes(b); return b64(b); }
  private static String b64(byte[] b){ return Base64.encodeToString(b,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP); }
  /** The address of the sign-in page. The two random values are kept, because Android may close the app while the browser is open. */
  static Uri begin(Context c) throws Exception { String v=random(),s=random(); prefs(c).edit().putString("verifier",v).putString("state",s).commit();
    return Uri.parse(web(c)+"/oauth2/authorize").buildUpon().appendQueryParameter("response_type","code").appendQueryParameter("client_id",client(c)).appendQueryParameter("redirect_uri",BACK).appendQueryParameter("scope",SCOPE)
      .appendQueryParameter("state",s).appendQueryParameter("code_challenge",b64(MessageDigest.getInstance("SHA-256").digest(v.getBytes("US-ASCII")))).appendQueryParameter("code_challenge_method","S256").build(); }
  static boolean mine(Uri u){ return u!=null&&"app.bushline".equals(u.getScheme()); }
  /** Finishes a sign-in. Any app can send a link like this, so it only counts when it carries the value made in begin(), once. */
  static void finish(Context c,Uri u) throws Exception { SharedPreferences p=prefs(c); String s=p.getString("state",null),v=p.getString("verifier",null);
    if(!u.isHierarchical()||s==null||v==null||!s.equals(u.getQueryParameter("state"))) throw new IOException("That sign-in had expired. Try again.");
    p.edit().remove("state").remove("verifier").commit(); String code=u.getQueryParameter("code"); if(code==null) throw new IOException("Sign-in cancelled");
    byte[][] r=new byte[1][]; int k=send(c,"POST",web(c)+"/oauth2/token",form("grant_type","authorization_code","code",code,"redirect_uri",BACK,"client_id",client(c),"code_verifier",v),"application/x-www-form-urlencoded",null,r);
    if(k!=200) throw new IOException("OpenStreetMap did not accept the sign-in. Try again."); org.json.JSONObject j=new org.json.JSONObject(new String(r[0],"UTF-8")); String t=j.getString("access_token");
    java.util.List<String> got=java.util.Arrays.asList(j.optString("scope").split(" ")); for(String q:SCOPE.split(" ")) if(!got.contains(q)){ revoke(c,t); throw new IOException("Bushline needs all the permissions it asks for. Try again."); }
    String name=""; if(send(c,"GET",api(c)+"user/details.json",null,null,t,r)==200) try{ name=new org.json.JSONObject(new String(r[0],"UTF-8")).getJSONObject("user").getString("display_name"); }catch(org.json.JSONException e){}
    p.edit().putString("token",t).putString("name",name).commit(); }
  private static void revoke(Context c,String t){ try{ send(c,"POST",web(c)+"/oauth2/revoke",form("token",t,"client_id",client(c)),"application/x-www-form-urlencoded",null,new byte[1][]); }catch(IOException e){} }
  /** Forgets the key at once, and returns it so that it can also be cancelled at OpenStreetMap. */
  static String forget(Context c){ String t=prefs(c).getString("token",null); prefs(c).edit().clear().commit(); return t; }
  static void out(Context c,String t){ if(t!=null) revoke(c,t); }

  /** One call for the page. Without a sign-in nothing is sent. OpenStreetMap accepts a note even when the key has been cancelled, and posts it with no name on it, so the key is checked first. */
  static int call(Context c,String method,String path,String body,byte[][] out) throws IOException {
    if(!(method+" "+path).matches(ALLOWED)) return 400; String t=prefs(c).getString("token",null); if(t==null) return 401;
    int k=method.equals("POST")?send(c,"GET",api(c)+"user/details.json",null,null,t,out):200;
    if(k==200) k=send(c,method,api(c)+path,method.equals("GET")?null:body.getBytes("UTF-8"),path.endsWith(".json")?"application/json":"text/xml; charset=utf-8",t,out);
    if(k==401&&t.equals(prefs(c).getString("token",null))) forget(c); return k; }

  private static byte[] form(String... a) throws IOException { StringBuilder b=new StringBuilder(); for(int i=0;i<a.length;i+=2) b.append(i>0?"&":"").append(a[i]).append('=').append(URLEncoder.encode(a[i+1],"UTF-8")); return b.toString().getBytes("US-ASCII"); }
  private static int send(Context c,String method,String url,byte[] body,String type,String token,byte[][] out) throws IOException {
    HttpURLConnection h=(HttpURLConnection)new URL(url).openConnection();
    try{ h.setInstanceFollowRedirects(false); h.setConnectTimeout(12000); h.setReadTimeout(45000); h.setRequestMethod(method); h.setRequestProperty("Accept","*/*");
      String v="?"; try{ v=c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName; }catch(Exception e){} h.setRequestProperty("User-Agent","Bushline/"+v+" (Android)");
      if(token!=null) h.setRequestProperty("Authorization","Bearer "+token);
      if(body!=null){ h.setDoOutput(true); h.setRequestProperty("Content-Type",type); h.setFixedLengthStreamingMode(body.length); OutputStream o=h.getOutputStream(); try{ o.write(body); }finally{ o.close(); } }
      int k=h.getResponseCode(); InputStream i=k>=400?h.getErrorStream():h.getInputStream(); out[0]=i==null?new byte[0]:Net.all(i,4<<20); return k;
    } finally { h.disconnect(); } }
}
