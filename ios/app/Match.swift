import Foundation

/// How well a name fits what was typed. The same rules as Match.java and match() in core.js: change all three together. ios/check compares them.
struct Match {
  typealias Word = [UInt16]
  private static let plainWords = Set("park parc national provincial regional state county conservation reserve preserve area lake lac river road trail forest place the of and de du la".split(separator: " ").map { Array($0.utf16) })
  let q: [Word], plain: [Bool], rare: Int
  private var m: [UInt32] = [], b: [UInt32] = [], k: [Int] = []
  init(_ s: String) { q = Match.words(s); plain = q.map { Match.plainWords.contains($0) }; rare = plain.filter { !$0 }.count
    for t in q { m.append(t.reduce(0) { $0 | Match.bit($1) }); b.append(Match.bit(t[0])); k.append(Match.slack(t)) } }
  @inline(__always) static func bit<T: BinaryInteger>(_ c: T) -> UInt32 { c > 96 && c < 123 ? 1 << UInt32(c - 97) : c > 47 && c < 58 ? 1 << (26 + UInt32(c) % 6) : 0 }
  /// How many slips a typed word may have.
  private static func slack(_ t: Word) -> Int { t.count < 4 || digit(t[0]) ? 0 : t.count < 6 ? 1 : 2 }
  private static func digit(_ c: UInt16) -> Bool { if c < 128 { return c > 47 && c < 58 }; return Unicode.Scalar(c)?.properties.generalCategory == .decimalNumber }
  /// A quick look at the letters a name has, and those its words start with, so that cost() only has to read the few names that could fit.
  func may(_ all: UInt32, _ first: UInt32) -> Bool { var miss = 0
    for i in q.indices { if rare > 0 && plain[i] { continue }; let n = m[i] & ~all; if n == 0 || k[i] > 0 && (b[i] == 0 || first & b[i] != 0) && n.nonzeroBitCount <= k[i] { continue }; if rare == 0 { return false }; miss += 1 }
    return !q.isEmpty && !(rare > 0 && (miss * 2 > rare || miss == rare)) }
  static func words(_ s: String) -> [Word] { var o: [Word] = [], b: Word = []
    for c in Array(s.utf16) + [32] { if letter(c) { b.append(c) } else if c != 39 && c != 0x2019 && c != 0x2bb && c != 0x2bc && c != 46 && !b.isEmpty { o.append(b); b = [] } }
    return o }
  private static func letter(_ c: UInt16) -> Bool { if c < 128 { return c > 96 && c < 123 || c > 64 && c < 91 || c > 47 && c < 58 }; if c == 0x2bb || c == 0x2bc { return false }; guard let u = Unicode.Scalar(c) else { return false }
    switch u.properties.generalCategory { case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter, .decimalNumber: return true; default: return false } }
  /// Single-letter slips between two words, counting a swapped pair as one. Anything over k comes back as k+1.
  static func slips(_ a: Word, _ b: Word, _ k: Int) -> Int { let n = a.count, m = b.count; if abs(n - m) > k { return k + 1 }; var p2 = [Int](repeating: 0, count: m + 1), p = Array(0...m), c = p2
    for i in stride(from: 1, through: n, by: 1) { c[0] = i; var lo = i
      for j in stride(from: 1, through: m, by: 1) { let d = a[i - 1] == b[j - 1] ? 0 : 1; c[j] = min(min(p[j], c[j - 1]) + 1, p[j - 1] + d); if i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1] { c[j] = min(c[j], p2[j - 2] + 1) }; lo = min(lo, c[j]) }
      if lo > k { return k + 1 }; let t = p2; p2 = p; p = c; c = t }
    return min(p[m], k + 1) }
  private static func holds(_ x: Word, _ t: Word) -> Bool { let n = t.count; if x.count < n { return false }; for i in 0...(x.count - n) where x[i] == t[0] && x[i..<(i + n)].elementsEqual(t) { return true }; return false }
  /// 0 is a perfect fit, bigger is worse, -1 is not a match.
  func cost(_ name: String) -> Int { if q.isEmpty { return -1 }; let w = Match.words(name); var sum = 0, miss = 0, used = [Bool](repeating: false, count: w.count)
    for i in q.indices { let t = q[i], n = t.count, s = k[i], last = i == q.count - 1; var best = 999, at = -1
      for j in w.indices { if best <= 0 { break }; let x = w[j]; var c = 999
        if x == t { c = 0 } else if x.starts(with: t) && (last || n > 2) { c = last ? 5 : 10 } else if n > 2 && Match.holds(x, t) { c = 30 }
        else if s > 0 && x[0] == t[0] { var d = Match.slips(t, x, s); if d <= s { c = 35 * d } else if last && n > 4 && x.count > n { d = Match.slips(t, Array(x[0..<n]), s); if d <= s { c = 35 * d + 10 } } }
        if c < best { best = c; at = j } }
      if at >= 0 { sum += best; used[at] = true } else if plain[i] { if rare == 0 { return -1 }; sum += 30 } else { miss += 1; sum += 100 } }
    if rare > 0 && (miss * 2 > rare || miss == rare) { return -1 }
    var more = 0; for j in used.indices where !used[j] { more += Match.plainWords.contains(w[j]) ? 3 : 15 }; return sum + min(45, more) }
  static func far(_ km: Double) -> Double { min(30, km / 50) }
}
