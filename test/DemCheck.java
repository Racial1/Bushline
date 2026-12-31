package app.bushline;
import java.io.*; import java.net.*; import java.util.*;
/** Used by dem.js. "tile" fetches real heights: src z x y file. "self" checks the unpacking and the map grid with no internet. */
class DemCheck {
  static int calls,bytes;
  static final Dem.Web WEB=new Dem.Web(){ public byte[] get(String u,long from,int len) throws IOException { HttpURLConnection c=(HttpURLConnection)new URL(u).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(40000); if(len>0) c.setRequestProperty("Range","bytes="+from+"-"+(from+len-1));
    int s=c.getResponseCode(); if(s==404||s==403&&len>0) throw new FileNotFoundException(); if(s!=(len>0?206:200)) throw new IOException("HTTP "+s); byte[] b=c.getInputStream().readAllBytes(); calls++; bytes+=b.length; return b; }};
  public static void main(String[] a) throws Exception {
    if(a[0].equals("tile")){ Dem d=new Dem(WEB); for(int i=1;i+4<a.length;i+=5){ long t=System.currentTimeMillis(); calls=bytes=0; byte[] b=d.tile(a[i],Integer.parseInt(a[i+1]),Integer.parseInt(a[i+2]),Integer.parseInt(a[i+3])); try(FileOutputStream o=new FileOutputStream(a[i+4])){ o.write(b); } System.out.println(a[i]+" z"+a[i+1]+" "+b.length+" bytes from "+bytes+" in "+calls+" requests, "+(System.currentTimeMillis()-t)+" ms"); } return; }
    double[] p=Dem.lambert(-79.38,43.65); System.out.printf(Locale.US,"%.2f %.2f%n",p[0],p[1]);
    byte[] z=new byte[0]; for(int i=0;i<a[1].length()/2;i++){ z=Arrays.copyOf(z,i+1); z[i]=(byte)Integer.parseInt(a[1].substring(i*2,i*2+2),16); }
    byte[] o=Dem.lzw(z,Integer.parseInt(a[2])); long h=0; for(byte b:o) h=(h*31+(b&255))%1000000007L; System.out.println(h);
  } }
