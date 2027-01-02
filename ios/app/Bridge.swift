import UIKit

/// What the page can ask of the phone: the iPhone's answer to the Bridge in MainActivity.java. Called on the main thread, while the page waits for the answer.
final class Bridge {
  private unowned let s: Screen; init(_ s: Screen) { self.s = s }
  private let net = pool(6), save = pool(4, .utility), find = pool(2), pk = pool(1, .utility), mk = pool(1, .utility), bk = pool(1, .utility), lock = Lock(); private var stopped: Set<Int> = []
  private func off(_ j: Int) -> Bool { lock { stopped.contains(j) } }
  private func js(_ t: String) { s.js(t) }
  private static let hex = try! NSRegularExpression(pattern: "^[0-9a-f]{64}$")
  private static func sound(_ sha: String) -> Bool { hex.firstMatch(in: sha, range: NSRange(sha.startIndex..., in: sha)) != nil }

  func call(_ name: String, _ a: [Any]) -> Any? {
    func t(_ i: Int) -> String { i < a.count ? a[i] as? String ?? (a[i] as? NSNumber)?.stringValue ?? "" : "" }; func n(_ i: Int) -> Int { i < a.count ? (a[i] as? NSNumber)?.intValue ?? Int(a[i] as? String ?? "") ?? 0 : 0 }
    func d(_ i: Int) -> Double { i < a.count ? (a[i] as? NSNumber)?.doubleValue ?? 0 : 0 }; func b(_ i: Int) -> Bool { i < a.count && (a[i] as? NSNumber)?.boolValue ?? false }; let phone = Phone.me, store = Store.me
    switch name {
    // ---- storage ----
    case "put": do { try store.put(t(0), t(1)) } catch { js("toast(\(json("Could not save: " + words(error, "the phone is out of space"))))") }
    case "del": store.del(t(0))
    case "keys": return json(store.keys(t(0)))
    case "space": return "\(store.map.bytes),\(Place.free())"
    case "held": return store.held(t(0), n(1), n(2), n(3), n(4), n(5))
    case "free": let q = t(0), l = Bridge.list(t(1)); net.addOperation { store.delTiles(q, l) }
    // ---- the connection and downloads ----
    case "online": return phone.online
    case "metered": return phone.metered
    case "net": return json(["kbps": 0, "metered": phone.metered, "saver": phone.saver])
    case "fetch": let i = n(0), u = t(1); net.addOperation { var c = 200; do { Serve.results.put(i, try Net.get(u, 120, 90 << 20)) } catch { c = (error as? Net.Http)?.code ?? 0 }; self.js("nat.got(\(i),\(c))") }
    case "seek": let i = n(0), q = t(1), x = d(2), y = d(3), k = t(4), h = t(5), r = t(6), m = min(500, n(7)); find.addOperation { Serve.results.put(i, Data(Pack.me.find(q, x, y, k, h, r, m).utf8)); self.js("nat.got(\(i),200)") }
    case "dl": dl(n(0), t(1), Bridge.list(t(2)), d(3), b(4))
    case "cancel": _ = lock { stopped.insert(n(0)) }
    case "busy": phone.downloading(!t(0).isEmpty)
    case "done": if !phone.seen { phone.notify(t(0), t(1), "DOWNLOADS") }
    case "packGet": let j = n(0), u = t(1), size = Int64(d(2)), sha = t(3); pk.addOperation { self.get(j, "pk", u, size, sha, 50_000_000, { Pack.me.dir.appendingPathComponent(sha.prefix(16) + ".part") }, { try Pack.me.install($0) }) }
    case "packDel": Pack.me.remove(t(0))
    case "packOpen": s.pick(.regions)
    case "mapGet": let j = n(0), i = t(1), u = t(2), size = Int64(d(3)), sha = t(4); mk.addOperation { self.get(j, "mp", u, size, plainName(i) ? sha : "", 100_000_000, { Maps.me.part(i, sha) }, { try Maps.me.install($0, i) }) }
    case "mapDel": Maps.me.remove(t(0))
    // ---- the phone ----
    case "version": return Net.version
    case "given": defer { Screen.given = "" }; return Screen.given
    case "keepOn": phone.awake = b(0)
    case "gps": return phone.state
    case "askLoc": phone.ask()
    case "rec": return "\(phone.rec)"
    case "recStart": phone.record()
    case "recStop": phone.stop()
    case "recPause": phone.pause(b(0))
    case "recDrop": if let r = Int64(t(0)) { store.dropPts(r) }
    case "say": phone.say(t(0))
    case "buzz": phone.buzz()
    case "dial": out("tel:" + t(0).filter { "+0123456789".contains($0) })
    case "sms": out("sms:&body=" + (t(0).addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""))
    case "share": s.share([t(0)])
    case "save": s.export(t(0), t(1))
    case "tint": s.tint(t(0))
    // ---- backup ----
    case "bkState": return Backup.state()
    case "bkTake": return Backup.take()
    case "bkFolder": s.pick(.folder)
    case "bkOpen": s.pick(.backup)
    case "bkOn": let p = t(0), e = n(1); bk.addOperation { do { try Backup.on(p, e) } catch { return self.js("nat.bk('state')") }; self.backUpNow() }
    case "bkEvery": Backup.conf.every = n(0)
    case "bkNow": backUp()
    case "bkOff": bk.addOperation { Backup.off(); self.js("nat.bk('state')") }
    case "bkShare": bk.addOperation { if let u = Backup.last() { DispatchQueue.main.async { self.s.share([u]) } } else { self.js("toast('That file is gone. Tap Back up now first.')") } }
    case "bkRead": let p = t(0); bk.addOperation { do { let k = try Backup.key(p), o = try Backup.look(k); self.key = k; self.js("nat.bk('read',\(json(o)))") } catch { self.bad(error) } }
    case "bkLoad": bk.addOperation { guard let k = self.key else { return }; do { let o = try Backup.load(k); self.key = nil; self.js("nat.bk('done',\(json(o)))") } catch { self.bad(error) } }
    #if TEST
    case "test": return s.test(t(0), t(1))
    #endif
    default: break }
    return nil }
  private static func list(_ csv: String) -> [[Int]] { csv.split(separator: ",").map { $0.split(separator: "/").compactMap { Int($0) } }.filter { $0.count == 3 } }
  private func out(_ u: String) { guard let u = URL(string: u) else { return }; UIApplication.shared.open(u) { if !$0 { self.js("toast('No app on this phone can do that')") } } }

