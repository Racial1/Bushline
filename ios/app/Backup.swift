import Foundation

/// Saves everything the person made to a folder they picked, as a locked file (see Vault), and loads such a file again. The rules are those of Backup.java.
/// iOS has no daily job that an app can count on, so a backup that is due is made when Bushline is opened.
enum Backup {
  static let KEEP = 5, SPARE: Int64 = 100 << 20
  private static let lock = Lock(); static var busy = false, phone = "iPhone"

  /// The settings have a file of their own, which iOS leaves out of its own backups like the rest of the folder.
  struct Conf: Codable { var on = false, every = 1, mark: Data?, folder = "", key: Data?, salt: Data?, rounds = Vault.ROUNDS, sum = "", files: [String] = [], part: String?, ok = 0.0, saved = 0.0, size: Int64 = 0, err = "" }
  private static let at = Place.root.appendingPathComponent("backup.json"), confLock = Lock(); private static var mem: Conf?
  static var conf: Conf { get { confLock { if let c = mem { return c }; let c = (try? Data(contentsOf: at)).flatMap { try? JSONDecoder().decode(Conf.self, from: $0) } ?? Conf(); mem = c; return c } }
    set { confLock { mem = newValue; try? JSONEncoder().encode(newValue).write(to: at, options: .atomic) } } }
  private static var now: Double { (Date().timeIntervalSince1970 * 1000).rounded(.down) }
  static func state() -> String { let c = conf; return json(["on": c.on, "folder": c.mark == nil ? "" : c.folder, "every": c.every, "ok": c.ok, "saved": c.saved, "size": c.size, "err": c.err, "busy": busy, "copy": c.on && !c.files.isEmpty]) }
  static func due() -> Bool { let c = conf, n = now - c.ok; return c.on && (n < 0 || n > Double(c.every) * 86400000 || !c.err.isEmpty) }

  // ---- the folder. It can be on the phone, in iCloud Drive or in another app, and iOS only lets the app in between these two calls. ----
  static func folder(_ u: URL) throws { try lock { let ok = u.startAccessingSecurityScopedResource(); defer { if ok { u.stopAccessingSecurityScopedResource() } }
    guard let m = try? u.bookmarkData() else { throw Oops("Bushline may not write to that folder. Choose another one.") }
    var c = conf; c.mark = m; c.folder = FileManager.default.displayName(atPath: u.path); c.sum = ""; c.files = []; c.part = nil; c.saved = 0; c.size = 0; c.err = ""; conf = c } } // files in the old folder stay there
  private static func inside<T>(_ f: (URL) throws -> T) throws -> T { var old = false; guard let m = conf.mark, let u = try? URL(resolvingBookmarkData: m, bookmarkDataIsStale: &old) else { throw Oops("folder") }
    let ok = u.startAccessingSecurityScopedResource(); defer { if ok { u.stopAccessingSecurityScopedResource() } }
    if old, let n = try? u.bookmarkData() { conf.mark = n }; var d: ObjCBool = false; if !FileManager.default.fileExists(atPath: u.path, isDirectory: &d) || !d.boolValue { throw Oops("folder") }; return try f(u) }
  /// A copy of the newest file that other apps may read.
  static func last() -> URL? { guard let n = conf.files.last else { return nil }; return try? inside { d in let t = Place.cache.appendingPathComponent(n); Place.drop(t); try FileManager.default.copyItem(at: d.appendingPathComponent(n), to: t); return t } }

  // ---- saving ----
  static func on(_ pass: String, _ every: Int) throws { let s = Vault.salt(), k = try Vault.key(pass, s, Vault.ROUNDS); lock { var c = conf; c.on = true; c.every = every; c.key = k; c.salt = s; c.rounds = Vault.ROUNDS; c.sum = ""; c.err = ""; conf = c } }
  static func off() { lock { var c = conf; c.on = false; c.key = nil; c.salt = nil; c.sum = ""; c.err = ""; conf = c } }
  private static func count(_ k: [String]) -> [String: Any] { var o: [String: Any] = [:]; for t in ["wp", "rte", "trk", "ph", "rep"] { o[t] = k.filter { $0.hasPrefix(t + "/") }.count }; return o }
  /// Returns what went wrong, or nil.
  @discardableResult static func run() -> String? { lock { if !conf.on { return nil }; busy = true; defer { busy = false }
    do { try save(); var c = conf; c.ok = now; c.err = ""; conf = c; return nil } catch {
      _ = try? inside { d in if let p = conf.part { Place.drop(d.appendingPathComponent(p)) } }; let t = words(error, ""), m = t.hasPrefix("Not enough") || Place.free() < SPARE ? "Not enough free space for the backup" : t.hasPrefix("read") ? "The backup could not be read back from the folder. Choose another one." : "Bushline couldn't save to the backup folder. Choose it again."
      var c = conf; c.part = nil; c.err = m; conf = c; return m } } }
  /// A file only counts once it has been read back from the folder and opens.
  private static func save() throws { try inside { dir in let s = Store.me, keys = s.mine(); var c = conf; if let p = c.part { Place.drop(dir.appendingPathComponent(p)); c.part = nil; conf = c }; if keys.isEmpty { return }
    var h = Hash(), need: Int64 = 0; for k in keys { if let v = s.raw(k) { h.add(k, v); need += Int64(v.count) } }
    if h.text == c.sum, let l = c.files.last, FileManager.default.fileExists(atPath: dir.appendingPathComponent(l).path) { return }
    if Place.free() < need + SPARE { throw Oops("Not enough") }; guard let key = c.key, let salt = c.salt else { throw Oops("key") }
    /* The date comes first because file pickers cut long names short. */
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd HHmm"; let t = now, base = f.string(from: Date()) + " Bushline " + phone; var name = base + ".bushline", n = 2
    while FileManager.default.fileExists(atPath: dir.appendingPathComponent(name).path) { name = base + " \(n).bushline"; n += 1 }
    let part = dir.appendingPathComponent(name + ".part"); guard FileManager.default.createFile(atPath: part.path, contents: nil) else { throw Oops("folder") }; c.part = part.lastPathComponent; conf = c
    var took = Hash(), held: [String] = []; do { let o = try FileHandle(forWritingTo: part); defer { try? o.close() }; let w = try Vault.Writer(o, key, salt, c.rounds); var meta = count(keys); meta["t"] = t; meta["phone"] = phone; try w.add("meta", Data(json(meta).utf8))
      for k in keys { try autoreleasepool { if let v = s.raw(k) { took.add(k, v); try w.add(k, v); held.append(k) } } }; try w.finish(); try? o.synchronize() }
    do { let r = try Vault.Reader(part); try r.open(key); var m = 0; while try r.key() != nil { m += 1 }; if m != held.count + 1 { throw Oops("") } } catch { throw Oops("read") }
    let done = dir.appendingPathComponent(name); try FileManager.default.moveItem(at: part, to: done)
    c.part = nil; c.files.append(name); let old = c.files.dropLast(KEEP); c.files = Array(c.files.suffix(KEEP)); c.sum = took.text; c.saved = t; c.size = Place.size(done); conf = c
    for o in old { Place.drop(dir.appendingPathComponent(o)) } } } // only files this phone made are ever deleted

