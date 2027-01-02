import Foundation

/// Sharp heights for the steepness layer, as 258 pixel PNG tiles coded like the Terrarium ones. The same as Dem.java, which explains the how and why.
/// "hca" is Canada's lidar mosaic, read piece by piece from its public files. "hus" is the USGS 3DEP service.
final class Dem {
  struct Missing: Error {}
  /// Bytes from..from+len of an address, or all of it when len is 0. A file that isn't there is Missing.
  typealias Web = (String, Int64, Int) throws -> Data
  static let N = 258
  private static let W = 40075016.68557849, A = 6378137.0, E2 = 0.00669438002290, RAD = Double.pi / 180
  private let web: Web; init(_ w: @escaping Web) { web = w }

  /// An empty answer means there are no heights here.
  func tile(_ src: String, _ z: Int, _ x: Int, _ y: Int) throws -> Data { guard let h = try src == "hca" ? canada(z, x, y) : usa(z, x, y) else { return Data() }
    var raw = [UInt8](repeating: 0, count: Dem.N * Dem.N * 3), any = false
    for i in h.indices { if !(h[i] > -1000 && h[i] < 9000) { continue }; any = true; let v = Int(((h[i] + 32768) * 16 + 0.5).rounded(.down)); raw[i * 3] = UInt8(truncatingIfNeeded: v >> 12); raw[i * 3 + 1] = UInt8(truncatingIfNeeded: v >> 4); raw[i * 3 + 2] = UInt8((v & 15) << 4) }
    return any ? Dem.png(raw) : Data() }

  // ---- US ----
  private func usa(_ z: Int, _ x: Int, _ y: Int) throws -> [Float]? { let N = Dem.N, w = Dem.W / Double(1 << z), l = -Dem.W / 2 + Double(x) * w, t = Dem.W / 2 - Double(y) * w, m = w / 256
    let box = [l - m, t - w - m, l + w + m, t + m].map { String(format: "%.3f", $0) }.joined(separator: ",")
    let b = [UInt8](try web("https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=\(box)&bboxSR=3857&imageSR=3857&size=258,258&format=tiff&pixelType=F32&compression=LZW&interpolation=RSP_BilinearInterpolation&noData=-9999&f=image", 0, 0))
    if b.count < 8 || b[0] != 73 || b[1] != 73 { throw Oops("Not a picture") } // errors come as text with status 200
    var d: [Int: [Int64]] = [:]; let o = Int(try Dem.le(b, 4, 4)), n = Int(try Dem.le(b, o, 2)); for i in 0..<n { let p = o + 2 + 12 * i; if let v = try Dem.field(b, p + 2, 4) { d[Int(try Dem.le(b, p, 2))] = v } }
    guard d[256]?.first == Int64(N), d[257]?.first == Int64(N), d[258]?.first == 32, let tw64 = d[322]?.first, let th64 = d[323]?.first, let at = d[324], let len = d[325], at.count == len.count, let zip = d[259]?.first, tw64 > 0, th64 > 0 else { throw Oops("Unexpected picture") }
    let tw = Int(tw64), th = Int(th64), across = (N + tw - 1) / tw; var h = [Float](repeating: .nan, count: N * N)
    for k in at.indices { let s = Int(at[k]), e = s + Int(len[k]); if s < 0 || e > b.count || e < s { throw Oops("Unexpected picture") }; let q = try Dem.floats(Array(b[s..<e]), Int(zip), tw * th), X = k % across * tw, Y = k / across * th
      for j in 0..<th where Y + j < N { for i in 0..<tw where X + i < N { let v = q[j * tw + i]; if v > -1000 && v < 9000 { h[(Y + j) * N + X + i] = v } } } }
    return h }

