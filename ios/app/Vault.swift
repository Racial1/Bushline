import Foundation
import CryptoKit

/// The backup file, in the format of Vault.java, so that a backup made on Android loads on an iPhone and the other way round.
/// Head: "BLBK", version 1, the PBKDF2 rounds (4 bytes), the password's salt (16), this file's salt (16). Then pieces of up to 256 KB, each sealed with AES-256-GCM.
enum Vault {
  static let ROUNDS = 600000, PIECE = 1 << 18, HEAD = 41, TAG = 16, MOST = 64 << 20
  static func salt() -> Data { Data((0..<16).map { _ in UInt8.random(in: 0...255) }) } // Swift's random numbers are the system's secure ones
  /// Slow on purpose, so passwords are hard to guess. The phone keeps the result, not the password.
  static func key(_ pass: String, _ salt: Data, _ rounds: Int) throws -> Data { let p = Array(pass.precomposedStringWithCanonicalMapping.utf8).map { Int8(bitPattern: $0) }; var o = [UInt8](repeating: 0, count: 32)
    guard CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), p, p.count, [UInt8](salt), salt.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), UInt32(rounds), &o, 32) == 0 else { throw Oops("The password could not be used") }; return Data(o) }
  /// Every file gets its own key, so numbering the pieces from 0 each time never repeats a nonce.
  private static func fileKey(_ key: Data, _ salt: Data) -> SymmetricKey { var m = HMAC<SHA256>(key: SymmetricKey(data: key)); m.update(data: Data("bushline backup 1".utf8)); m.update(data: salt); return SymmetricKey(data: Data(m.finalize())) }
  private static func be(_ v: Int, _ n: Int) -> Data { Data((0..<n).reversed().map { UInt8(truncatingIfNeeded: v >> ($0 * 8)) }) }
  private static func num(_ d: Data) -> Int { d.reduce(0) { $0 << 8 | Int($1) } }
  private static func nonce(_ n: Int, _ last: Bool) throws -> AES.GCM.Nonce { try AES.GCM.Nonce(data: Data(count: 7) + be(n, 4) + Data([last ? 1 : 0])) }

  final class Writer { private let f: FileHandle, k: SymmetricKey, head: Data; private var buf = Data(), n = 0
    init(_ f: FileHandle, _ key: Data, _ salt: Data, _ rounds: Int) throws { let own = Vault.salt(); self.f = f; k = fileKey(key, own); head = Data("BLBK".utf8) + Data([1]) + be(rounds, 4) + salt + own; try f.write(contentsOf: head) }
    private func bytes(_ b: Data) throws { var at = b.startIndex; while at < b.endIndex { if buf.count == PIECE { try seal(false) }; let e = min(b.endIndex, at + PIECE - buf.count); buf.append(b[at..<e]); at = e } }
    private func seal(_ last: Bool) throws { let s = try AES.GCM.seal(buf, using: k, nonce: nonce(n, last), authenticating: head); n += 1; try f.write(contentsOf: s.ciphertext + s.tag); buf = Data() }
    func add(_ key: String, _ v: Data) throws { let q = Data(key.utf8); try bytes(be(q.count, 2)); try bytes(q); try bytes(be(v.count, 4)); try bytes(v) }
    /// Without this the file counts as cut short.
    func finish() throws { try seal(true) } }

  final class Reader { private let f: FileHandle, head: Data; private var k: SymmetricKey?, buf = Data(), n = 0, next = Data(), last = false; var value = Data()
    init(_ u: URL) throws { f = try FileHandle(forReadingFrom: u); head = try f.read(upToCount: HEAD) ?? Data(); if head.count < HEAD || head.prefix(4) != Data("BLBK".utf8) { throw Oops("That isn't a Bushline backup") }
      if head[4] != 1 { throw Oops("This backup was made by a newer Bushline. Update the app first.") }; if rounds < 100000 || rounds > 5000000 { throw Oops("This backup is damaged") } }
    deinit { try? f.close() }
    var rounds: Int { num(head[5..<9]) }; var salt: Data { Data(head[9..<25]) }
    func open(_ key: Data) throws { k = fileKey(key, Data(head[25..<HEAD])); next = try f.read(upToCount: 1) ?? Data(); try piece() }
    /// One byte is read ahead to know whether this is the last piece.
    private func piece() throws { if next.isEmpty { throw Oops("This backup is incomplete") }; var raw = next; raw.append(try f.read(upToCount: PIECE + TAG - 1) ?? Data()); next = raw.count < PIECE + TAG ? Data() : try f.read(upToCount: 1) ?? Data(); last = next.isEmpty
      do { if raw.count < TAG { throw Oops("") }; buf = try AES.GCM.open(AES.GCM.SealedBox(nonce: nonce(n, last), ciphertext: raw.prefix(raw.count - TAG), tag: raw.suffix(TAG)), using: k!, authenticating: head); n += 1 } catch { throw Oops(n == 0 ? "Wrong password, or the file is damaged" : "This backup is damaged or incomplete") } }
    private func bytes(_ l: Int) throws -> Data { var o = Data(); while o.count < l { if buf.isEmpty { if last { throw Oops("This backup is damaged") }; try piece(); continue }; let c = min(l - o.count, buf.count); o.append(buf.prefix(c)); buf = buf.dropFirst(c) }; return o }
    /// The next key, with its value in `value`, or nil at the end.
    func key() throws -> String? { while buf.isEmpty { if last { return nil }; try piece() }; let q = String(decoding: try bytes(num(try bytes(2))), as: UTF8.self), l = num(try bytes(4)); if l > MOST { throw Oops("This backup is damaged") }; value = try bytes(l); return q } }
}
