import UIKit
import WebKit
import UniformTypeIdentifiers

@main final class App: UIResponder, UIApplicationDelegate {
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    /* What the person saved stays on the phone: iOS is told to leave this folder out of its iCloud and computer backups. Bushline's own backup is there for that. */
    try? FileManager.default.createDirectory(at: Place.root, withIntermediateDirectories: true); var v = URLResourceValues(); v.isExcludedFromBackup = true; try? Place.root.setResourceValues(v)
    Backup.phone = UIDevice.current.model; Phone.me.start(); DispatchQueue.global(qos: .utility).async { Store.me.trim(full: Place.free() < 2 << 30); Place.drop(Backup.copy) }; return true }
  func application(_ a: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration { let c = UISceneConfiguration(name: nil, sessionRole: s.role); c.delegateClass = Scene.self; return c }
}

final class Scene: UIResponder, UIWindowSceneDelegate { var window: UIWindow?
  func scene(_ s: UIScene, willConnectTo: UISceneSession, options o: UIScene.ConnectionOptions) { guard let s = s as? UIWindowScene else { return }; let w = UIWindow(windowScene: s); w.rootViewController = Screen(); w.makeKeyAndVisible(); window = w
    if let i = o.shortcutItem { Screen.give(i.type, "") }; open(o.urlContexts) }
  func sceneDidBecomeActive(_ s: UIScene) { Phone.me.front(); Screen.me?.resume() }
  func sceneDidEnterBackground(_ s: UIScene) { Phone.me.back() }
  func windowScene(_ s: UIWindowScene, performActionFor i: UIApplicationShortcutItem, completionHandler done: @escaping (Bool) -> Void) { Screen.give(i.type, ""); done(true) }
  func scene(_ s: UIScene, openURLContexts c: Set<UIOpenURLContext>) { open(c) }
  private func open(_ c: Set<UIOpenURLContext>) { if let u = c.first?.url { Scene.take(u) } }
  static func take(_ u: URL) { if !u.isFileURL { return Screen.give("LINK", String(u.absoluteString.prefix(20000))) }
    DispatchQueue.global().async { let ok = u.startAccessingSecurityScopedResource(); defer { if ok { u.stopAccessingSecurityScopedResource() } }
      if Place.size(u) > 30 << 20 { return Screen.give("BAD", "big") }; guard let d = try? Data(contentsOf: u) else { return Screen.give("BAD", "") }
      if u.path.contains("/Inbox/") { Place.drop(u) } // iOS made this copy for us
      Serve.results.put(-1, d); Screen.give("GPX", u.lastPathComponent) } }
}

/// The only screen: a web view that shows the same pages as the Android app.
final class Screen: UIViewController, WKNavigationDelegate, WKUIDelegate, UIScrollViewDelegate, UIDocumentPickerDelegate, UIGestureRecognizerDelegate {
  static weak var me: Screen?
  /// What another app, a shortcut or a notification asked for, until the page is ready to answer it.
  static var given = ""
  static func give(_ k: String, _ v: String) { DispatchQueue.main.async { given = json(["k": k, "v": v]); me?.js("window.nat&&nat.given&&nat.given()") } }
  private var web: WKWebView!, bridge: Bridge!, light = true