  // ---- Canada: one file for each 500 km square of the EPSG:3979 grid, holding the same heights at 1, 2, 4, 8... metres in blocks of 512 ----
  static let MOSAIC = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/"
  private static let SIDE = 500000, B = 512
  private static func ts(_ lat: Double) -> Double { let e = sqrt(E2), s = e * sin(lat * RAD); return tan(.pi / 4 - lat * RAD / 2) / pow((1 - s) / (1 + s), e / 2) }
  private static func ms(_ lat: Double) -> Double { let s = sin(lat * RAD); return cos(lat * RAD) / sqrt(1 - E2 * s * s) }
  private static let NN = log(ms(49) / ms(77)) / log(ts(49) / ts(77)), F = ms(49) / (NN * pow(ts(49), NN)), R0 = A * F * pow(ts(49), NN)
  /// NAD83 longitude and latitude to metres on Canada's Lambert grid (49 and 77 degrees, centred on 95 W, 49 N).
  static func lambert(_ lon: Double, _ lat: Double) -> (Double, Double) { let r = A * F * pow(ts(lat), NN), t = NN * (lon + 95) * RAD; return (r * sin(t), R0 - r * cos(t)) }

  private func canada(_ z: Int, _ x: Int, _ y: Int) throws -> [Float]? { let N = Dem.N, n = Double(1 << z), mid = atan(sinh(.pi * (1 - 2 * (Double(y) + 0.5) / n))), px = Dem.W / n / 256 * cos(mid)
    var lv = 0; while lv < 5 && Double(2 << lv) <= px * 1.7 { lv += 1 }; let step = Double(1 << lv) // the coarsest copy that still suits this zoom, which keeps the downloads small
    var h = [Float](repeating: .nan, count: N * N), any = false; let s = View(self, lv)
    for j in 0..<N { let lat = atan(sinh(.pi * (1 - 2 * (Double(y) + (Double(j) - 0.5) / 256) / n))) / Dem.RAD
      for i in 0..<N { let p = Dem.lambert((Double(x) + (Double(i) - 0.5) / 256) / n * 360 - 180, lat), u = p.0 / step - 0.5, v = -p.1 / step - 0.5, X = Int(floor(u)), Y = Int(floor(v)), fx = u - Double(X), fy = v - Double(Y)
        let a = Double(try s.at(X, Y)) * (1 - fx) + Double(try s.at(X + 1, Y)) * fx, b = Double(try s.at(X, Y + 1)) * (1 - fx) + Double(try s.at(X + 1, Y + 1)) * fx, q = a * (1 - fy) + b * fy
        h[j * N + i] = Float(q); if !q.isNaN { any = true } } } // one unknown corner makes the pixel unknown
    return any ? h : nil }
  /// The whole grid at one level as if it were a single picture, counted from the grid's centre.
  private final class View { let d: Dem, lv, side: Int; var got: [Int: [Float]] = [:], key = Int.min, f: [Float] = []; init(_ d: Dem, _ l: Int) { self.d = d; lv = l; side = Dem.SIDE >> l }
    func at(_ X: Int, _ Y: Int) throws -> Float { let c = Int(floor(Double(X) / Double(side))), r = Int(floor(Double(Y) / Double(side))), i = X - c * side, j = Y - r * side, B = Dem.B, k = ((c * 1024 + i / B) << 32) + r * 1024 + j / B
      if k != key { if let g = got[k] { f = g } else { f = try d.block(lv, c, r, i / B, j / B); got[k] = f }; key = k }
      if f.isEmpty { return .nan }; let v = f[j % B * B + i % B]; return v > -1000 && v < 9000 ? v : .nan } }

  /// The last few blocks and pieces of index. Tiles next to each other share them, and ask for them at the same moment: the second waits for the first.
  private final class Slot { let lock = Lock(); var v: Any? }
  private let keptLock = Lock(); private var kept: [String: Slot] = [:], order: [String] = []
  private func keep<T>(_ k: String, _ make: () throws -> T) throws -> T { let s: Slot = keptLock { if let i = order.firstIndex(of: k) { order.remove(at: i) }; order.append(k); let s = kept[k] ?? Slot(); kept[k] = s; while order.count > 24 { kept[order.removeFirst()] = nil }; return s }
    return try s.lock { if let v = s.v as? T { return v }; let v = try make(); s.v = v; return v } }

