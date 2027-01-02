package app.bushline;
import java.util.List;
/** Which file in assets/www/ an address of the page means, folders included, and its type. */
class Page {
  /** Null for an address that points out of the folder. */
  static String file(List<String> path){ if(path.isEmpty()) return "index.html"; StringBuilder o=new StringBuilder();
    for(String s:path){ if(s.contains("..")) return null; if(o.length()>0) o.append('/'); o.append(s); } return o.toString(); }
  static String type(String f){ return f.endsWith(".js")?"application/javascript":f.endsWith(".css")?"text/css":f.endsWith(".txt")?"text/plain":f.endsWith(".json")?"application/json":f.endsWith(".jpg")?"image/jpeg":f.endsWith(".png")?"image/png":f.endsWith(".svg")?"image/svg+xml":f.endsWith(".woff2")?"font/woff2":f.endsWith(".bin")?"application/octet-stream":"text/html"; }
}
