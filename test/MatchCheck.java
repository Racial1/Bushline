package app.bushline;
import java.io.*;
/** Lines of "typed<tab>name" in, the cost out. Used by match.js. */
class MatchCheck { public static void main(String[] a) throws Exception { BufferedReader r=new BufferedReader(new InputStreamReader(System.in,"UTF-8")); StringBuilder o=new StringBuilder(); String l,p=null; Match m=null;
  while((l=r.readLine())!=null){ String[] x=l.split("\t"); if(!x[0].equals(p)){ p=x[0]; m=new Match(p); } o.append(m.cost(x[1])).append('\n'); } System.out.print(o); } }