  fileprivate func block(_ lv: Int, _ c: Int, _ r: Int, _ bx: Int, _ by: Int) throws -> [Float] { let f = "\(Dem.MOSAIC)\(c + 6)_\(2 - r)-mosaic-1m-dtm.tif"; guard let d = try index(f)[lv] else { return [] }
    return try keep("\(f)\(lv)/\(bx)/\(by)") { let k = Int64(by) * d.across + Int64(bx), len = try entry(f, d.lens, d.lenSize, k); if len == 0 { return [] } // nothing surveyed in this block
      return try Dem.floats([UInt8](try web(f, try entry(f, d.at, d.atSize, k), Int(len))), 5, Dem.B * Dem.B) } }
  /// One number out of a long list in the file. The numbers around it are fetched with it, because the next block needs those.
  private func entry(_ f: String, _ at: Int64, _ size: Int, _ k: Int64) throws -> Int64 { let page: Int64 = 16384, from = at + k * Int64(size) / page * page; let b = try keep("\(f)@\(from)") { [UInt8](try web(f, from, Int(page))) }; return try Dem.le(b, Int(at + k * Int64(size) - from), size) }

  private struct Level { var across: Int64 = 0, at: Int64 = 0, atSize = 0, lens: Int64 = 0, lenSize = 0 }
  private let filesLock = Lock(); private var files: [String: [Level?]] = [:]
  private func index(_ f: String) throws -> [Level?] { if let o = filesLock({ files[f] }) { return o }; var o = [Level?](repeating: nil, count: 6); let b: [UInt8]
    do { b = [UInt8](try web(f, 0, 16384)) } catch is Missing { let e = o; filesLock { files[f] = e }; return e } // a square with no lidar at all
    let kind = b.count < 16 ? 0 : try Dem.le(b, 2, 2); if kind != 43 || b[0] != 73 { throw Oops("Unexpected heights file") }
    var at = try Dem.le(b, 8, 8)
    while at > 0 && at < Int64(b.count - 512) { let n = Int(try Dem.le(b, Int(at), 8)); var p = Int(at) + 8, w: Int64 = 0, zip: Int64 = 0, bits: Int64 = 0, d = Level()
      for _ in 0..<n { let g = try Dem.le(b, p, 2), s = Dem.size(Int(try Dem.le(b, p + 2, 2))), v = try Dem.le(b, p + 12, s); if g == 256 { w = v }; if g == 258 { bits = v }; if g == 259 { zip = v }; if g == 324 { d.at = try Dem.le(b, p + 12, 8); d.atSize = s }; if g == 325 { d.lens = try Dem.le(b, p + 12, 8); d.lenSize = s }; p += 20 }
      for l in 0..<6 where w == Int64(Dem.SIDE >> l) && zip == 5 && bits == 32 { d.across = (w + Int64(Dem.B) - 1) / Int64(Dem.B); o[l] = d }
      at = try Dem.le(b, p, 8) }
    if o[0] == nil { throw Oops("Unexpected heights file") }; let e = o; filesLock { files[f] = e }; return e }

