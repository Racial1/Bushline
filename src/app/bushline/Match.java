package app.bushline;
import java.util.*;

/** How well a name fits what was typed. The same rules as match() in core.js, which sorts the final list: change both together. test/match.js compares them. */
final class Match {
  private static final Set<String> PLAIN=new HashSet<>(Arrays.asList("park parc national provincial regional state county conservation reserve preserve area lake lac river road trail forest place the of and de du la".split(" ")));
  final String[] q; final boolean[] plain; final int rare; private final int[] m,b,k;
  Match(String s){ List<String> l=words(s); q=l.toArray(new String[0]); plain=new boolean[q.length]; int n=0; for(int i=0;i<q.length;i++){ plain[i]=PLAIN.contains(q[i]); if(!plain[i]) n++; } rare=n;
    m=new int[q.length]; b=new int[q.length]; k=new int[q.length]; for(int i=0;i<q.length;i++){ String t=q[i]; for(int j=0;j<t.length();j++) m[i]|=bit(t.charAt(j)); b[i]=bit(t.charAt(0)); k[i]=slack(t); } }
  static int bit(int c){ return c>96&&c<123?1<<c-97:c>47&&c<58?1<<26+c%6:0; }
  /** How many slips a typed word may have. */
  private static int slack(String t){ int n=t.length(); return n<4||Character.isDigit(t.charAt(0))?0:n<6?1:2; }
  /** A quick look at the letters a name has, and those its words start with, so that cost() only has to read the few names that could fit. It may let a wrong name through but never stops a right one. sift() in core.js does the same and says why it works. */
  boolean may(int all,int first){ int miss=0; for(int i=0;i<q.length;i++){ if(rare>0&&plain[i]) continue; int n=m[i]&~all; if(n==0||k[i]>0&&(b[i]==0||(first&b[i])!=0)&&Integer.bitCount(n)<=k[i]) continue; if(rare==0) return false; miss++; }
    return q.length>0&&!(rare>0&&(miss*2>rare||miss==rare)); }
  static List<String> words(String s){ List<String> o=new ArrayList<>(); StringBuilder b=new StringBuilder();
    for(int i=0;i<=s.length();i++){ char c=i<s.length()?s.charAt(i):' '; if(Character.isLetterOrDigit(c)&&c!='\u02bb'&&c!='\u02bc') b.append(c); else if(c!='\''&&c!='\u2019'&&c!='\u02bb'&&c!='\u02bc'&&c!='.'&&b.length()>0){ o.add(b.toString()); b.setLength(0); } } return o; }
  /** Single-letter slips between two words, counting a swapped pair as one. Anything over k comes back as k+1. */
  static int slips(String a,String b,int k){ int n=a.length(),m=b.length(); if(Math.abs(n-m)>k) return k+1; int[] p2=new int[m+1],p=new int[m+1],c=new int[m+1]; for(int j=0;j<=m;j++) p[j]=j;
    for(int i=1;i<=n;i++){ c[0]=i; int lo=i; for(int j=1;j<=m;j++){ int d=a.charAt(i-1)==b.charAt(j-1)?0:1; c[j]=Math.min(Math.min(p[j],c[j-1])+1,p[j-1]+d); if(i>1&&j>1&&a.charAt(i-1)==b.charAt(j-2)&&a.charAt(i-2)==b.charAt(j-1)) c[j]=Math.min(c[j],p2[j-2]+1); lo=Math.min(lo,c[j]); }
      if(lo>k) return k+1; int[] t=p2; p2=p; p=c; c=t; } return Math.min(p[m],k+1); }
  /** 0 is a perfect fit, bigger is worse, -1 is not a match. */
  int cost(String name){ if(q.length==0) return -1; List<String> w=words(name); int sum=0,miss=0; boolean[] used=new boolean[w.size()];
    for(int i=0;i<q.length;i++){ String t=q[i]; int n=t.length(),best=999,at=-1,k=slack(t); boolean last=i==q.length-1;
      for(int j=0;j<w.size()&&best>0;j++){ String x=w.get(j); int c=999;
        if(x.equals(t)) c=0; else if(x.startsWith(t)&&(last||n>2)) c=last?5:10; else if(n>2&&x.contains(t)) c=30;
        else if(k>0&&x.charAt(0)==t.charAt(0)){ int d=slips(t,x,k); if(d<=k) c=35*d; else if(last&&n>4&&x.length()>n){ d=slips(t,x.substring(0,n),k); if(d<=k) c=35*d+10; } }
        if(c<best){ best=c; at=j; } }
      if(at>=0){ sum+=best; used[at]=true; } else if(plain[i]){ if(rare==0) return -1; sum+=30; } else { miss++; sum+=100; } }
    if(rare>0&&(miss*2>rare||miss==rare)) return -1; int more=0; for(int j=0;j<used.length;j++) if(!used[j]) more+=PLAIN.contains(w.get(j))?3:15; return sum+Math.min(45,more); }
  static double far(double km){ return Math.min(30,km/50); }
}
