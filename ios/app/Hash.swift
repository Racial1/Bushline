import Foundation
import CryptoKit
/// A fingerprint of everything a backup would hold, to see whether there is anything new.
struct Hash { private var h = SHA256(); mutating func add(_ k: String, _ v: Data) { h.update(data: Data("\(k)\n\(v.count)\n".utf8)); h.update(data: v) }; var text: String { Data(h.finalize()).base64EncodedString() } }
