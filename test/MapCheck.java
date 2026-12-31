package app.bushline;
import java.io.File; import java.nio.file.*; import java.security.MessageDigest; import java.util.*; import java.util.regex.*;

/** Runs the phone's own map reader over the test file: MapCheck <file.pmtiles> <list of z x y sha256>. */
class MapCheck {
  static void ok(String n,boolean v){ if(!v){ System.out.println("FAIL "+n); System.exit(1); } System.out.println("PASS "+n); }
  static boolean refused(Path f,byte[] b) throws Exception { Files.write(f,b); try{ new Pm(f.toFile()); return false; }catch(java.io.IOException e){ return true; } }
  public static void main(String[] a) throws Exception {
    ok("tile numbers match the PMTiles spec",Pm.id(0,0,0)==0&&Pm.id(1,0,0)==1&&Pm.id(1,0,1)==2&&Pm.id(1,1,1)==3&&Pm.id(1,1,0)==4&&Pm.id(2,0,0)==5&&Pm.id(12,3423,1763)==19078479L);
    Pm p=new Pm(new File(a[0])); List<String> l=Files.readAllLines(Paths.get(a[1])); Set<String> have=new HashSet<>(); int good=0;
    for(String s:l){ String[] q=s.split(" "); have.add(q[0]+" "+q[1]+" "+q[2]); byte[] b=p.tile(Integer.parseInt(q[0]),Integer.parseInt(q[1]),Integer.parseInt(q[2])); if(b==null) continue; StringBuilder h=new StringBuilder(); for(byte x:MessageDigest.getInstance("SHA-256").digest(b)) h.append(String.format("%02x",x)); if(h.toString().equals(q[3])) good++; }
    ok("every tile reads back exactly ("+good+" of "+l.size()+")",good==l.size()&&good>1000);
    Matcher m=Pattern.compile("\"(\\d+)\":\\[([\\d,]+)\\]").matcher(p.meta.substring(p.meta.indexOf("\"rows\""))); while(m.find()) p.rows.put(Integer.parseInt(m.group(1)),Arrays.stream(m.group(2).split(",")).mapToInt(Integer::parseInt).toArray());
    int whole=0,wrong=0,blank=0,edge=0; for(String s:l){ String[] q=s.split(" "); if(!q[0].equals("12")) continue; int x=Integer.parseInt(q[1]),y=Integer.parseInt(q[2]); boolean w=p.whole(12,x,y); if(w) whole++; else edge++; if(w!=p.whole(14,x*4+3,y*4+1)||w&&!p.whole(13,x*2+1,y*2)) wrong++; }
    for(int r:p.rows.keySet()) for(int x=p.rows.get(r)[0];x<=p.rows.get(r)[1];x++) if(!have.contains("12 "+x+" "+r)&&p.tile(12,x,r)==null) blank++;
    ok("inside and edge tiles are told apart",whole>20&&edge>5&&wrong==0&&!p.whole(5,9,11)); ok("empty ground inside is known to be empty",blank>0);
    ok("nothing outside the region",p.tile(14,0,0)==null&&p.tile(15,1,1)==null&&!p.whole(12,0,0));
    Thread[] t=new Thread[6]; final int[] bad={0}; for(int i=0;i<6;i++){ final int k=i; t[i]=new Thread(()->{ try{ for(int j=k;j<l.size();j+=2){ String[] q=l.get(j).split(" "); if(p.tile(Integer.parseInt(q[0]),Integer.parseInt(q[1]),Integer.parseInt(q[2]))==null) bad[0]++; } }catch(Exception e){ bad[0]++; } }); t[i].start(); } for(Thread x:t) x.join(); ok("six threads can read at once",bad[0]==0);
    byte[] b=Files.readAllBytes(Paths.get(a[0])); Path f=Files.createTempFile("map","x"); ok("cut-off and foreign files are refused",refused(f,Arrays.copyOf(b,b.length-9))&&refused(f,Arrays.copyOf(b,60))&&refused(f,new byte[4000])); Files.delete(f);
  }
}
