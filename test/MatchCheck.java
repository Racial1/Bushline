package app.bushline;
import java.io.*;
/** Lines of "typed<tab>name" in, the cost out, then "no" if the quick look at the letters turned it away, or "lost" if it did so to a name that fits. Used by match.js. */
class MatchCheck { public static void main(String[] a) throws Exception { BufferedReader r=new BufferedReader(new InputStreamReader(System.in,"UTF-8")); StringBuilder o=new StringBuilder(); String l,p=null; Match m=null;
  while((l=r.readLine())!=null){ String[] x=l.split("\t"); if(!x[0].equals(p)){ p=x[0]; m=new Match(p); } int all=0,first=0; boolean gap=true; for(byte c:x[1].getBytes("UTF-8")){ int v=Match.bit(c); if(v!=0){ all|=v; if(gap) first|=v; } gap=v==0; } int c=m.cost(x[1]); o.append(c).append(m.may(all,first)?"":c<0?" no":" lost").append('\n'); } System.out.print(o); } }
