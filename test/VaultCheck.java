package app.bushline;
import java.io.*; import java.util.*;
/** The backup file's lock, run on a computer: java app.bushline.VaultCheck. Prints one PASS or FAIL a line. Used by vault.js. */
class VaultCheck {
  static byte[] salt=Vault.salt(), key; static final int R=100000;
  static void ok(String n,boolean v){ System.out.println((v?"PASS ":"FAIL ")+n); }
  static byte[] make(byte[] k,Map<String,byte[]> m) throws Exception { ByteArrayOutputStream o=new ByteArrayOutputStream(); Vault.Writer w=new Vault.Writer(o,k,salt,R); for(String s:m.keySet()) w.add(s,m.get(s)); w.finish(); return o.toByteArray(); }
  static Map<String,byte[]> read(byte[] b,byte[] k) throws Exception { Vault.Reader r=new Vault.Reader(new ByteArrayInputStream(b){ public synchronized int read(byte[] x,int o,int n){ return super.read(x,o,Math.min(n,7000)); }}); r.open(k); Map<String,byte[]> m=new LinkedHashMap<>(); for(String s;(s=r.key())!=null;) m.put(s,r.value); return m; }
  static String why(byte[] b,byte[] k){ try{ read(b,k); return "opened"; }catch(Vault.Wrong e){ return e.getMessage(); }catch(Exception e){ return "crash "+e; } }
  static boolean same(Map<String,byte[]> a,Map<String,byte[]> b){ if(!new ArrayList<>(a.keySet()).equals(new ArrayList<>(b.keySet()))) return false; for(String s:a.keySet()) if(!Arrays.equals(a.get(s),b.get(s))) return false; return true; }
  public static void main(String[] a) throws Exception {
    key=Vault.key("Moab trip 26",salt,R); Random rnd=new Random(4); Map<String,byte[]> m=new LinkedHashMap<>(); m.put("meta","{}".getBytes()); for(int n:new int[]{0,1,900,Vault.PIECE,3*Vault.PIECE+5}){ byte[] v=new byte[n]; rnd.nextBytes(v); m.put("ph/é"+n,v); }
    byte[] f=make(key,m); ok("everything comes back",same(m,read(f,key))); ok("nothing readable in the file",!new String(f,"ISO-8859-1").contains("meta"));
    boolean edge=true; for(int n=Vault.PIECE-20;n<Vault.PIECE+20;n++){ Map<String,byte[]> x=new LinkedHashMap<>(); x.put("wp/a",new byte[n]); edge&=same(x,read(make(key,x),key)); } ok("sizes around a full piece",edge);
    ok("an empty file",read(make(key,new LinkedHashMap<String,byte[]>()),key).isEmpty());
    ok("wrong password",why(f,Vault.key("Moab trip 27",salt,R)).startsWith("Wrong password")); ok("accents typed either way",Arrays.equals(Vault.key("caf\u00e9 noir",salt,R),Vault.key("cafe\u0301 noir",salt,R)));
    ok("two files never share a key",!Arrays.equals(Arrays.copyOfRange(make(key,m),Vault.HEAD,90),Arrays.copyOfRange(make(key,m),Vault.HEAD,90)));
    int S=Vault.PIECE+Vault.TAG; boolean cut=true; for(int n:new int[]{0,10,Vault.HEAD,Vault.HEAD+5,Vault.HEAD+S-1,Vault.HEAD+S,Vault.HEAD+2*S,f.length-1}){ String w=why(Arrays.copyOf(f,n),key); cut&=!w.equals("opened")&&!w.startsWith("crash"); } ok("cut short anywhere is refused",cut);
    boolean flip=true; for(int i=0;i<f.length;i+=i<Vault.HEAD+40?1:39989){ byte[] g=f.clone(); g[i]^=1; String w=i>=5&&i<25?"":why(g,key); flip&=!w.equals("opened")&&!w.startsWith("crash"); } ok("one changed bit is refused",flip);
    byte[] g=f.clone(); System.arraycopy(f,Vault.HEAD,g,Vault.HEAD+S,S); System.arraycopy(f,Vault.HEAD+S,g,Vault.HEAD,S); ok("swapped pieces are refused",!why(g,key).equals("opened")); ok("added bytes are refused",!why(Arrays.copyOf(f,f.length+100),key).equals("opened"));
    ok("another file is not a backup",why("<?xml version=\"1.0\"?><gpx>                    ".getBytes(),key).contains("isn't a Bushline backup")); g=f.clone(); g[4]=2; ok("a newer format says so",why(g,key).contains("newer")); g=f.clone(); g[5]=127; ok("absurd rounds are refused",why(g,key).contains("damaged"));
  }
}
