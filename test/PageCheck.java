package app.bushline;
import java.io.*;
import java.util.*;
/** One address per line in, already cut at the slashes by tabs. The file and type the app answers with out. Used by page.js. */
class PageCheck { public static void main(String[] a) throws Exception { BufferedReader r=new BufferedReader(new InputStreamReader(System.in)); String l;
  while((l=r.readLine())!=null){ String f=Page.file(l.isEmpty()?new ArrayList<String>():Arrays.asList(l.split("\t"))); System.out.println(f+" "+(f==null?"":Page.type(f))); } } }
