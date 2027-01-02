import UIKit
import CoreLocation
import Network
import AVFoundation
import AudioToolbox
import UserNotifications

/// GPS, compass, track recording, voice, vibration, notifications, and what happens while the app is out of sight. All of it runs on the main thread.
final class Phone: NSObject, CLLocationManagerDelegate, UNUserNotificationCenterDelegate, AVSpeechSynthesizerDelegate {
  static let me = Phone()
  private let gps = CLLocationManager(), voice = AVSpeechSynthesizer(), paths = NWPathMonitor(), box = UserDefaults.standard
  private(set) var seen = false; private var services = true, wantRec = false, lastHead = 0.0

  func start() { gps.delegate = self; gps.desiredAccuracy = kCLLocationAccuracyBest; gps.distanceFilter = kCLDistanceFilterNone; gps.pausesLocationUpdatesAutomatically = false; gps.activityType = .otherNavigation; gps.headingFilter = 1
    voice.delegate = self; UNUserNotificationCenter.current().delegate = self; Net.online = { [weak self] in self?.online ?? true }; Net.nap = nap
    paths.pathUpdateHandler = { [weak self] p in guard let s = self else { return }; s.pathLock { s.path = p } }; paths.start(queue: DispatchQueue(label: "net")); check()
    if gps.authorizationStatus == .notDetermined { gps.requestWhenInUseAuthorization() }; track() }

  // ---- the connection ----
  private let pathLock = Lock(); private var path: NWPath?
  private var now: NWPath { pathLock { path } ?? paths.currentPath }
  #if TEST
  var cut = false // ios/scenes: as if there were no signal
  #else
  let cut = false
  #endif
  var online: Bool { !cut && (now.status == .satisfied || pathLock { path } == nil) }
  /// Mobile data, a hotspot, or Low Data Mode.
  var metered: Bool { now.isExpensive || now.isConstrained }
  var saver: Bool { now.isConstrained }

