package app.bushline;
import java.io.*; import java.util.*;
/** Makes a backup file with the Android code for the iPhone's to open, or opens one that it made: Cross make|read FILE. */
class Cross { public static void main(String[] a) throws Exception { byte[] big=new byte[3*Vault.PIECE+5]; for(int i=0;i<big.length;i++) big[i]=(byte)(i*31>>3);
  if(a[0].equals("make")){ byte[] s=Vault.salt(); Vault.Writer w=new Vault.Writer(new FileOutputStream(a[1]),Vault.key("caf\u00e9 noir",s,100000),s,100000); w.add("wp/\u00e9","x".getBytes()); w.add("ph/none",new byte[0]); w.add("ph/big",big); w.finish(); w.close(); return; }
  Vault.Reader r=new Vault.Reader(new BufferedInputStream(new FileInputStream(a[1]))); r.open(Vault.key("cafe\u0301 noir",r.salt(),r.rounds())); Map<String,byte[]> m=new HashMap<>(); for(String k;(k=r.key())!=null;) m.put(k,r.value);
  System.out.println((m.size()==3&&Arrays.equals(m.get("ph/big"),big)&&m.get("ph/none").length==0&&new String(m.get("wp/\u00e9")).equals("x")?"PASS":"FAIL")+" Android opens a backup made on an iPhone"); } }
