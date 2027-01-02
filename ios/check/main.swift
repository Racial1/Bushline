import Foundation

/* Runs the iPhone app's own readers on a computer and compares them with the Android ones. Used by check.sh. */
let a = Array(CommandLine.arguments.dropFirst())
func ok(_ n: String, _ v: Bool, _ x: String = "") { print((v ? "PASS " : "FAIL ") + n + (v ? "" : " " + x)) }
Place.root = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("bl-\(getpid())"); Place.cache = Place.root.appendingPathComponent("c"); try! FileManager.default.createDirectory(at: Place.cache, withIntermediateDirectories: true)
defer { Place.drop(Place.root) }
func file(_ p: String) -> Data { try! Data(contentsOf: URL(fileURLWithPath: p)) }

switch a[0] {
case "match": // the same answers as MatchCheck.java, for the same lines
  var out = "", last: String?, m = Match("")
  while let l = readLine() { let x = l.components(separatedBy: "\t"); if x[0] != last { last = x[0]; m = Match(x[0]) }; var all: UInt32 = 0, first: UInt32 = 0, gap = true; for c in x[1].utf8 { let v = Match.bit(c); if v != 0 { all |= v; if gap { first |= v } }; gap = v == 0 }; let c = m.cost(x[1]); out += "\(c)" + (m.may(all, first) ? "" : c < 0 ? " no" : " lost") + "\n" }
  print(out, terminator: "")
case "maps": // file, list of tiles, and a folder to put each tile's bytes in
  let p = try! Pm(URL(fileURLWithPath: a[1])), l = String(decoding: file(a[2]), as: UTF8.self).split(separator: "\n").map { $0.split(separator: " ").map(String.init) }; var got = 0
  for q in l { if let b = try? p.tile(Int(q[0])!, Int(q[1])!, Int(q[2])!) { got += 1; if a.count > 3 { try! b.write(to: URL(fileURLWithPath: "\(a[3])/\(q[0])-\(q[1])-\(q[2])")) } } }
  ok("every tile of a map picture is found", got == l.count && got > 1000, "\(got)")
  ok("tile numbers match the PMTiles spec", Pm.id(0, 0, 0) == 0 && Pm.id(1, 1, 0) == 4 && Pm.id(12, 3423, 1763) == 19078479)
  let f = Maps.me.dir.appendingPathComponent("x.part"); try! file(a[1]).write(to: f); let id = (try! JSONSerialization.jsonObject(with: p.meta) as! [String: Any])["bushline"] as! [String: Any]; try! Maps.me.install(f, id["id"] as! String)
  let edge = l.filter { $0[0] == "12" }.map { Maps.me.tile(12, Int($0[1])!, Int($0[2])!)! }; ok("inside and edge tiles are told apart", edge.filter { $0.whole }.count > 20 && edge.filter { !$0.whole }.count > 5); ok("nothing outside the region", Maps.me.tile(14, 0, 0) == nil && Maps.me.tile(15, 1, 1) == nil)
  let b = file(a[1]), bad = Place.root.appendingPathComponent("bad"); ok("cut-off and foreign files are refused", [b.dropLast(9), b.prefix(60), Data(count: 4000)].allSatisfy { try! Data($0).write(to: bad); return (try? Pm(bad)) == nil })
  ok("the list names it", Maps.me.list().contains("\"bytes\":\(b.count)")); Maps.me.remove(id["id"] as! String); ok("and forgets it", Maps.me.list() == "{\"maps\":[],\"parts\":{}}", Maps.me.list())
case "pack": // the folder with regions
  for i in ["testland", "vermont"] { let t = Pack.me.dir.appendingPathComponent("p"); try! file("\(a[1])/\(i).blp").write(to: t); try! Pack.me.install(t) }
  let h = try! JSONSerialization.jsonObject(with: Pack.me.headers()) as! [[String: Any]]; ok("regions are listed", h.map { $0["id"] as! String } == ["testland", "vermont"])
  let ids = (h[0]["cells"] as! [String: Any]).keys.sorted(); let c = try! JSONSerialization.jsonObject(with: try! Pack.me.cell(ids[0], Data("{\"own\":1}".utf8))!) as! [[String: Any]]; ok("a square holds the person's own copy and both regions", c.count == 3 && c[0]["id"] as! String == "" && c[1]["id"] as! String == "testland", "\(c.count)"); ok("no square, no answer", (try! Pack.me.cell("nope", nil)) == nil)
  let r = try! JSONSerialization.jsonObject(with: Data(Pack.me.find("rock ledge", -77.9, 45.05, "", "", "testland", 20).utf8)) as! [[Any]]; ok("search finds a trail", (r.first?[0] as? String) == "Rock Ledge Trail", "\(r)")
  func near(_ k: String) -> [[Any]] { try! JSONSerialization.jsonObject(with: Data(Pack.me.find("", -77.9, 45.05, k, "", "", 500).utf8)) as! [[Any]] }; let every = near(""), k = every.last![1] as! String, n = near(k); func far(_ r: [Any]) -> Double { hypot((Double(r[2] as! Int) / 1e5 + 77.9) * cos(45.05 * .pi / 180), Double(r[3] as! Int) / 1e5 - 45.05) }; ok("nearest first", zip(every, every.dropFirst()).allSatisfy { far($0) <= far($1) }); ok("only the kind asked for", n.count > 0 && n.count < every.count && n.allSatisfy { $0[1] as! String == k }, "\(k) \(n.count) of \(every.count)")
  Pack.me.remove("vermont"); ok("a region can be removed", Place.list(Pack.me.dir).count == 1)
case "store":
  let s = Store.me, big = String(repeating: "é\"\n", count: 900_000); try! s.put("wp/a", "{\"id\":\"a\"}"); try! s.put("wp/b", big); try! s.put("sys/x", "1"); ok("values come back", s.kv("wp/b") == Data(big.utf8) && s.kv("sys/x") == Data("1".utf8) && s.kv("no") == nil)
  ok("names are listed", s.keys("wp/") == ["wp/a", "wp/b"] && s.keys("sys/") == ["sys/x"]); s.del("wp/b"); ok("and deleted", s.keys("wp/") == ["wp/a"])
  try! s.putTile("base", 3, 1, 2, Data([1, 2]), pin: false); try! s.putTile("base", 3, 1, 2, Data([9]), pin: false); ok("a looked-at piece is not written twice", s.tile("base", 3, 1, 2) == Data([1, 2])); ok("pieces can be kept for good", s.pinIfHave("base", 3, 1, 2) && !s.pinIfHave("base", 3, 1, 3) && s.held("base", 3, 0, 5, 0, 5) == "1/2")
  for i in 0..<9000 { try! s.putTile("sat", 14, i, 1, Data([1]), pin: i < 10) }; s.map.change("update t set ts=ts-z*x where s='sat'"); s.trim(full: true); var left = 0; try! s.map.read("select count(*) from t where s='sat'") { left = Int($0.int(0)) }; ok("trimming keeps what was saved", left >= 8000 && left < 8020 && s.held("sat", 14, 0, 9, 1, 1).split(separator: ",").count == 10, "\(left)")
  s.pt(5, 100, -77.5, 45.25, 300, 1.5, 4); s.pt(5, 200, 0, 0, 0, 0, -1); ok("a recording reads back", s.pts(5, 0) == "[[1,100,-77.5,45.25,300.0,1.5,4.0],[2,200,0.0,0.0,0.0,0.0,-1.0]]" && s.pts(5, 2) == "[]", s.pts(5, 0)); s.dropPts(5); ok("and is dropped", s.pts(5, 0) == "[]")
case "dem":
  if a[1] == "self" { let p = Dem.lambert(-79.38, 43.65); print(String(format: "%.2f %.2f", p.0, p.1)); let h = Array(a[2].utf8), z = stride(from: 0, to: h.count, by: 2).map { UInt8(String(decoding: h[$0..<$0 + 2], as: UTF8.self), radix: 16)! }; print(try! Dem.lzw(z, Int(a[3])!).reduce(0) { ($0 * 31 + Int($1)) % 1000000007 }) }
  #if os(macOS)
  if a[1] == "tile" { let d = Dem { u, from, len in var q = URLRequest(url: URL(string: u)!); if len > 0 { q.setValue("bytes=\(from)-\(from + Int64(len) - 1)", forHTTPHeaderField: "Range") }; let g = DispatchSemaphore(value: 0); var o = Data(), c = 0; URLSession.shared.dataTask(with: q) { d, r, _ in o = d ?? Data(); c = (r as? HTTPURLResponse)?.statusCode ?? 0; g.signal() }.resume(); g.wait(); if c == 404 || c == 403 { throw Dem.Missing() }; if c != 200 && c != 206 { throw Oops("HTTP \(c)") }; return o }
    try! d.tile(a[2], Int(a[3])!, Int(a[4])!, Int(a[5])!).write(to: URL(fileURLWithPath: a[6])) }
  #endif
case "vault":
  #if os(macOS)
  let R = 100000, big = Data((0..<(3 * Vault.PIECE + 5)).map { UInt8(truncatingIfNeeded: ($0 &* 31) >> 3) }), u = URL(fileURLWithPath: a[1])
  if a[2] == "read" { let r = try! Vault.Reader(u); try! r.open(try! Vault.key("cafe\u{301} noir", r.salt, r.rounds)); var m: [String: Data] = [:]; while let k = try! r.key() { m[k] = r.value }; ok("opens a backup made on Android", m.count == 3 && m["wp/é"] == Data("x".utf8) && m["ph/none"] == Data() && m["ph/big"] == big)
    let w = try! Vault.Reader(u); ok("a wrong password is refused", (try? w.open(try! Vault.key("cafe", w.salt, w.rounds))) == nil)
    for n in [41, 60, 300_000, file(a[1]).count - 1] { let t = Place.root.appendingPathComponent("cut"); try! file(a[1]).prefix(n).write(to: t); ok("cut short at \(n) is refused", { do { let q = try Vault.Reader(t); try q.open(try Vault.key("café noir", q.salt, q.rounds)); while try q.key() != nil {}; return false } catch { return true } }()) } }
  else { FileManager.default.createFile(atPath: u.path, contents: nil); let s = Vault.salt(), w = try! Vault.Writer(FileHandle(forWritingTo: u), try! Vault.key("caf\u{e9} noir", s, R), s, R); try! w.add("wp/é", Data("x".utf8)); try! w.add("ph/none", Data()); try! w.add("ph/big", big); try! w.finish() }
  #endif
case "backup":
  #if os(macOS)
  let d = Place.root.appendingPathComponent("folder"), s = Store.me; try! FileManager.default.createDirectory(at: d, withIntermediateDirectories: true); try! s.put("wp/a", "{\"id\":\"a\",\"name\":\"Camp\",\"x\":-77.5,\"y\":45}"); try! s.put("ph/a", "\"data:image/jpeg;base64,AA==\""); try! s.put("set/ui", "{}"); try! s.put("trkd/t", "[[1,2],[1,3]]"); try! s.put("trk/t", "{\"id\":\"t\",\"name\":\"T\"}"); try! s.put("rte/bad", "{\"id\":\"other\",\"name\":\"T\",\"c\":[[1,2],[1,3]]}")
  try! Backup.folder(d); try! Backup.on("long password", 1); ok("a backup is made", Backup.run() == nil && Backup.conf.files.count == 1, Backup.state()); let f = d.appendingPathComponent(Backup.conf.files[0]); Backup.run(); ok("nothing new, no new file", Backup.conf.files.count == 1)
  for i in 0..<7 { try! s.put("wp/n\(i)", "{\"id\":\"n\(i)\",\"name\":\"N\",\"x\":1,\"y\":2}"); if i == 0 { try! FileManager.default.copyItem(at: f, to: Place.root.appendingPathComponent("first")) }; Backup.run() }; ok("the last five are kept", Place.list(d).count == 5 && Backup.conf.files.count == 5, "\(Place.list(d))")
  for k in s.mine() { s.del(k) }; try! s.put("wp/a", "{\"id\":\"a\",\"name\":\"Mine\",\"x\":1,\"y\":2,\"ph\":true}"); try! Backup.fetch(Place.root.appendingPathComponent("first")); ok("its name is handed over once", Backup.take() == "first" && Backup.take() == "")
  let k = try! Backup.key("long password"), l = try! Backup.look(k); ok("it says what is inside", l["wp"] as! Int == 1 && l["trk"] as! Int == 1 && l["rte"] as! Int == 0 && l["ph"] as! Int == 1, json(l)); let n = try! Backup.load(k); ok("only what is missing is added", n["wp"] as! Int == 0 && n["trk"] as! Int == 1 && n["ph"] as! Int == 1 && String(decoding: s.kv("wp/a")!, as: UTF8.self).contains("Mine"), json(n))
  Place.drop(d); ok("a folder that is gone is said", Backup.run() != nil && !Backup.conf.err.isEmpty); Backup.off(); ok("off forgets the key", Backup.conf.key == nil)
  #endif
default: break
}
