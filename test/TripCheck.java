package app.bushline;
import java.io.*;
/** Rows of a log in ("t lon lat spd acc"), the distance and the time of pauses out after each. Used by trip.js. */
class TripCheck { public static void main(String[] a) throws Exception { BufferedReader r=new BufferedReader(new InputStreamReader(System.in)); StringBuilder o=new StringBuilder(); boolean park=a.length>0; Trip t=new Trip(park); String l;
  while((l=r.readLine())!=null){ if(l.equals("-")){ t=new Trip(park); continue; } String[] x=l.split(" "); double[] v=new double[5]; for(int i=0;i<5;i++) v[i]=Double.parseDouble(x[i]); t.add((long)v[0],v[1],v[2],v[3],v[4]);
    o.append(t.metres()).append(' ').append(t.off).append(' ').append(t.paused).append(' ').append(t.auto).append(' ').append(Trip.dist(t.metres(),false)).append('|').append(Trip.dist(t.metres(),true)).append('\n'); } System.out.print(o); } }
