import Foundation

/// Reads single tiles straight out of a PMTiles 3 file (docs.protomaps.com/pmtiles). The same as Pm.java.
final class Pm {
  let file: Chunk, meta: Data; private let min, max: Int, leaf, data: Int64, gzDir, gzTile: Bool; private var root = Dir()
  /// Zoom 12 squares that lie wholly inside the region: row -> first,last,first,last... Anything else is only half drawn here.
  var rows: [Int: [Int]] = [:]
  private final class Dir { var id: [Int64] = [], run: [Int64] = [], len: [Int] = [], off: [Int64] = [] }
  private let lock = Lock(); private var seen: [Int64: Dir] = [:], order: [Int64] = []

  init(_ u: URL) throws { file = try Chunk(u); let h = [UInt8](try file.read(0, 127)); if String(decoding: h[0..<7], as: UTF8.self) != "PMTiles" || h[7] != 3 { throw Oops("not a background map") }
    if h[99] != 1 || h[97] < 1 || h[97] > 2 || h[98] < 1 || h[98] > 2 { throw Oops("unknown kind of map") }
    func n(_ i: Int) -> Int64 { Int64(bitPattern: h[i..<(i + 8)].reversed().reduce(UInt64(0)) { $0 << 8 | UInt64($1) }) }
    for i in stride(from: 8, to: 72, by: 16) { let o = n(i), l = n(i + 8); if o < 0 || l < 0 || o > file.size || l > file.size - o { throw Oops("incomplete") } }
    gzDir = h[97] == 2; gzTile = h[98] == 2; min = Int(h[100]); max = Int(h[101]); leaf = n(40); data = n(56)
    let m = try file.read(n(24), try Pm.small(n(32))); meta = h[97] == 2 ? try Gz.unzip(m) : m; root = try dir(n(8), try Pm.small(n(16))) }
  private static func small(_ n: Int64) throws -> Int { if n < 0 || n > 50_000_000 { throw Oops("damaged") }; return Int(n) }
  private func dir(_ at: Int64, _ n: Int) throws -> Dir { var d = try file.read(at, n); if gzDir { d = try Gz.unzip(d) }; let b = [UInt8](d); var p = 0
    func num() throws -> Int64 { var v: Int64 = 0, s: Int64 = 0; while s < 64 { if p >= b.count { break }; let c = b[p]; p += 1; v |= Int64(c & 127) << s; if c < 128 { return v }; s += 7 }; throw Oops("damaged") }
    let c = try num(); if c < 0 || c > b.count { throw Oops("damaged") }; let o = Dir(), k = Int(c); var id: Int64 = 0
    for _ in 0..<k { id &+= try num(); o.id.append(id) }; for _ in 0..<k { o.run.append(try num()) }; for _ in 0..<k { o.len.append(try Pm.small(try num())) }
    for i in 0..<k { let v = try num(); o.off.append(v == 0 && i > 0 ? o.off[i - 1] + Int64(o.len[i - 1]) : v - 1) }; return o }
  /// Tiles are numbered zoom by zoom along a Hilbert curve.
  static func id(_ z: Int, _ x0: Int, _ y0: Int) -> Int64 { var x = x0, y = y0, d = Int64(((1 << (2 * z)) - 1) / 3)
    for s in stride(from: z - 1, through: 0, by: -1) { let n = 1 << s, a = x & n != 0 ? 1 : 0, b = y & n != 0 ? 1 : 0; d += Int64((3 * a) ^ b) << Int64(2 * s); if b == 0 { if a == 1 { x = n - 1 - (x & (n - 1)); y = n - 1 - (y & (n - 1)) }; swap(&x, &y) } }
    return d }
  /// Nil when the file has nothing for that tile.
  func tile(_ z: Int, _ x: Int, _ y: Int) throws -> Data? { if z < min || z > max { return nil }; let t = Pm.id(z, x, y); var d = root
    for _ in 0..<4 { var lo = 0, hi = d.id.count; while lo < hi { let m = (lo + hi) / 2; if d.id[m] <= t { lo = m + 1 } else { hi = m } }; let i = lo - 1; if i < 0 { return nil }
      if d.run[i] > 0 { if t - d.id[i] >= d.run[i] { return nil }; let b = try file.read(data + d.off[i], d.len[i]); return gzTile ? try Gz.unzip(b) : b }
      let at = leaf + d.off[i]; if let n = lock({ seen[at] }) { d = n } else { let n = try dir(at, d.len[i]); lock { if seen[at] == nil { seen[at] = n; order.append(at); if order.count > 24 { seen[order.removeFirst()] = nil } } }; d = n } }
    return nil }
  /// Whether everything on this tile lies inside the region, so a blank there means nothing is mapped.
  func whole(_ z: Int, _ x: Int, _ y: Int) -> Bool { let s = 12 - z; func span(_ v: Int) -> (Int, Int) { s > 0 ? (v << s, ((v + 1) << s) - 1) : (v >> -s, v >> -s) }; let (x0, x1) = span(x), (y0, y1) = span(y)
    for r in y0...y1 { let a = rows[r] ?? []; if !stride(from: 0, to: a.count - 1, by: 2).contains(where: { x0 >= a[$0] && x1 <= a[$0 + 1] }) { return false } }; return true }
}

