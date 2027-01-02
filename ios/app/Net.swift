import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
import CryptoKit

/// All network access. Only the public services named in Net.java can be reached: ios/build.py copies that list and the map addresses into servers.json.
enum Net {
  struct Http: Error { let code: Int; var text = "" }
  private struct Servers: Decodable { let hosts: [String], tiles: [String: String], version: String, repo: String }
  private static let servers: Servers = { let u = Bundle.main.url(forResource: "servers", withExtension: "json"); return u.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(Servers.self, from: $0) } ?? Servers(hosts: [], tiles: [:], version: "?", repo: "") }()
  private static let hosts = Set(servers.hosts)
  static var version: String { servers.version }
  private static let agent = "Bushline/1.0 (personal offline trail map; iOS)"
  /// App name, version and project page, so that OpenStreetMap can tell who is asking.
  private static let name = "Bushline/\(servers.version) " + (servers.repo.isEmpty ? "(iOS)" : "(iOS; +https://github.com/\(servers.repo))")
  /// Set by Phone.swift.
  static var online: () -> Bool = { true }
  /// Waits while iOS has the app asleep, and says whether it did. What broke off because of that isn't the server's fault.
  static var nap: () -> Bool = { false }

  // ---- one delegate for every request, so that a redirect is checked and a wrong or endless answer stops at once ----
  private final class Job { let done = DispatchSemaphore(value: 0), most: Int, want: [Int]; var code = 0, data = Data(), err: Error?, hops = 0, head: ((Int) throws -> Void)?, bit: ((Data) throws -> Void)?; init(_ m: Int, _ w: [Int]) { most = m; want = w } }
  private final class Ear: NSObject, URLSessionDataDelegate { let lock = Lock(); var jobs: [Int: Job] = [:]; var free = false // free: OpenStreetMap's tile server, which isn't in the list
    func job(_ t: URLSessionTask) -> Job? { lock { jobs[t.taskIdentifier] } }
    func urlSession(_ s: URLSession, task t: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest q: URLRequest, completionHandler go: @escaping (URLRequest?) -> Void) {
      guard let j = job(t) else { return go(nil) }; j.hops += 1; if !free && j.hops <= 5 && Net.allowed(q.url) { go(q) } else { j.err = Http(code: 403); go(nil) } }
    func urlSession(_ s: URLSession, dataTask t: URLSessionDataTask, didReceive r: URLResponse, completionHandler go: @escaping (URLSession.ResponseDisposition) -> Void) {
      guard let j = job(t) else { return go(.cancel) }; j.code = (r as? HTTPURLResponse)?.statusCode ?? 0
      do { if let h = j.head { try h(j.code) }; if !j.want.contains(j.code) { throw Http(code: j.code) }; go(.allow) } catch { if j.err == nil { j.err = error }; go(.cancel) } }
    func urlSession(_ s: URLSession, dataTask t: URLSessionDataTask, didReceive d: Data) {
      guard let j = job(t), j.err == nil else { return }
      do { if let b = j.bit { try b(d) } else { j.data.append(d); if j.data.count > j.most { throw Http(code: 413) } } } catch { j.err = error; t.cancel() } }
    func urlSession(_ s: URLSession, task t: URLSessionTask, didCompleteWithError e: Error?) { let j: Job? = lock { jobs.removeValue(forKey: t.taskIdentifier) }; if let j = j { if j.err == nil { j.err = e }; j.done.signal() } } }
  private static func session(_ ear: Ear, _ cache: URLCache?) -> URLSession { let c = URLSessionConfiguration.ephemeral; c.urlCache = cache; c.httpMaximumConnectionsPerHost = 10; c.httpCookieStorage = nil; c.httpShouldSetCookies = false; c.urlCredentialStorage = nil; c.timeoutIntervalForResource = 86400
    if cache == nil { c.requestCachePolicy = .reloadIgnoringLocalCacheData }; return URLSession(configuration: c, delegate: ear, delegateQueue: nil) }
  private static let ear = Ear(), web = session(ear, nil)
  private static let osmEar: Ear = { let e = Ear(); e.free = true; return e }()
  private static let osmWeb = session(osmEar, URLCache(memoryCapacity: 8 << 20, diskCapacity: 100 << 20, directory: Place.cache.appendingPathComponent("osm")))

  private static func allowed(_ u: URL?) -> Bool { u?.scheme == "https" && hosts.contains(u?.host ?? "") }
  private static func run(_ q: URLRequest, _ j: Job, _ s: URLSession, _ e: Ear) throws -> Data { let t = s.dataTask(with: q); e.lock { e.jobs[t.taskIdentifier] = j }; t.resume(); j.done.wait(); if let x = j.err { throw x }; return j.data }
  private static func ask(_ u: String, _ timeout: Double) throws -> URLRequest {
    #if TEST
    if Phone.me.cut { throw URLError(.notConnectedToInternet) }
    #endif
    guard let a = URL(string: u) ?? u.addingPercentEncoding(withAllowedCharacters: CharacterSet.urlQueryAllowed.union(CharacterSet(charactersIn: "%#"))).flatMap(URL.init(string:)), allowed(a) else { throw Http(code: 403) }
    var q = URLRequest(url: a, timeoutInterval: timeout); q.setValue(agent, forHTTPHeaderField: "User-Agent"); return q }

  static func get(_ u: String, _ timeout: Double, _ most: Int, range: String? = nil) throws -> Data {
    var q = try ask(u, timeout); if let r = range { q.setValue(r, forHTTPHeaderField: "Range"); q.setValue("identity", forHTTPHeaderField: "Accept-Encoding") }
    return try run(q, Job(most, [range == nil ? 200 : 206]), web, ear) }

  /// Downloads a big file, picking up where a dropped connection left off, and checks its fingerprint at the end. tick is told how much there is, and says whether to go on.
  static func file(_ u: String, _ part: URL, _ size: Int64, _ sha: String, _ tick: @escaping (Int64) -> Bool) throws { var last: Error?, at = Place.size(part), n = 0
    while n < 6 && Place.size(part) < size { if n > 0 { Thread.sleep(forTimeInterval: 2 * Double(n)) }
      do { var q = try ask(u, 30); let had = Place.size(part); if had > 0 { q.setValue("bytes=\(had)-", forHTTPHeaderField: "Range") }; q.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
        let j = Job(0, [200, 206]); var f: FileHandle?, d: Int64 = 0; defer { try? f?.close() }
        j.head = { c in if c == 404 { throw Oops("That file isn't there any more. Reopen Offline, Download trails and try again.") }; if c == 416 { Place.drop(part); throw URLError(.cannotDecodeContentData) }; if c != 200 && c != 206 { throw URLError(.badServerResponse) }
          if c == 200 || had == 0 { FileManager.default.createFile(atPath: part.path, contents: nil) }; let h = try FileHandle(forWritingTo: part); d = Int64(try h.seekToEnd()); f = h }
        j.bit = { b in try f?.write(contentsOf: b); d += Int64(b.count); if !tick(d) { throw Http(code: 499, text: "Stopped") }; if d > size { throw Oops("File is bigger than expected") } }
        _ = try run(q, j, web, ear)
      } catch let e as Http { if e.code != 499 { Place.drop(part) }; throw Oops(e.code == 499 ? "Stopped" : "Host not allowed") } catch let e as Oops { Place.drop(part); throw e }
      catch { last = error; if (error as NSError).domain == NSCocoaErrorDomain { throw Oops("Not enough free space on this phone") }; if nap() { n = -1 } }
      // Only tries in a row that bring nothing count, so weak signal doesn't end a big download.
      if !tick(Place.size(part)) { throw Oops("Stopped") }; let now = Place.size(part); n = now > at ? 1 : n + 1; at = now }
    if Place.size(part) != size { throw Oops(last == nil ? "Download incomplete" : "The connection was lost") }
    var h = SHA256(); let f = try FileHandle(forReadingFrom: part); defer { try? f.close() }
    while let b = try f.read(upToCount: 1 << 20), !b.isEmpty { h.update(data: b) }
    if h.finalize().map({ String(format: "%02x", $0) }).joined() != sha { Place.drop(part); throw Oops("The file arrived damaged. Try again.") } }

  /// OpenStreetMap's own map pictures, under https://operations.osmfoundation.org/policies/tiles/ : only what is on screen, never for offline saving, with the app named in each request.
  /// iOS keeps them for as long as the server says. fresh: straight from the server, to see whether it is back.
  static func osm(_ z: Int, _ x: Int, _ y: Int, fresh: Bool) throws -> Data {
    func go(_ p: URLRequest.CachePolicy) throws -> Data { var q = URLRequest(url: URL(string: "https://tile.openstreetmap.org/\(z)/\(x)/\(y).png")!, cachePolicy: p, timeoutInterval: 20); q.setValue(name, forHTTPHeaderField: "User-Agent"); return try run(q, Job(4 << 20, [200]), osmWeb, osmEar) }
    if fresh { return try go(.reloadIgnoringLocalCacheData) }; if !online() { return try go(.returnCacheDataDontLoad) }
    do { return try go(.useProtocolCachePolicy) } catch { if let d = try? go(.returnCacheDataDontLoad) { return d }; throw error } }

  /// OpenFreeMap puts a weekly version in its tile address, so the current template is looked up and remembered.
  private static let baseLock = Lock(); private static var baseNow: String?, baseAt = Date.distantPast
  private static func base() throws -> String { try baseLock { if let b = baseNow, Date().timeIntervalSince(baseAt) < 6 * 3600 { return b }
    if let d = try? get("https://tiles.openfreemap.org/planet", 15, 1 << 20), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let t = (o["tiles"] as? [String])?.first { baseNow = t; baseAt = Date(); UserDefaults.standard.set(t, forKey: "base"); return t }
    guard let t = UserDefaults.standard.string(forKey: "base") else { throw Oops("Map server not reachable") }; baseNow = t; baseAt = Date(timeIntervalSinceNow: -5 * 3600); return t } }

  static let W = 40075016.68557849
  private static func f(_ v: Double, _ n: Int) -> String { String(format: "%.\(n)f", v) }
  /// A tile's edges in web map metres: west, south, east, north.
  private static func box(_ z: Int, _ x: Int, _ y: Int) -> String { let w = W / Double(1 << z), l = -W / 2 + Double(x) * w, u = W / 2 - Double(y) * w; return [l, u - w, l + w, u].map { f($0, 3) }.joined(separator: ",") }
  private static func degrees(_ z: Int, _ x: Int, _ y: Int) -> String { let n = Double(1 << z); func lat(_ y: Int) -> Double { atan(sinh(.pi * (1 - 2 * Double(y) / n))) * 180 / .pi }; return [Double(x) / n * 360 - 180, lat(y + 1), Double(x + 1) / n * 360 - 180, lat(y)].map { f($0, 7) }.joined(separator: ",") }
  /// A NASA tile with nothing in it, because no satellite passed or the day isn't published yet. Not kept, since it can fill in later.
  static func blank(_ s: String, _ b: Data) -> Bool { s.hasPrefix("nasa-") && b.count < 400 }
  /// Servers that draw each picture on request report their errors as text with status 200. That must not be kept as a photo.
  static func isPicture(_ b: Data) -> Bool { let h = [UInt8](b.prefix(8)); return h.count == 8 && (h[0] == 0x89 && h[1] == 0x50 || h[0] == 0xFF && h[1] == 0xD8) }
  /// A missing file, which this server reports as 404, means no lidar there.
  private static let dem = Dem { u, from, len in do { return len == 0 ? try get(u, 45, 8 << 20) : try get(u, 20, 8 << 20, range: "bytes=\(from)-\(from + Int64(len) - 1)") } catch let e as Http where len > 0 && e.code == 404 { throw Dem.Missing() } }
  /// Czechia's terms ask not to overload its server, so the map and a download together ask for four pictures at a time.
  private static let cz = DispatchSemaphore(value: 4)

  /// An empty answer means that the server has nothing there.
  static func tile(_ s: String, _ z: Int, _ x: Int, _ y: Int) throws -> Data {
    if s == "hca" || s == "hus" { return try dem.tile(s, z, x, y) }
    let t: String
    if s == "base" { t = try base() }
    else if s == "lidar" { t = "https://datacube.services.geo.ca/ows/elevation?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=dtm-hillshade&STYLES=&CRS=EPSG:3857&BBOX={box}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE" }
    else if s.range(of: "^nasa-[LS]-\\d{4}-\\d\\d-\\d\\d$", options: .regularExpression) != nil { let a = Array(s); t = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_\(a[5])30_Nadir_BRDF_Adjusted_Reflectance/default/\(String(a[7...]))/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png" }
    else if let u = servers.tiles[s] { t = u } else { throw Http(code: 404) }
    if s == "cz" { cz.wait() }; defer { if s == "cz" { cz.signal() } }
    let u = t.replacingOccurrences(of: "{box}", with: box(z, x, y)).replacingOccurrences(of: "{degrees}", with: degrees(z, x, y)).replacingOccurrences(of: "{z}", with: "\(z)").replacingOccurrences(of: "{x}", with: "\(x)").replacingOccurrences(of: "{y}", with: "\(y)")
    do { let b = try get(u, 20, 8 << 20); if (t.contains("f=image") || t.contains("GetMap") || s == "cz" || s == "ee") && !isPicture(b) { throw Http(code: 502) }; return b }
    catch let e as Http { if e.code == 404 || e.code == 204 { return Data() }; throw e } }
}
