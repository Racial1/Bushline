import Foundation
import WebKit

/// Answers the addresses the page asks for: its own files, pieces of the map, saved things. The same addresses as in MainActivity.serve().
final class Serve: NSObject, WKURLSchemeHandler {
  static let SCHEME = "bushline", HOME = URL(string: "bushline://app/index.html")!
  private let www = Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL
  /// Every group of servers has threads of its own, so that one that hangs can't hold up the others.
  private let near = pool(6), tiles = pool(8), vector = pool(4), pics = pool(4), slow = pool(2), sharp = pool(4), drawn = pool(4), late = pool(1, .utility)
  static let results = Results()
  final class Results { private let l = Lock(); private var m: [Int: Data] = [:]; func put(_ i: Int, _ d: Data) { l { m[i] = d } }; func take(_ i: Int) -> Data? { l { m.removeValue(forKey: i) } } }

  /// Asked for and not answered yet. Only touched on the main thread. WebKit doesn't forgive an answer to a request that the page has dropped.
  private var open: [ObjectIdentifier: [Operation]] = [:]
  func webView(_ w: WKWebView, stop t: WKURLSchemeTask) { open.removeValue(forKey: ObjectIdentifier(t))?.forEach { $0.cancel() } }
  func webView(_ w: WKWebView, start t: WKURLSchemeTask) { open[ObjectIdentifier(t)] = []; on(near, t) { self.serve(t) } }
  private func on(_ q: OperationQueue, _ t: WKURLSchemeTask, _ f: @escaping () -> Void) { let o = BlockOperation(block: f); if open[ObjectIdentifier(t)] == nil { return }; open[ObjectIdentifier(t)]!.append(o); q.addOperation(o) }
  private func say(_ t: WKURLSchemeTask, _ code: Int, _ type: String = "text/plain", _ d: Data = Data()) { DispatchQueue.main.async { if self.open.removeValue(forKey: ObjectIdentifier(t)) == nil { return }
    let text = type.hasPrefix("text") || type.contains("json") || type.contains("javascript")
    t.didReceive(HTTPURLResponse(url: t.request.url!, statusCode: code, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type + (text ? "; charset=utf-8" : ""), "Content-Length": "\(d.count)", "Cache-Control": "no-store"])!); t.didReceive(d); t.didFinish() } }

  private func serve(_ t: WKURLSchemeTask) { guard let u = t.request.url, let c = URLComponents(url: u, resolvingAgainstBaseURL: false) else { return say(t, 404) }
    let p = c.path.split(separator: "/").map(String.init), a = p.first ?? "index.html", q = c.queryItems ?? []
    switch a {
    case "tile": guard p.count == 5, let z = Int(p[2]), let x = Int(p[3]), let y = Int(p[4]), z >= 0, z < 31 else { return say(t, 404) }; tile(t, p[1], z, x, y, q.contains { $0.name == "fresh" })
    case "kv": if let d = Store.me.kv(q.first { $0.name == "k" }?.value ?? "") { say(t, 200, "application/json", d) } else { say(t, 404) }
    case "cell": guard p.count == 2 else { return say(t, 404) }; do { if let d = try Pack.me.cell(p[1], Store.me.kv("cell/" + p[1])) { say(t, 200, "application/json", d) } else { say(t, 404) } } catch { say(t, 504) }
    case "packs": say(t, 200, "application/json", Pack.me.headers())
    case "maps": say(t, 200, "application/json", Data(Maps.me.list().utf8))
    case "result": if let d = p.count == 2 ? Int(p[1]).flatMap(Serve.results.take) : nil { say(t, 200, "text/plain", d) } else { say(t, 404) }
    case "pts": guard p.count == 3, let r = Int64(p[1]), let n = Int64(p[2]) else { return say(t, 404) }; say(t, 200, "application/json", Data(Store.me.pts(r, n).utf8))
    default: let f = (p.isEmpty ? www.appendingPathComponent(a) : p.reduce(www) { $0.appendingPathComponent($1) }).standardizedFileURL
      guard f.path.hasPrefix(www.path + "/"), let d = try? Data(contentsOf: f, options: .mappedIfSafe) else { return say(t, 404) }; say(t, 200, Serve.types[f.pathExtension] ?? "application/octet-stream", d) } }
  private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "txt": "text/plain", "json": "application/json", "jpg": "image/jpeg", "png": "image/png", "svg": "image/svg+xml", "woff2": "font/woff2"]

  private func tile(_ t: WKURLSchemeTask, _ s: String, _ z: Int, _ x: Int, _ y: Int, _ fresh: Bool) { let base = s == "base", type = base ? "application/x-protobuf" : s == "dem" || s == "osm" ? "image/png" : "image/jpeg"
    func fail(_ e: Error) { if let h = e as? Net.Http, h.code >= 400, h.code < 500 { say(t, h.code == 404 ? 404 : 403) } else { say(t, 504) } }
    func later(_ q: OperationQueue, _ f: @escaping () -> Void) { DispatchQueue.main.async { self.on(q, t, f) } }
    if s == "osm" { return later(pics) { do { self.say(t, 200, type, try Net.osm(z, x, y, fresh: fresh)) } catch { fail(error) } } } // kept out of the map database, so it can't be saved for offline
    let m = base && !fresh ? Maps.me.tile(z, x, y) : nil; if let m = m, m.whole { return say(t, 200, type, m.b) }
    if !fresh, let b = Store.me.tile(s, z, x, y) { late.addOperation { Store.me.touch(s, z, x, y) }; return b.isEmpty && !base ? say(t, 404) : say(t, 200, type, b) }
    if !Net.online() { if let m = m { return say(t, 200, type, m.b) }; return say(t, 404) }
    /* On the edge of a downloaded map, its own half is shown if the internet can't deliver within a few seconds. */
    if let m = m { DispatchQueue.main.asyncAfter(deadline: .now() + 4) { self.say(t, 200, type, m.b) } }
    later(queue(s)) { do { let b = try Net.tile(s, z, x, y); if !Net.blank(s, b) { try? Store.me.putTile(s, z, x, y, b, pin: false) }; if b.isEmpty && !base { self.say(t, 404) } else { self.say(t, 200, type, b) } } catch { if let m = m { self.say(t, 200, type, m.b) } else { fail(error) } } } }
  private func queue(_ s: String) -> OperationQueue { if s == "base" { return vector }; if s == "lidar" { return slow }; if s == "weld" { return pics }; if s.hasPrefix("h") { return sharp }; return s.hasPrefix("yk") || ["naip", "cz", "wa", "sa", "nt", "pt", "us_ct", "us_in", "us_md", "us_nc", "us_ny", "us_oh", "us_pa", "us_wv"].contains(s) ? drawn : tiles }
}