  // ---- reading TIFF ----
  private static func size(_ type: Int) -> Int { type == 3 ? 2 : type == 4 ? 4 : type == 16 || type == 12 ? 8 : 1 }
  static func le(_ b: [UInt8], _ p: Int, _ n: Int) throws -> Int64 { if p < 0 || p + n > b.count { throw Oops("Unexpected heights file") }; var v: Int64 = 0; for i in stride(from: n - 1, through: 0, by: -1) { v = v << 8 | Int64(b[p + i]) }; return v }
  /// The whole numbers of one field, starting at its type.
  private static func field(_ b: [UInt8], _ p: Int, _ w: Int) throws -> [Int64]? { let t = Int(try le(b, p, 2)), n = Int(try le(b, p + 2, w)), s = size(t); if t != 3 && t != 4 { return nil }; if n > b.count { throw Oops("Unexpected picture") }; var at = p + 2 + w; if n * s > w { at = Int(try le(b, at, w)) }; return try (0..<n).map { try le(b, at + $0 * s, s) } }
  static func floats(_ b: [UInt8], _ packing: Int, _ n: Int) throws -> [Float] { let r = packing == 1 ? b : packing == 5 ? try lzw(b, n * 4) : []; if r.count < n * 4 { throw Oops("Unexpected heights file") }
    return r.withUnsafeBytes { p in (0..<n).map { Float(bitPattern: UInt32(littleEndian: p.loadUnaligned(fromByteOffset: $0 * 4, as: UInt32.self))) } } }
  static func lzw(_ b: [UInt8], _ n: Int) throws -> [UInt8] { var o = [UInt8](repeating: 0, count: n), at = [Int](repeating: 0, count: 4097), len = at, next = 258, bits = 9, old = -1, w = 0, have = 0, buf = 0, p = 0 // each code is a run already written to o
    while w < n { while have < bits { if p >= b.count { throw Oops("Heights cut short") }; buf = buf << 8 | Int(b[p]); p += 1; have += 8 }; let c = (buf >> (have - bits)) & ((1 << bits) - 1); have -= bits; buf &= (1 << have) - 1
      if c == 257 { break }; if c == 256 { next = 258; bits = 9; old = -1; continue }
      let s = w; if c < 256 { o[w] = UInt8(c); w += 1 } else { if c > next || c == next && old < 0 || c < 258 { throw Oops("Damaged heights") }; let a = c < next ? at[c] : at[4096], l = c < next ? len[c] : len[4096] + 1; var i = 0; while i < l && w < n { o[w] = o[a + i]; w += 1; i += 1 } }
      if old >= 0 && next < 4096 { at[next] = at[4096]; len[next] = len[4096] + 1; next += 1 } // the last run plus the byte after it, which is where this one starts
      at[4096] = s; len[4096] = w - s; old = c; if next >= (1 << bits) - 1 && bits < 12 { bits += 1 } }
    return o }

  // ---- writing PNG ----
  private static func png(_ raw: [UInt8]) -> Data { let S = N * 3; var l = [UInt8](); l.reserveCapacity((S + 1) * N) // each byte is stored as its difference from the one above and beside it
    for j in 0..<N { l.append(4); for i in 0..<S { let p = j * S + i, a = i < 3 ? 0 : Int(raw[p - 3]), b = j == 0 ? 0 : Int(raw[p - S]), c = i < 3 || j == 0 ? 0 : Int(raw[p - S - 3]), q = a + b - c, x = abs(q - a), y = abs(q - b), z = abs(q - c); l.append(raw[p] &- UInt8(x <= y && x <= z ? a : y <= z ? b : c)) } }
    var f = Data([137, 80, 78, 71, 13, 10, 26, 10]); let n = [UInt8(N >> 8), UInt8(N & 255)]
    func be(_ v: UInt32) { f.append(contentsOf: [UInt8(v >> 24), UInt8(v >> 16 & 255), UInt8(v >> 8 & 255), UInt8(v & 255)]) }
    func chunk(_ t: String, _ b: Data) { let d = [UInt8](Data(t.utf8) + b); be(UInt32(b.count)); f.append(contentsOf: d); be(UInt32(crc32(0, d, UInt32(d.count)))) }
    chunk("IHDR", Data([0, 0] + n + [0, 0] + n + [8, 2, 0, 0, 0])); chunk("IDAT", Gz.deflated(Data(l))); chunk("IEND", Data()); return f }
}
