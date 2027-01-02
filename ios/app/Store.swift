import Foundation

/// One SQLite file with one connection to write and one to read, so that a long clean-up never holds up the map.
final class Db {
  private final class Line { let lock = Lock(); var h: OpaquePointer?; var kept: [String: OpaquePointer] = [:] }
  private let w = Line(), r = Line()
  let url: URL
  init(_ u: URL, _ make: [String]) {
    url = u
    for l in [w, r] { sqlite3_open_v2(u.path, &l.h, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_FULLMUTEX, nil); sqlite3_busy_timeout(l.h, 15000); sqlite3_exec(l.h, "pragma journal_mode=wal", nil, nil, nil); sqlite3_exec(l.h, "pragma synchronous=normal", nil, nil, nil)
      if l === w { for s in make { sqlite3_exec(l.h, s, nil, nil, nil) } } }
  }
  /// The rows of an answer. Columns are read from it while it is the current one.
  struct Row { fileprivate let s: OpaquePointer
    func int(_ i: Int32) -> Int64 { sqlite3_column_int64(s, i) }
    func real(_ i: Int32) -> Double { sqlite3_column_double(s, i) }
    func text(_ i: Int32) -> String { sqlite3_column_text(s, i).map { String(cString: $0) } ?? "" }
    func blob(_ i: Int32) -> Data { let n = Int(sqlite3_column_bytes(s, i)); guard n > 0, let p = sqlite3_column_blob(s, i) else { return Data() }; return Data(bytes: p, count: n) }
  }
  private func go(_ l: Line, _ q: String, _ a: [Any], _ f: ((Row) -> Void)?) throws { try l.lock {
    var s = l.kept[q]
    if s == nil { guard sqlite3_prepare_v2(l.h, q, -1, &s, nil) == SQLITE_OK, let t = s else { throw Oops(String(cString: sqlite3_errmsg(l.h))) }; l.kept[q] = t }
    let t = s!; defer { sqlite3_reset(t); sqlite3_clear_bindings(t) }
    let copy = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
    for (i, v) in a.enumerated() { let n = Int32(i + 1)
      switch v {
      case let v as String: sqlite3_bind_text(t, n, v, -1, copy)
      case let v as Data: if v.isEmpty { sqlite3_bind_zeroblob(t, n, 0) } else { _ = v.withUnsafeBytes { sqlite3_bind_blob(t, n, $0.baseAddress, Int32(v.count), copy) } }
      case let v as Int: sqlite3_bind_int64(t, n, Int64(v))
      case let v as Int64: sqlite3_bind_int64(t, n, v)
      case let v as Double: sqlite3_bind_double(t, n, v)
      default: sqlite3_bind_null(t, n) } }
    while true { let c = sqlite3_step(t); if c == SQLITE_ROW { f?(Row(s: t)) } else if c == SQLITE_DONE { return } else if c == SQLITE_FULL { throw Oops("Not enough free space on this phone") } else { throw Oops(String(cString: sqlite3_errmsg(l.h))) } }
  } }
  func read(_ q: String, _ a: [Any] = [], _ f: (Row) -> Void) throws { try withoutActuallyEscaping(f) { try go(r, q, a, $0) } }
  func run(_ q: String, _ a: [Any] = []) throws { try go(w, q, a, nil) }
  @discardableResult func change(_ q: String, _ a: [Any] = []) -> Int { w.lock { (try? go(w, q, a, nil)) == nil ? 0 : Int(sqlite3_changes(w.h)) } }
  /// All of it or nothing.
  func together(_ f: () throws -> Void) throws { try w.lock { try run("begin immediate"); do { try f(); try run("commit") } catch { try? run("rollback"); throw error } } }
  var bytes: Int64 { Place.size(url) + Place.size(URL(fileURLWithPath: url.path + "-wal")) }
}

/// Two databases, laid out as on Android (Store.java): map.db holds what can be downloaded again, user.db what the person made.
final class Store {
  static let me = Store()
  let map, user: Db
  private init() {
    try? FileManager.default.createDirectory(at: Place.root, withIntermediateDirectories: true)
    map = Db(Place.root.appendingPathComponent("map.db"), ["create table if not exists t(s text,z int,x int,y int,pin int,ts int,d blob,primary key(s,z,x,y)) without rowid", "create index if not exists tp on t(pin,ts)", "create table if not exists kv(k text primary key,v blob)"])
    user = Db(Place.root.appendingPathComponent("user.db"), ["create table if not exists kv(k text primary key,v blob)", "create table if not exists pts(id integer primary key,rec int,t int,lon real,lat real,ele real,spd real,acc real)"])
  }
  private static let big = ["cell/", "idx/", "sys/", "wx/", "ph/"]
  private func db(_ k: String) -> Db { Store.big.contains { k.hasPrefix($0) } ? map : user }
  private var now: Int { Int(Date().timeIntervalSince1970) }