  /// Four at a time: the limit OpenFreeMap sets for offline downloads.
  private func dl(_ job: Int, _ src: String, _ l: [[Int]], _ most: Double, _ fresh: Bool) { let g = Lock(); var done = 0, fail = 0, bytes = 0.0, told = Date.distantPast
    for q in l { save.addOperation { var ok = false
      if !self.off(job) && g({ bytes < most }) { do { if fresh || !Store.me.pinIfHave(src, q[0], q[1], q[2]) { var b: Data?, k = 0
          while b == nil { do { b = try Net.tile(src, q[0], q[1], q[2]) } catch { if self.off(job) { throw error }; if !(error is Net.Http) && Net.nap() { continue }; if k == 2 { throw error }; Thread.sleep(forTimeInterval: 1.5 * Double(1 << k)); k += 1 } }
          if !Net.blank(src, b!) { try Store.me.putTile(src, q[0], q[1], q[2], b!, pin: true) }; g { bytes += Double(b!.count) } }; ok = true } catch {} }
      let say: String? = g { done += 1; if !ok { fail += 1 }; if done < l.count && Date().timeIntervalSince(told) < 0.3 { return nil }; told = Date(); return "nat.prog(\(job),\(done),\(l.count),\(Int(bytes)),\(fail))" }; if let t = say { self.js(t) } } } }
  /// A trail region or a map picture. what: the page's name for its progress.
  private func get(_ job: Int, _ what: String, _ u: String, _ size: Int64, _ sha: String, _ spare: Int64, _ part: () -> URL, _ install: (URL) throws -> Void) { var told = Date.distantPast
    do { if off(job) { throw Oops("Stopped") }; if !Bridge.sound(sha) { throw Oops("Bad catalogue") }; let p = part(); if Place.free() < size - Place.size(p) + spare { throw Oops("Not enough free space on this phone") }
      try Net.file(u, p, size, sha) { at in if Date().timeIntervalSince(told) > 0.25 { told = Date(); self.js("nat.\(what)(\(job),'p',\(at))") }; return !self.off(job) }
      try install(p); js("nat.\(what)(\(job),'ok')") } catch { js("nat.\(what)(\(job),'err',\(json(words(error, "Download failed"))))") } }

  // ---- backup ----
  private var key: Data?, tried = Date.distantPast
  private func bad(_ e: Error) { js("nat.bk('err',\(json(words(e, "That file couldn't be opened"))))") }
  private func backUpNow() { Backup.run(); js("nat.bk('state')") }
  private func backUp() { bk.addOperation { self.backUpNow() } }
  /// Looked at each time the app comes back, at most once an hour.
  func catchUp() { if Date().timeIntervalSince(tried) < 3600 || !Backup.due() { return }; tried = Date(); DispatchQueue.main.asyncAfter(deadline: .now() + 4) { self.backUp() } }
  func folder(_ u: URL) { bk.addOperation { do { try Backup.folder(u) } catch { return self.js("toast(\(json(words(error, "That folder can't be used"))))") }; self.js("nat.bk('folder')"); if Backup.conf.on { self.backUpNow() } } }
  func backup(_ u: URL) { js("nat.bk('open')"); bk.addOperation { do { try Backup.fetch(u); self.js("window.nat&&nat.bk('file')") } catch { self.bad(error) } } }
  func regions(_ l: [URL]) { js("toast('Loading')"); pk.addOperation { var ok = 0; for u in l { let o = u.startAccessingSecurityScopedResource(); defer { if o { u.stopAccessingSecurityScopedResource() } }; let p = Pack.me.dir.appendingPathComponent("load.part"); Place.drop(p); do { try FileManager.default.copyItem(at: u, to: p); try Pack.me.install(p); ok += 1 } catch { Place.drop(p) } }; self.js("nat.pkLoaded(\(ok),\(l.count))") } }
}
