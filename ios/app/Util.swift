import Foundation

/// Something that went wrong, in words that can be shown.
struct Oops: Error { let text: String; init(_ t: String) { text = t } }

func words(_ e: Error, _ other: String) -> String { (e as? Oops)?.text ?? other }

/// Words, numbers, lists and so on as JSON. Also takes a bare text or number.
func json(_ v: Any) -> String {
  guard let d = try? JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed, .withoutEscapingSlashes]) else { return "null" }
  // These two end a line in JavaScript, and this text is also run as a script.
  return String(decoding: d, as: UTF8.self).replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
}

enum Gz {
  /// Takes gzip and plain zlib. `most` stops a small file from unpacking into something that fills the memory.
  static func unzip(_ d: Data, most: Int = 1 << 30) throws -> Data {
    if d.isEmpty { return d }
    var s = z_stream(), out = Data(), box = [UInt8](repeating: 0, count: 65536)
    guard inflateInit2_(&s, 47, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size)) == Z_OK else { throw Oops("damaged") }
    defer { inflateEnd(&s) }
    try d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in
      s.next_in = UnsafeMutablePointer(mutating: p.bindMemory(to: UInt8.self).baseAddress!); s.avail_in = UInt32(d.count)
      var r = Z_OK
      while r != Z_STREAM_END {
        let n: Int = box.withUnsafeMutableBufferPointer { b in s.next_out = b.baseAddress; s.avail_out = 65536; r = inflate(&s, Z_NO_FLUSH); return 65536 - Int(s.avail_out) }
        if r != Z_OK && r != Z_STREAM_END || r == Z_OK && n == 0 && s.avail_in == 0 { throw Oops("damaged") }
        out.append(contentsOf: box[0..<n]); if out.count > most { throw Oops("damaged") }
      }
    }
    return out
  }
  static func zip(_ d: Data) -> Data { pack(d, 31, 6) }
  /// zlib's own format, which PNG files hold.
  static func deflated(_ d: Data) -> Data { pack(d, 15, 7) }
  private static func pack(_ d: Data, _ bits: Int32, _ level: Int32) -> Data {
    var s = z_stream(); deflateInit2_(&s, level, Z_DEFLATED, bits, 8, Z_DEFAULT_STRATEGY, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size)); defer { deflateEnd(&s) }
    var out = [UInt8](repeating: 0, count: Int(deflateBound(&s, UInt(d.count))) + 64), src = [UInt8](d); let room = UInt32(out.count)
    src.withUnsafeMutableBufferPointer { i in out.withUnsafeMutableBufferPointer { o in
      s.next_in = i.baseAddress; s.avail_in = UInt32(d.count); s.next_out = o.baseAddress; s.avail_out = room; _ = deflate(&s, Z_FINISH) } }
    return Data(out[0..<Int(s.total_out)])
  }
}

/// A file that stays open and is read in pieces, by several threads at once.
final class Chunk {
  private let fd: Int32; let size: Int64
  init(_ u: URL) throws { fd = open(u.path, O_RDONLY); if fd < 0 { throw Oops("no file") }; size = Int64(lseek(fd, 0, SEEK_END)) }
  deinit { close(fd) }
  func read(_ at: Int64, _ n: Int) throws -> Data {
    if at < 0 || n < 0 || at + Int64(n) > size { throw Oops("damaged") }
    if n == 0 { return Data() }
    var d = Data(count: n), got = 0
    try d.withUnsafeMutableBytes { p in while got < n { let k = pread(fd, p.baseAddress! + got, n - got, off_t(at) + off_t(got)); if k <= 0 { throw Oops("incomplete") }; got += k } }
    return d
  }
}

final class Lock { private let l = NSRecursiveLock(); func callAsFunction<T>(_ f: () throws -> T) rethrows -> T { l.lock(); defer { l.unlock() }; return try f() } }

/// Work for a few threads at a time, first come, first served.
func pool(_ n: Int, _ q: QualityOfService = .userInitiated) -> OperationQueue { let o = OperationQueue(); o.maxConcurrentOperationCount = n; o.qualityOfService = q; return o }

/// The name of a region, as part of a file name.
func plainName(_ s: String) -> Bool { s.range(of: "^[a-z0-9-]{1,40}$", options: .regularExpression) != nil }

enum Place {
  static var root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
  static var cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
  static func dir(_ n: String) -> URL { let u = root.appendingPathComponent(n, isDirectory: true); try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return u }
  static func list(_ u: URL) -> [URL] { ((try? FileManager.default.contentsOfDirectory(at: u, includingPropertiesForKeys: nil)) ?? []).sorted { $0.lastPathComponent < $1.lastPathComponent } }
  static func size(_ u: URL) -> Int64 { ((try? FileManager.default.attributesOfItem(atPath: u.path))?[.size] as? NSNumber)?.int64Value ?? 0 }
  static func drop(_ u: URL) { try? FileManager.default.removeItem(at: u) }
  /// Puts a finished file in the place of an old one in a single step.
  static func move(_ a: URL, _ b: URL) -> Bool { rename(a.path, b.path) == 0 }
  static func free() -> Int64 { ((try? FileManager.default.attributesOfFileSystem(forPath: root.path))?[.systemFreeSize] as? NSNumber)?.int64Value ?? 0 }
}
