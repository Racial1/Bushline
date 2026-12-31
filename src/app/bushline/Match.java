package app.bushline;
import java.util.*;

/** How well a name fits what was typed. The same rules as match() in core.js, which sorts the final list: change both together. test/match.js compares them. */
final class Match {
  private static final Set<String> PLAIN=new HashSet<>(Arrays.asList("park parc national provincial regional state county conservation reserve preserve area lake lac river road trail forest place the of and de du la".split(" ")));
  final String[] q; final boolean[] plain; final int rare;
  Match(String s){ List<String> l=words(s); q=l.toArray(new String[0]); plain=new boolean[q.length]; int n=0; for(int i=0;i<q.length;i++){ plain[i]=PLAIN.contains(q[i]); if(!plain[i]) n++; } rare=n; }
  static List<String> words(String s){ List<String> o=new ArrayList<>(); StringBuilder b=new StringBuilder();
    for(int i=0;i<=s.length();i++){ char c=i<s.length()?s.charAt(i):' '; if(Character.isLetterOrDigit(c)&&c!='\u02bb'&&c!='\u02bc') b.append(c); else if(c!='\''&&c!='\u2019'&&c!='\u02bb'&&c!='\u02bc'&&c!='.'&&b.length()>0){ o.add(b.toString()); b.setLength(0); } } return o; }
  /** Single-letter slips between two words, counting a swapped pair as one. Anything over k comes back as k+1. */
  static int slips(String a,String b,int k){ int n=a.length(),m=b.length(); if(Math.abs(n-m)>k) return k+1; int[] p2=new int[m+1],p=new int[m+1],c=new int[m+1]; for(int j=0;j<=m;j++) p[j]=j;
    for(int i=1;i<=n;i++){ c[0]=i; int lo=i; for(int j=1;j<=m;j++){ int d=a.charAt(i-1)==b.charAt(j-1)?0:1; c[j]=Math.min(Math.min(p[j],c[j-1])+1,p[j-1]+d); if(i>1&&j>1&&a.charAt(i-1)==b.charAt(j-2)&&a.charAt(i-2)==b.charAt(j-1)) c[j]=Math.min(c[j],p2[j-2]+1); lo=Math.min(lo,c[j]); }
      if(lo>k) return k+1; int[] t=p2; p2=p; p=c; c=t; } return Math.min(p[m],k+1); }
  /** 0 is a perfect fit, bigger is worse, -1 is not a match. */
  int cost(String name){ if(q.length==0) return -1; List<String> w=words(name); int sum=0,miss=0; boolean[] used=new boolean[w.size()];
    for(int i=0;i<q.length;i++){ String t=q[i]; int n=t.length(),best=999,at=-1,k=n<4||Character.isDigit(t.charAt(0))?0:n<6?1:2; boolean last=i==q.length-1;
      for(int j=0;j<w.size()&&best>0;j++){ String x=w.get(j); int c=999;
        if(x.equals(t)) c=0; else if(x.startsWith(t)&&(last||n>2)) c=last?5:10; else if(n>2&&x.contains(t)) c=30;
        else if(k>0&&x.charAt(0)==t.charAt(0)){ int d=slips(t,x,k); if(d<=k) c=35*d; else if(last&&n>4&&x.length()>n){ d=slips(t,x.substring(0,n),k); if(d<=k) c=35*d+10; } }
        if(c<best){ best=c; at=j; } }
      if(at>=0){ sum+=best; used[at]=true; } else if(plain[i]){ if(rare==0) return -1; sum+=30; } else { miss++; sum+=100; } }
    if(rare>0&&(miss*2>rare||miss==rare)) return -1; int more=0; for(int j=0;j<used.length;j++) if(!used[j]) more+=PLAIN.contains(w.get(j))?3:15; return sum+Math.min(45,more); }
  static double far(double km){ return Math.min(30,km/50); }
}