  // ---- pieces of the map ----
  func tile(_ s: String, _ z: Int, _ x: Int, _ y: Int) -> Data? { var o: Data?; try? map.read("select d from t where s=? and z=? and x=? and y=?", [s, z, x, y]) { o = $0.blob(0) }; return o }
  /// Which pieces of one zoom are saved for good in this range, as x/y,x/y.
  func held(_ s: String, _ z: Int, _ x0: Int, _ x1: Int, _ y0: Int, _ y1: Int) -> String { var o: [String] = []
    try? map.read("select x,y from t where s=? and z=? and x between ? and ? and y between ? and ? and pin=1", [s, z, x0, x1, y0, y1]) { o.append("\($0.int(0))/\($0.int(1))") }; return o.joined(separator: ",") }
  func pinIfHave(_ s: String, _ z: Int, _ x: Int, _ y: Int) -> Bool { map.change("update t set pin=1 where s=? and z=? and x=? and y=?", [s, z, x, y]) > 0 }
  func putTile(_ s: String, _ z: Int, _ x: Int, _ y: Int, _ d: Data, pin: Bool) throws { try map.run("insert or \(pin ? "replace" : "ignore") into t(s,z,x,y,pin,ts,d) values(?,?,?,?,?,?,?)", [s, z, x, y, pin ? 1 : 0, now, d]) }
  func delTiles(_ s: String, _ l: [[Int]]) { try? map.together { for a in l { try map.run("delete from t where s=? and z=? and x=? and y=?", [s, a[0], a[1], a[2]]) } } }
  /// Looking at a kept photo again makes it newer, once a day at most. Not what changes at its source: that has to age.
  func touch(_ s: String, _ z: Int, _ x: Int, _ y: Int) { if s == "ch" || s == "base" || s.hasPrefix("nasa-") { return }; let n = now; map.change("update t set ts=? where s=? and z=? and x=? and y=? and pin=0 and ts<?", [n, s, z, x, y, n - 86400]) }
  /// What was only looked at is kept up to about 400 MB, or 150 MB on a phone that is nearly full. Saved areas are never touched. Swiss photos go after a day.
  func trim(full: Bool) { var n = full ? 8000 : 20000; try? map.read("select avg(length(d)) from (select d from t where pin=0 order by ts desc limit 500)") { n = min(n, Int((full ? 1.5e8 : 4e8) / max(1, $0.real(0)))) }
    map.change("delete from t where pin=0 and s='base' and ts<(select ts from t where pin=0 and s='base' order by ts desc limit 1 offset 8000)")
    map.change("delete from t where pin=0 and s='ch' and ts<?", [now - 86400])
    map.change("delete from t where pin=0 and ts<(select ts from t where pin=0 order by ts desc limit 1 offset ?)", [n]) }

  // ---- values by name, kept gzipped ----
  func put(_ k: String, _ v: String) throws { try db(k).run("insert or replace into kv(k,v) values(?,?)", [k, Gz.zip(Data(v.utf8))]) }
  func raw(_ k: String) -> Data? { var o: Data?; try? db(k).read("select v from kv where k=?", [k]) { o = $0.blob(0) }; return o }
  func kv(_ k: String) -> Data? { raw(k).flatMap { try? Gz.unzip($0) } }
  func del(_ k: String) { db(k).change("delete from kv where k=?", [k]) }
  func keys(_ p: String) -> [String] { var o: [String] = []; try? db(p).read("select k from kv where substr(k,1,?)=? order by k", [p.unicodeScalars.count, p]) { o.append($0.text(0)) }; return o }
  /// Nothing else is ever loaded from a file: a setting such as where updates come from must not be changeable this way.
  static func ours(_ k: String) -> Bool { k.range(of: "^(wp|rte|trk|trkd|ph|rep)/[A-Za-z0-9_.-]{1,64}$", options: .regularExpression) != nil }
  /// Everything the person made, for a backup. A track's points come before the track, so a track is never listed without them.
  func mine() -> [String] { ["wp/", "ph/", "rte/", "trkd/", "trk/", "rep/"].flatMap(keys).filter(Store.ours) }
  /// Adds values that aren't there yet.
  func addNew(_ l: [(String, Data)]) throws { for d in [user, map] { let q = l.filter { db($0.0) === d }; if !q.isEmpty { try d.together { for (k, v) in q { try d.run("insert or ignore into kv(k,v) values(?,?)", [k, v]) } } } } }

  // ---- recordings: one row for each position. Accuracy -1 is the start of a pause and -2 its end, as on Android. ----
  func pt(_ rec: Int64, _ t: Int64, _ lon: Double, _ lat: Double, _ ele: Double, _ spd: Double, _ acc: Double) { user.change("insert into pts(rec,t,lon,lat,ele,spd,acc) values(?,?,?,?,?,?,?)", [rec, t, lon, lat, ele, spd, acc]) }
  func pts(_ rec: Int64, _ after: Int64) -> String { var o: [String] = []; try? user.read("select id,t,lon,lat,ele,spd,acc from pts where rec=? and id>? order by id", [rec, after]) { r in o.append("[\(r.int(0)),\(r.int(1)),\(r.real(2)),\(r.real(3)),\(r.real(4)),\(r.real(5)),\(r.real(6))]") }; return "[" + o.joined(separator: ",") + "]" }
  func dropPts(_ rec: Int64) { user.change("delete from pts where rec=?", [rec]) }
}