  override func loadView() { Screen.me = self; bridge = Bridge(self); let c = WKWebViewConfiguration(); c.setURLSchemeHandler(Serve(), forURLScheme: Serve.SCHEME); c.websiteDataStore = .nonPersistent(); c.dataDetectorTypes = []; c.suppressesIncrementalRendering = true
    web = WKWebView(frame: .zero, configuration: c); web.navigationDelegate = self; web.uiDelegate = self; web.isOpaque = false; web.backgroundColor = .clear; web.allowsLinkPreview = false; web.translatesAutoresizingMaskIntoConstraints = false
    #if TEST
    if #available(iOS 16.4, *) { web.isInspectable = true }
    #endif
    let s = web.scrollView; s.contentInsetAdjustmentBehavior = .never; s.bounces = false; s.isScrollEnabled = false; s.delegate = self
    view = UIView(); view.backgroundColor = UIColor(red: 0x16 / 255, green: 0x23 / 255, blue: 0x1C / 255, alpha: 1); view.addSubview(web)
    /* Inside the safe area, and above the keyboard: the page then has the room that an Android window has. */
    let g = view.safeAreaLayoutGuide; view.keyboardLayoutGuide.followsUndockedKeyboard = false
    NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: g.topAnchor), web.leadingAnchor.constraint(equalTo: g.leadingAnchor), web.trailingAnchor.constraint(equalTo: g.trailingAnchor), web.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)])
    /* The iPhone has no Back button. A swipe from the left edge does the same, as elsewhere on iOS. */
    let e = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edge)); e.edges = .left; e.delegate = self; view.addGestureRecognizer(e); web.load(URLRequest(url: Serve.HOME)) }
  @objc private func edge(_ e: UIScreenEdgePanGestureRecognizer) { if e.state == .ended && (e.translation(in: view).x > 50 || e.velocity(in: view).x > 400) { js("window.nat&&nat.back()") } }
  func gestureRecognizer(_ a: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith b: UIGestureRecognizer) -> Bool { true }
  override var preferredStatusBarStyle: UIStatusBarStyle { light ? .lightContent : .darkContent }
  override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); if let o = view.window?.windowScene?.interfaceOrientation { Phone.me.turned(o) } }
  /// WebKit likes to push the page up for a text box. There is no need, because the page itself has become shorter.
  func scrollViewDidScroll(_ s: UIScrollView) { if s.contentOffset != .zero { s.contentOffset = .zero } }
  func js(_ t: String) { DispatchQueue.main.async { self.web.evaluateJavaScript(t) } }
  func resume() { bridge.catchUp(); js("window.nat&&nat.resume()") }
  /// The strips beside the page, around the camera and the home line, take the colour of the page's own bars.
  func tint(_ t: String) { let n = t.components(separatedBy: CharacterSet(charactersIn: "0123456789.").inverted).compactMap(Double.init); if n.count < 3 { return }; view.backgroundColor = UIColor(red: n[0] / 255, green: n[1] / 255, blue: n[2] / 255, alpha: 1); light = n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11 < 140; overrideUserInterfaceStyle = light ? .dark : .light; setNeedsStatusBarAppearanceUpdate() }

  // ---- the page ----
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler go: @escaping (WKNavigationActionPolicy) -> Void) { let u = a.request.url; if u?.scheme == Serve.SCHEME { return go(.allow) }; go(.cancel); if let u = u, u.scheme == "https" { UIApplication.shared.open(u) } }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { if let u = a.request.url, u.scheme == "https" { UIApplication.shared.open(u) }; return nil }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.load(URLRequest(url: Serve.HOME)) }
  /// How the page calls the phone and waits for the answer (native.js): of all that a page can do, only this stops it until the app has spoken.
  func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt name: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (String?) -> Void) {
    guard f.isMainFrame, f.request.url?.scheme == Serve.SCHEME, let a = (try? JSONSerialization.jsonObject(with: Data((defaultText ?? "").utf8))) as? [Any] else { return done(nil) }; done(bridge.call(name, a).map(json)) }

  // ---- files and sharing ----
  enum Kind { case regions, folder, backup, export }; private var kind = Kind.export
  func pick(_ k: Kind) { kind = k; let p = UIDocumentPickerViewController(forOpeningContentTypes: k == .folder ? [.folder] : [.item], asCopy: false); p.allowsMultipleSelection = k == .regions; p.delegate = self; top.present(p, animated: true) }
  func export(_ name: String, _ text: String) { let u = Place.cache.appendingPathComponent(name.replacingOccurrences(of: "/", with: "-")); Place.drop(u); do { try Data(text.utf8).write(to: u) } catch { return js("toast('Could not save the file')") }; kind = .export; let p = UIDocumentPickerViewController(forExporting: [u], asCopy: true); p.delegate = self; top.present(p, animated: true) }
  func share(_ l: [Any]) { let c = UIActivityViewController(activityItems: l, applicationActivities: nil); c.popoverPresentationController?.sourceView = view; c.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1); top.present(c, animated: true) }
  private var top: UIViewController { var v: UIViewController = self; while let n = v.presentedViewController { v = n }; return v }
  func documentPicker(_ p: UIDocumentPickerViewController, didPickDocumentsAt l: [URL]) { guard let u = l.first else { return }; switch kind { case .export: js("toast('Saved')"); case .folder: bridge.folder(u); case .backup: bridge.backup(u); case .regions: bridge.regions(l) } }

  #if TEST
  // ---- for ios/test.py: runs a script in the page, and lets it ask for pictures of the screen ----
  private let env = ProcessInfo.processInfo.environment
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { guard let f = env["BL_TEST"], let t = try? String(contentsOfFile: f, encoding: .utf8) else { return }
    Task { @MainActor in var o: String; do { o = json(try await w.callAsyncJavaScript(t, contentWorld: .page) ?? "nothing") } catch { o = json(["crash": "\((error as NSError).userInfo)"]) }; try? o.write(toFile: f + ".out", atomically: true, encoding: .utf8) } }
  func test(_ k: String, _ v: String) -> Any? { guard let f = env["BL_TEST"] else { return nil }; if k == "ask" { try? "".write(toFile: f + "." + v + ".ask", atomically: true, encoding: .utf8); return nil }; if k == "net" { Phone.me.cut = v == "off"; return nil }
    if k == "keyboard" { if v == "on" { let f = UITextField(frame: CGRect(x: 0, y: -50, width: 9, height: 9)); f.tag = 77; view.addSubview(f); f.becomeFirstResponder() } else { view.viewWithTag(77)?.resignFirstResponder(); view.viewWithTag(77)?.removeFromSuperview() }; return nil }
    if k == "link" { UIApplication.shared.open(URL(string: v)!); return nil }; if k == "file" { let u = Place.cache.appendingPathComponent("From mail.gpx"); try? Data(v.utf8).write(to: u); Scene.take(u); return nil }
    if k == "log" { print("LOG " + v); return nil }; return FileManager.default.fileExists(atPath: f + "." + v + ".done") }
  #endif
}
