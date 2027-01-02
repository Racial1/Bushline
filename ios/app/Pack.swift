import Foundation

/// Trail regions on this phone: one .blp file each, read in place. The same as Pack.java.
final class Pack {
  static let me = Pack()
  let dir = Place.dir("trails"); private let lock = Lock(), turns = Lock(); private var regs: [String: Region] = [:], turn = 0

  final class Region { let id: String, head: Data, file: Chunk, url: URL, base: Int64, no: Int64, nl: Int, cells: [String: [NSNumber]]; private let lock = Lock(); private var kept: Data?
    init(_ u: URL) throws { url = u; file = try Chunk(u); let b = [UInt8](try file.read(0, 8)); if b[0] != 0x42 || b[1] != 0x4C || b[2] != 0x50 || b[3] != 0x33 { throw Oops("not a trail region") }
      let n = b[4..<8].reduce(0) { $0 << 8 | Int($1) }; if n <= 0 || n > 50_000_000 { throw Oops("damaged") }
      head = try Gz.unzip(try file.read(8, n)); guard let h = try JSONSerialization.jsonObject(with: head) as? [String: Any], let i = h["id"] as? String, plainName(i), let c = h["cells"] as? [String: [NSNumber]], let s = h["names"] as? [NSNumber], s.count > 1 else { throw Oops("damaged") }
      id = i; cells = c; base = Int64(8 + n); no = base + s[0].int64Value; nl = s[1].intValue; if no + Int64(nl) != file.size { throw Oops("incomplete") } }
    /// The names in this region, unpacked. Kept between searches, because unpacking is most of the work. iOS says when it needs the memory back.
    func names(keep: Bool) throws -> Data { try lock { if let k = kept { return k }; let t = try Gz.unzip(try file.read(no, nl)); if keep { kept = t }; return t } }
    var held: Int { lock { kept?.count ?? 0 } }
    func forget() { lock { kept = nil } } }

  private init() { for f in Place.list(dir) where f.pathExtension == "blp" { if let r = try? Region(f) { regs[r.id] = r } } }
  private var all: [Region] { lock { regs.keys.sorted().map { regs[$0]! } } }
  func forget() { all.forEach { $0.forget() } }
  func headers() -> Data { var o = Data("[".utf8); for r in all { if o.count > 1 { o.append(44) }; o.append(Data("{\"bytes\":\(r.file.size),".utf8)); o.append(r.head.dropFirst()) }; o.append(93); return o }
  /// Everything known about one square: the person's own saved copy first, then each region that touches it.
  func cell(_ id: String, _ saved: Data?) throws -> Data? { var o = Data("[".utf8); if let s = saved { o.append(Data("{\"id\":\"\",\"c\":".utf8)); o.append(s); o.append(125) }
    for r in all { guard let a = r.cells[id], a.count > 1 else { continue }; if o.count > 1 { o.append(44) }; o.append(Data("{\"id\":\"\(r.id)\",\"c\":".utf8)); o.append(try Gz.unzip(try r.file.read(r.base + a[0].int64Value, a[1].intValue))); o.append(125) }
    if o.count == 1 { return nil }; o.append(93); return o }
  /// Checks a finished file before it replaces the old one, so a bad download never costs a working region.
  func install(_ part: URL) throws { try lock { let id = try Region(part).id, f = dir.appendingPathComponent(id + ".blp"); if !Place.move(part, f) { throw Oops("could not save") }; regs[id] = try Region(f) } }
  func remove(_ id: String) { lock { if let r = regs.removeValue(forKey: id) { Place.drop(r.url) } } }

  /// Reads through every name in the downloaded regions and keeps the closest fits. A newer search stops an older one.
  /// kinds and regions are lists split by commas, and has is a pattern the name must hold. Empty means any. With no words, the nearest come first.
  func find(_ q: String, _ lon: Double, _ lat: Double, _ kinds: String, _ has: String, _ regions: String, _ most: Int) -> String {
    let mine: Int = turns { turn += 1; return turn }; func old() -> Bool { turns { turn != mine } }
    let near = q.isEmpty, re = has.isEmpty ? nil : try? NSRegularExpression(pattern: has), ks = Set(kinds.split(separator: ",").map { Array($0.utf8) }), gs = Set(regions.split(separator: ",").map(String.init)), k = cos(lat * .pi / 180), m = Match(q)
    let room = Int(min(ProcessInfo.processInfo.physicalMemory / 16, 200_000_000)); var hits: [(Double, [Any])] = [], stop = false
    for g in all where gs.isEmpty || gs.contains(g.id) { if old() { return "[]" }
      guard let t = try? g.names(keep: all.reduce(0) { $0 + $1.held } < room) else { continue }
      t.withUnsafeBytes { (b: UnsafeRawBufferPointer) in var at = 0, n = 0; let size = b.count
        // A line is: folded name, name, kind, lon, lat. Only the lines that could fit are made into text.
        while at < size { n += 1; if n & 4095 == 0 && old() { stop = true; return }
          var a: UInt32 = 0, f: UInt32 = 0, i = at, gap = true; while i < size && b[i] != 9 { let v = Match.bit(b[i]); if v != 0 { a |= v; if gap { f |= v } }; gap = v == 0; i += 1 }
          var end = i; while end < size && b[end] != 10 { end += 1 }; let line = at; at = end + 1
          if !near && !m.may(a, f) { continue }
          if !ks.isEmpty { var u = i + 1; while u < end && b[u] != 9 { u += 1 }; u += 1; var v = u; while v < end && b[v] != 9 { v += 1 }; if u >= end || !ks.contains(Array(b[u..<v])) { continue } }
          let s = String(decoding: b[line..<i], as: UTF8.self), c = near ? 0 : m.cost(s); if c < 0 || re != nil && re!.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) == nil { continue }
          let p = String(decoding: b[line..<end], as: UTF8.self).components(separatedBy: "\t"); guard p.count > 4, let x = Int(p[3]), let y = Int(p[4]) else { continue }
          let d = hypot((Double(x) / 1e5 - lon) * k, Double(y) / 1e5 - lat) * 111.2; hits.append((near ? d : Double(c) + Match.far(d), [p[1], p[2], x, y]))
          if hits.count > 2000 { Pack.sort(&hits); hits.removeSubrange(min(most, hits.count)...) } } }
      if stop { return "[]" } }
    Pack.sort(&hits); return json(hits.prefix(most).map { $0.1 }) }
  /// Equal ones stay in the order they came, as Java sorts them.
  private static func sort(_ h: inout [(Double, [Any])]) { h = h.enumerated().sorted { $0.element.0 != $1.element.0 ? $0.element.0 < $1.element.0 : $0.offset < $1.offset }.map { $0.element } }
}