  // ---- loading. The file is copied first, checked from start to end, and only then added. ----
  static let copy = Place.cache.appendingPathComponent("load.bushline"); private static var file = ""
  /// The name of a file that is ready to open.
  static func take() -> String { confLock { let f = file; file = ""; return f } }
  static func fetch(_ u: URL) throws { let ok = u.startAccessingSecurityScopedResource(); defer { if ok { u.stopAccessingSecurityScopedResource() } }; _ = try Vault.Reader(u); if Place.free() < Place.size(u) + SPARE { throw Oops("Not enough free space on this phone") }
    Place.drop(copy); try FileManager.default.copyItem(at: u, to: copy); confLock { file = u.lastPathComponent } }
  static func key(_ pass: String) throws -> Data { let r = try Vault.Reader(copy); return try Vault.key(pass, r.salt, r.rounds) }
  /// What is in the file, once all of it has been checked.
  static func look(_ key: Data) throws -> [String: Any] { let r = try Vault.Reader(copy); try r.open(key); var meta: [String: Any] = [:], l: [String] = []
    while let k = try r.key() { autoreleasepool { if k == "meta" { meta = (try? JSONSerialization.jsonObject(with: r.value)) as? [String: Any] ?? [:] } else if Store.ours(k) && sound(k, r.value) { l.append(k) } } }
    var o = count(l); o["t"] = (meta["t"] as? NSNumber)?.doubleValue ?? 0; o["phone"] = meta["phone"] as? String ?? ""; return o }
  /// Adds what this phone doesn't have. Anything already on it stays as it is. In small steps, because a track being recorded has to wait for each one.
  static func load(_ key: Data) throws -> [String: Any] { let s = Store.me, had = Set(s.mine()), r = try Vault.Reader(copy); try r.open(key); var step: [(String, Data)] = [], size = 0, added: Set<String> = []
    func flush() throws { if Place.free() < SPARE { throw Oops("Not enough free space on this phone") }; try s.addNew(step); added.formUnion(step.map { $0.0 }); step = []; size = 0 }
    while let k = try r.key() { if !Store.ours(k) || had.contains(k) || !sound(k, r.value) || k.hasPrefix("ph/") && !wants(had, k) { continue }; step.append((k, r.value)); size += r.value.count; if step.count == 50 || size > 2 << 20 { try flush() } }
    try flush(); Place.drop(copy); return count(Array(added)) }
  /// Whether the app can use this value. One that isn't what its name says, from a file someone tampered with before locking it, could stop the app from starting.
  static func sound(_ k: String, _ gz: Data) -> Bool { guard let d = try? Gz.unzip(gz, most: Vault.MOST), let cut = k.firstIndex(of: "/") else { return false }; let t = k[..<cut], id = String(k[k.index(after: cut)...])
    if t == "ph" { let s = String(decoding: d, as: UTF8.self); return s.hasPrefix("\"data:image/") && s.count > 12 && s.hasSuffix("\"") && s.filter { $0 == "\"" }.count == 2 }
    guard let j = try? JSONSerialization.jsonObject(with: d) else { return false }
    func num(_ v: Any?) -> Double? { guard let n = v as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return nil }; return n.doubleValue }
    func place(_ v: Any) -> Bool { guard let a = v as? [Any], a.count > 1, num(a[0]) != nil, let y = num(a[1]) else { return false }; return abs(y) <= 90 }
    if t == "trkd" { guard let a = j as? [Any] else { return false }; return !a.isEmpty && a.allSatisfy(place) }
    guard let o = j as? [String: Any], o["id"] as? String == id, t == "rep" || o["name"] is String else { return false }
    if t == "wp" || t == "rep" { return place([o["x"] ?? "", o["y"] ?? ""]) }; if t == "trk" { return true }
    guard let c = o["c"] as? [Any] else { return false }; return c.count > 1 && c.allSatisfy(place) }
  /// A waypoint here that never had a photo doesn't get one.
  private static func wants(_ had: Set<String>, _ k: String) -> Bool { let w = "wp/" + k.dropFirst(3); if !had.contains(w) { return true }; guard let d = Store.me.kv(w), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return false }; return (o["ph"] as? NSNumber)?.boolValue ?? false }
}