/// Background maps for whole regions: one .pmtiles file each. The same as Maps.java.
final class Maps {
  static let me = Maps()
  let dir = Place.dir("maps"); private let lock = Lock(); private var all: [String: One] = [:]
  private final class One { let id: String, head: String, url: URL, pm: Pm
    init(_ u: URL) throws { url = u; pm = try Pm(u); guard let m = try JSONSerialization.jsonObject(with: pm.meta) as? [String: Any], let h = m["bushline"] as? [String: Any], let i = h["id"] as? String, plainName(i), let r = h["rows"] as? [String: [NSNumber]] else { throw Oops("bad name") }
      id = i; head = json(h); for (k, v) in r { if let n = Int(k) { pm.rows[n] = v.map { $0.intValue } } } } }
  private init() { for f in Place.list(dir) where f.pathExtension == "pmtiles" { if let m = try? One(f) { all[m.id] = m } } }
  private var each: [One] { lock { all.keys.sorted().map { all[$0]! } } }
  /// Whole tiles need nothing else. On a region's edge the file only has its own side, so that one is a stand-in for when the internet can't help.
  func tile(_ z: Int, _ x: Int, _ y: Int) -> (b: Data, whole: Bool)? { var h: Data?; for m in each { guard let b = try? m.pm.tile(z, x, y) as Data?? else { continue }; if m.pm.whole(z, x, y) { return ((b ?? nil) ?? Data(), true) }; if let b = b ?? nil, b.count > h?.count ?? -1 { h = b } }; return h.map { ($0, false) } }
  /// The maps on this phone, and how much of each unfinished download is here.
  func list() -> String { var p: [String: Any] = [:]; for f in Place.list(dir) where f.pathExtension == "part" { let n = f.lastPathComponent.split(separator: ".").map(String.init); if n.count == 3 { p[n[0]] = ["n": Place.size(f), "sha": n[1]] } }
    return "{\"maps\":[" + each.map { "{\"bytes\":\($0.pm.file.size)," + $0.head.dropFirst() }.joined(separator: ",") + "],\"parts\":" + json(p) + "}" }
  /// Where a download waits. Leftovers of an older version of the same map go, because they can never be finished.
  func part(_ id: String, _ sha: String) -> URL { let p = dir.appendingPathComponent(id + "." + sha.prefix(16) + ".part"); drop(id, p); return p }
  private func drop(_ id: String, _ keep: URL?) { for f in Place.list(dir) where f.lastPathComponent.hasPrefix(id + ".") && f.pathExtension == "part" && f.lastPathComponent != keep?.lastPathComponent { Place.drop(f) } }
  /// Checks a finished file before it replaces the old one.
  func install(_ part: URL, _ want: String) throws { try lock { do { if try One(part).id != want { throw Oops("That is the map of another region") } } catch { Place.drop(part); throw error }
    let f = dir.appendingPathComponent(want + ".pmtiles"); if !Place.move(part, f) { throw Oops("Could not save the map") }; all[want] = try One(f) } }
  func remove(_ id: String) { lock { drop(id, nil); if let m = all.removeValue(forKey: id) { Place.drop(m.url) } } }
}
