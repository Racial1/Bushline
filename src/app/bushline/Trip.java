package app.bushline;
/** The distance and time of a recording, for its notification. The same rules as trip() and sum() in core.js, so both always say the same; test/trip.js compares them. */
final class Trip {
  private static final double HOT=.4; // m/s, the same as in core.js
  private static final class P { final long t; final double x,y,d; P(long t,double x,double y,double d){ this.t=t; this.x=x; this.y=y; this.d=d; } } // d: metres since the start
  private final java.util.ArrayList<P> l=new java.util.ArrayList<>(); private boolean brk; private int ai; private long cold,hot,seen; private boolean stay; private double hx,hy;
  /** When the pause began, or 0. off: milliseconds spent in earlier pauses. */
  long paused, off;
  /** When a stop that counts as a pause began, or 0. park: whether stops do, see trip() in core.js. */
  long auto; final boolean park; Trip(boolean park){ this.park=park; }
  double metres(){ return l.isEmpty()?0:l.get(l.size()-1).d; }
  /** One row of the log: a position, or a pause (accuracy -1) or its end (-2). */
  void add(long t,double x,double y,double spd,double acc){
    if(acc<0){ if(auto!=0){ off+=Math.max(0,t-auto); auto=0; } if(acc==-1){ if(paused==0) paused=t; }else if(paused!=0){ off+=t-paused; paused=0; } brk=true; stay=false; hot=0; return; }
    if(paused!=0) return; P z=l.isEmpty()?null:l.get(l.size()-1); double dt=z==null?1:(t-z.t)/1000d,s=z==null?0:hav(z.x,z.y,x,y); if(dt<=0) return; boolean quiet=park&&seen!=0&&t-seen>60000; seen=t; if(quiet) hot=0;
    if(z==null||brk){ brk=false; l.add(new P(t,x,y,z==null?0:z.d)); ai=l.size()-1; cold=t; return; }
    if(s/dt>70) return;
    P a=l.get(ai); boolean fast=spd>=HOT,far=hav(a.x,a.y,x,y)>Math.max(25,acc);
    if(far||fast&&hot!=0){ if(auto!=0){ off+=cold-auto; auto=0; } if(stay&&hot!=0) put(hot,hx,hy); stay=false; z=l.get(l.size()-1); if(fast||hav(z.x,z.y,x,y)>=12) put(t,x,y); ai=l.size()-1; heat(fast,t,x,y); cold=t; return; }
    heat(fast,t,x,y); if(!fast||quiet) cold=t;
    if(t-a.t>=300000){ stay=true; if(park) auto=a.t; l.subList(ai+1,l.size()).clear(); if(cold>a.t) l.add(new P(cold,a.x,a.y,a.d)); return; }
    if(fast||s>=12) put(t,x,y); }
  private void heat(boolean fast,long t,double x,double y){ hot=fast?t:0; hx=x; hy=y; }
  private void put(long t,double x,double y){ P z=l.get(l.size()-1); l.add(new P(t,x,y,z.d+hav(z.x,z.y,x,y))); }
  static double hav(double x0,double y0,double x1,double y1){ double r=Math.PI/180,a=Math.sin((y1-y0)*r/2),b=Math.sin((x1-x0)*r/2); return 2*6371008.8*Math.asin(Math.sqrt(a*a+Math.cos(y0*r)*Math.cos(y1*r)*b*b)); }
  /** As km() in app.js writes it. */
  static String dist(double m,boolean imp){ java.util.Locale u=java.util.Locale.US; double mi=m/1609.344; if(imp) return m<304.8?Math.round(m/.3048/10)*10+" ft":String.format(u,mi<10?"%.1f mi":"%.0f mi",mi);
    return m<1000?Math.round(m/10)*10+" m":String.format(u,m<1e4?"%.1f km":"%.0f km",m/1000); }
  static String hm(long ms){ long s=Math.max(0,ms)/1000; return s/3600+":"+String.format(java.util.Locale.US,"%02d",s/60%60); }
}