  // ---- position ----
  private var allowed: Bool { [.authorizedWhenInUse, .authorizedAlways].contains(gps.authorizationStatus) && gps.accuracyAuthorization == .fullAccuracy }
  /// iOS answers this slowly, so it is asked ahead of time.
  private func check() { DispatchQueue.global().async { let v = CLLocationManager.locationServicesEnabled(); DispatchQueue.main.async { self.services = v } } }
  var state: String { !services ? "off" : allowed ? "ok" : "denied" }
  func ask() { switch gps.authorizationStatus { case .notDetermined: gps.requestWhenInUseAuthorization()
    case .authorizedWhenInUse, .authorizedAlways: if !allowed { gps.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "Precise") { _ in DispatchQueue.main.async { self.listen() } } }
    default: if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } } }
  func locationManagerDidChangeAuthorization(_ m: CLLocationManager) { check(); if m.authorizationStatus == .notDetermined { return }; listen()
    if wantRec { wantRec = false; if allowed { record() } else { Screen.me?.js("toast('Recording needs precise location')") } } }
  /// GPS runs while the app is on the screen, and goes on out of sight only for a recording.
  private func listen() { let rec = self.rec != 0 && !paused; gps.allowsBackgroundLocationUpdates = rec; gps.showsBackgroundLocationIndicator = rec
    if allowed && (seen || rec) { gps.startUpdatingLocation(); if seen { if CLLocationManager.headingAvailable() { gps.startUpdatingHeading() }; if let l = gps.location { tell(l, -l.timestamp.timeIntervalSinceNow > 10) } } else { gps.stopUpdatingHeading() } }
    else { gps.stopUpdatingLocation(); gps.stopUpdatingHeading() } }
  private func tell(_ l: CLLocation, _ old: Bool) { Screen.me?.js("window.nat&&nat.loc(\(l.coordinate.longitude),\(l.coordinate.latitude),\(l.verticalAccuracy > 0 ? "\(l.altitude)" : "null"),\(max(0, l.speed)),\(l.course >= 0 ? "\(l.course)" : "null"),\(l.horizontalAccuracy),\(Int64(l.timestamp.timeIntervalSince1970 * 1000)),\(old))") }
  func locationManager(_ m: CLLocationManager, didUpdateLocations l: [CLLocation]) { let good = l.filter { $0.horizontalAccuracy >= 0 }; good.forEach(keep); if seen, let z = good.last { tell(z, false) } }
  func locationManager(_ m: CLLocationManager, didFailWithError e: Error) {}
  func locationManager(_ m: CLLocationManager, didUpdateHeading h: CLHeading) { let t = CACurrentMediaTime(); if t - lastHead < 0.2 || h.headingAccuracy < 0 { return }; lastHead = t; Screen.me?.js("window.nat&&nat.head(\(Int((h.trueHeading >= 0 ? h.trueHeading : h.magneticHeading).rounded()) % 360))") }
  /// Which edge of the phone is up, so that the compass points the same way as the map.
  func turned(_ o: UIInterfaceOrientation) { gps.headingOrientation = o == .landscapeLeft ? .landscapeRight : o == .landscapeRight ? .landscapeLeft : o == .portraitUpsideDown ? .portraitUpsideDown : .portrait }

  // ---- recording. Each position goes straight to disk, so a crash or dead battery loses nothing already recorded, and the recording goes on when the app is opened again. ----
  private(set) var rec: Int64 { get { Int64(box.integer(forKey: "rec")) } set { box.set(Int(newValue), forKey: "rec") } }
  private var paused: Bool { get { box.bool(forKey: "paused") } set { box.set(newValue, forKey: "paused") } }
  private var last: CLLocation?; private var ms: Int64 { Int64(Date().timeIntervalSince1970 * 1000) }
  func record() { if !allowed { if gps.authorizationStatus == .notDetermined { wantRec = true; gps.requestWhenInUseAuthorization() } else if gps.accuracyAuthorization == .reducedAccuracy && gps.authorizationStatus != .denied { gps.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "Precise") { _ in DispatchQueue.main.async { if self.allowed { self.record() } else { Screen.me?.js("toast('Recording needs precise location')") } } } } else { Screen.me?.js("toast('Recording needs precise location')") }; return }
    if rec == 0 { paused = false; last = nil; rec = ms }; listen(); Screen.me?.js("nat.recOn()") }
  func stop() { rec = 0; paused = false; last = nil; listen() }
  func pause(_ on: Bool) { if rec == 0 || paused == on { return }; paused = on; last = nil; Store.me.pt(rec, ms, 0, 0, 0, 0, on ? -1 : -2); listen() }
  /// At most one position a second, and only after 4 metres, as on Android.
  private func keep(_ l: CLLocation) { if rec == 0 || paused || l.horizontalAccuracy > 35 || Int64(l.timestamp.timeIntervalSince1970 * 1000) < rec - 1000 { return }; if let z = last, l.timestamp.timeIntervalSince(z.timestamp) < 0.9 || l.distance(from: z) < 4 && l.timestamp.timeIntervalSince(z.timestamp) < 60 { return } // once a minute while standing still, so that the log tells a stop from lost GPS
    last = l; Store.me.pt(rec, Int64(l.timestamp.timeIntervalSince1970 * 1000), l.coordinate.longitude, l.coordinate.latitude, l.verticalAccuracy > 0 ? l.altitude : 0, max(0, l.speed), l.horizontalAccuracy) }

  // ---- coming and going ----
  private let sleep = NSCondition(); private var asleep = false, woke = Date.distantPast, task = UIBackgroundTaskIdentifier.invalid
  func front() { seen = true; sleep.lock(); if asleep { asleep = false; woke = Date() }; sleep.broadcast(); sleep.unlock(); rest(); check(); listen(); UNUserNotificationCenter.current().removeAllDeliveredNotifications() }
  func back() { seen = false; listen(); sleep.lock(); asleep = true; sleep.unlock()
    /* iOS gives a few more seconds. A download that isn't done by then stops, and carries on when the app is opened again. */
    if busy { task = UIApplication.shared.beginBackgroundTask { if self.busy { self.notify("Download paused", "Open Bushline to carry on.", "DOWNLOADS") }; self.rest() } } }
  private func rest() { if task != .invalid { UIApplication.shared.endBackgroundTask(task); task = .invalid } }
  /// Called where a download broke off. Waits while the app is out of sight, and says whether that explains it.
  private func nap() -> Bool { sleep.lock(); defer { sleep.unlock() }; if asleep { while asleep { sleep.wait() }; return true }; return Date().timeIntervalSince(woke) < 8 }

  // ---- the screen stays on for a route, for the setting, and for a download, which iOS would otherwise cut off ----
  var awake = false { didSet { lit() } }
  private(set) var busy = false { didSet { lit() } }
  private func lit() { UIApplication.shared.isIdleTimerDisabled = awake || busy }
  private var asked = false
  func downloading(_ on: Bool) { if busy != on { busy = on }; if !on { rest() } else if !asked && seen && ProcessInfo.processInfo.environment["BL_TEST"] == nil { asked = true; UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in } } }
  func notify(_ title: String, _ t: String, _ what: String) { let c = UNMutableNotificationContent(); c.title = title; c.body = t; c.userInfo = ["k": what]; UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: what, content: c, trigger: nil)) }
  func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) { if let k = r.notification.request.content.userInfo["k"] as? String, !k.isEmpty { Screen.give(k, "") }; done() }

  // ---- voice and vibration ----
  func say(_ t: String) { let s = AVAudioSession.sharedInstance(); try? s.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers]); try? s.setActive(true)
    let u = AVSpeechUtterance(string: t), l = Locale.preferredLanguages.first ?? ""; u.voice = AVSpeechSynthesisVoice(language: l.hasPrefix("en") ? l : "en-US"); voice.speak(u) }
  /// Music comes back to its own loudness once everything has been said.
  func speechSynthesizer(_ v: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { if !v.isSpeaking { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) } }
  func buzz() { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
  private func track() { NotificationCenter.default.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: nil) { _ in Pack.me.forget() } }
}
