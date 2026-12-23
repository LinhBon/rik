//
//  ViewController.swift
//  Shared (App)
//
//

import WebKit
import Foundation

#if os(iOS)
import UIKit
typealias PlatformViewController = UIViewController
#elseif os(macOS)
import Cocoa
import SafariServices
typealias PlatformViewController = NSViewController
#endif

let extensionBundleIdentifier = "com.example.BlockAds.Extension"
private let appGroupID = "group.com.example.BlockAds"

final class AppSharedStore {
    static let shared = AppSharedStore()

    private let defaultSettings: [String: Any] = [
        "on": true,
        "auto": true,
        "pick": true,
        "deep": true,
        "links": true,
        "pop": true,
        "_t": 0
    ]

    private let defaultGlobal: [String: Any] = [
        "sel": [String](),
        "txt": [String](),
        "lnk": [String]()
    ]

    private var defaults: UserDefaults {
        return UserDefaults(suiteName: appGroupID) ?? UserDefaults.standard
    }

    private var sharedFileURL: URL? {
        return FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroupID)?
            .appendingPathComponent("blockads_shared_state.json")
    }

    func loadState() -> [String: Any] {
        var settings = defaultSettings
        var global = defaultGlobal
        var sites: [String: Any] = [:]
        var bestT: Int64 = 0

        let ud = defaults
        if let rawSet = ud.string(forKey: "settings"),
           let data = rawSet.data(using: .utf8),
           let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            settings.merge(dict) { _, new in new }
            bestT = Self.extractTimestamp(dict["_t"])
        } else if let dict = ud.dictionary(forKey: "settings_dict") {
            settings.merge(dict) { _, new in new }
            bestT = Self.extractTimestamp(dict["_t"])
        }

        if let rawGlb = ud.string(forKey: "global"),
           let data = rawGlb.data(using: .utf8),
           let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            global.merge(dict) { _, new in new }
        } else if let dict = ud.dictionary(forKey: "global_dict") {
            global.merge(dict) { _, new in new }
        }

        if let rawSites = ud.string(forKey: "sites"),
           let data = rawSites.data(using: .utf8),
           let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            sites = dict
        }

        var extActivated = ud.bool(forKey: "ext_activated")
        var lastExtPing = Int64(ud.double(forKey: "last_ext_ping"))

        if let url = sharedFileURL,
           let data = try? Data(contentsOf: url),
           let fileObj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
            if let fileAct = fileObj["ext_activated"] as? Bool, fileAct {
                extActivated = true
            }
            let filePing = Self.extractTimestamp(fileObj["last_ext_ping"])
            if filePing > lastExtPing {
                lastExtPing = filePing
            }
            let fileSet = fileObj["settings"] as? [String: Any]
            let fileT = Self.extractTimestamp(fileSet?["_t"])
            if fileT >= bestT {
                if let fs = fileSet {
                    settings.merge(fs) { _, new in new }
                    bestT = fileT
                }
                if let fg = fileObj["global"] as? [String: Any] {
                    global.merge(fg) { _, new in new }
                }
                if let fSites = fileObj["sites"] as? [String: Any] {
                    sites = fSites
                }
            }
        }

        if extActivated && !ud.bool(forKey: "ext_activated") {
            ud.set(true, forKey: "ext_activated")
            ud.synchronize()
        }

        settings["_t"] = bestT
        return [
            "settings": settings,
            "global": global,
            "sites": sites,
            "ext_activated": extActivated,
            "last_ext_ping": lastExtPing,
            "_t": bestT
        ]
    }

    @discardableResult
    func saveState(settings: [String: Any]?, global: [String: Any]?, sites: [String: Any]? = nil, extActivated: Bool? = nil) -> [String: Any] {
        var current = loadState()
        var curSet = (current["settings"] as? [String: Any]) ?? defaultSettings
        var curGlb = (current["global"] as? [String: Any]) ?? defaultGlobal
        var curSites = (current["sites"] as? [String: Any]) ?? [:]
        var curActivated = (current["ext_activated"] as? Bool) ?? false
        let curPing = Self.extractTimestamp(current["last_ext_ping"])

        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)

        if let act = extActivated {
            curActivated = act
        }

        if let s = settings {
            curSet.merge(s) { _, new in new }
            let incomingT = Self.extractTimestamp(s["_t"])
            curSet["_t"] = incomingT > 0 ? incomingT : nowMs
        } else if settings != nil || global != nil || sites != nil {
            curSet["_t"] = nowMs
        }

        if let g = global {
            curGlb["sel"] = (g["sel"] as? [String]) ?? (curGlb["sel"] as? [String]) ?? []
            curGlb["txt"] = (g["txt"] as? [String]) ?? (curGlb["txt"] as? [String]) ?? []
            curGlb["lnk"] = (g["lnk"] as? [String]) ?? (curGlb["lnk"] as? [String]) ?? []
        }

        if let st = sites {
            curSites.merge(st) { _, new in new }
        }

        let ud = defaults
        if let setData = try? JSONSerialization.data(withJSONObject: curSet),
           let setStr = String(data: setData, encoding: .utf8) {
            ud.set(setStr, forKey: "settings")
        }
        ud.set(curSet, forKey: "settings_dict")

        if let glbData = try? JSONSerialization.data(withJSONObject: curGlb),
           let glbStr = String(data: glbData, encoding: .utf8) {
            ud.set(glbStr, forKey: "global")
        }
        ud.set(curGlb, forKey: "global_dict")

        if let sitesData = try? JSONSerialization.data(withJSONObject: curSites),
           let sitesStr = String(data: sitesData, encoding: .utf8) {
            ud.set(sitesStr, forKey: "sites")
        }
        ud.set(curActivated, forKey: "ext_activated")
        ud.set(Double(curPing), forKey: "last_ext_ping")
        ud.synchronize()

        let fullPayload: [String: Any] = [
            "settings": curSet,
            "global": curGlb,
            "sites": curSites,
            "ext_activated": curActivated,
            "last_ext_ping": curPing,
            "_t": Self.extractTimestamp(curSet["_t"])
        ]

        if let url = sharedFileURL,
           let data = try? JSONSerialization.data(withJSONObject: fullPayload, options: [.prettyPrinted]) {
            try? data.write(to: url, options: .atomic)
        }

        current["settings"] = curSet
        current["global"] = curGlb
        current["sites"] = curSites
        current["ext_activated"] = curActivated
        current["last_ext_ping"] = curPing
        current["_t"] = Self.extractTimestamp(curSet["_t"])
        return current
    }

    static func extractTimestamp(_ raw: Any?) -> Int64 {
        if let n = raw as? Int64 { return n }
        if let n = raw as? Int { return Int64(n) }
        if let n = raw as? Double { return Int64(n) }
        if let n = raw as? NSNumber { return n.int64Value }
        if let s = raw as? String, let n = Int64(s) { return n }
        return 0
    }
}

class ViewController: PlatformViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!
    private var statusPollTimer: Timer?
    private var lastKnownActivated: Bool?

    override func viewDidLoad() {
        super.viewDidLoad()

        self.webView.navigationDelegate = self

#if os(iOS)
        self.view.backgroundColor = UIColor(red: 0.035, green: 0.055, blue: 0.043, alpha: 1.0)
        self.webView.isOpaque = false
        self.webView.backgroundColor = UIColor(red: 0.035, green: 0.055, blue: 0.043, alpha: 1.0)
        self.webView.scrollView.backgroundColor = UIColor(red: 0.035, green: 0.055, blue: 0.043, alpha: 1.0)
        self.webView.scrollView.isScrollEnabled = true
        self.webView.scrollView.bounces = true

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(appDidBecomeActive),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )
#elseif os(macOS)
        self.webView.setValue(false, forKey: "drawsBackground")

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(appDidBecomeActive),
            name: NSApplication.didBecomeActiveNotification,
            object: nil
        )
#endif

        // Initialize default state in App Group if not set yet
        let initial = AppSharedStore.shared.loadState()
        if AppSharedStore.extractTimestamp(initial["_t"]) == 0 {
            AppSharedStore.shared.saveState(
                settings: initial["settings"] as? [String: Any],
                global: initial["global"] as? [String: Any]
            )
        }

        self.webView.configuration.userContentController.add(self, name: "controller")
        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)

        statusPollTimer = Timer.scheduledTimer(withTimeInterval: 1.8, repeats: true) { [weak self] _ in
            self?.checkExtensionActivationChange()
        }
    }

    deinit {
        statusPollTimer?.invalidate()
    }

    @objc private func appDidBecomeActive() {
        pushStateToWebView()
    }

    private func checkExtensionActivationChange() {
        let state = AppSharedStore.shared.loadState()
        let ping = AppSharedStore.extractTimestamp(state["last_ext_ping"])
        let age = Int64(Date().timeIntervalSince1970 * 1000) - ping
        let act = ping > 0 && age >= 0 && age < 10_000
        if lastKnownActivated != act {
            pushStateToWebView()
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pushStateToWebView()
    }

    private func pushStateToWebView() {
        guard self.webView != nil else { return }
        let state = AppSharedStore.shared.loadState()
        let ping = AppSharedStore.extractTimestamp(state["last_ext_ping"])
        let age = Int64(Date().timeIntervalSince1970 * 1000) - ping
        let connectedRecently = ping > 0 && age >= 0 && age < 10_000

#if os(iOS)
        lastKnownActivated = connectedRecently
        sendStatePayload(state: state, platform: "ios", extEnabled: false, extActivated: connectedRecently,
                         extensionStatus: connectedRecently ? "connected" : "unknown")
#elseif os(macOS)
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { [weak self] (extState, error) in
            DispatchQueue.main.async {
                guard let self = self else { return }
                let enabled = error == nil && (extState?.isEnabled ?? false)
                self.lastKnownActivated = enabled
                let status = (error == nil && extState != nil) ? (enabled ? "enabled" : "disabled") : "unknown"
                self.sendStatePayload(state: state, platform: "mac", extEnabled: enabled,
                                      extActivated: enabled, extensionStatus: status)
            }
        }
#endif
    }

    private func sendStatePayload(state: [String: Any], platform: String, extEnabled: Bool, extActivated: Bool, extensionStatus: String) {
        guard let webView = self.webView else { return }
        var payload = state
        payload["platform"] = platform
        payload["extEnabled"] = extEnabled
        payload["extActivated"] = extActivated
        payload["extensionStatus"] = extensionStatus

        if let data = try? JSONSerialization.data(withJSONObject: payload),
           let jsonStr = String(data: data, encoding: .utf8) {
            webView.evaluateJavaScript("window.receiveNativeState && window.receiveNativeState(\(jsonStr));")
        }

#if os(macOS)
        if #available(macOS 13, *) {
            webView.evaluateJavaScript("window.show && show('mac', \(extEnabled), true);")
        } else {
            webView.evaluateJavaScript("window.show && show('mac', \(extEnabled), false);")
        }
#elseif os(iOS)
        webView.evaluateJavaScript("window.show && show('ios', \(extActivated), false);")
#endif
    }

    private func openSafariForExtensionSetup() {
#if os(macOS)
        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { error in
            guard error == nil else { return }
        }
#endif
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true else { return }
        if let bodyStr = message.body as? String {
            if bodyStr == "open-preferences" || bodyStr == "open-settings" || bodyStr == "openSettings" || bodyStr == "openSafari" {
                openSafariForExtensionSetup()
                return
            }
            if bodyStr == "getState" {
                pushStateToWebView()
                return
            }
            if let data = bodyStr.data(using: .utf8),
               let dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                handleActionDict(dict)
            }
            return
        }

        if let dict = message.body as? [String: Any] {
            handleActionDict(dict)
        }
    }

    private func handleActionDict(_ dict: [String: Any]) {
        let action = (dict["action"] as? String) ?? ""
        switch action {
        case "getState", "get":
            pushStateToWebView()
        case "setState", "set", "save":
            let settings = dict["settings"] as? [String: Any]
            let global = dict["global"] as? [String: Any]
            let sites = dict["sites"] as? [String: Any]
            AppSharedStore.shared.saveState(settings: settings, global: global, sites: sites)
            pushStateToWebView()
        case "markExtActivated":
            // Legacy action only refreshes observable status; a tap cannot enable Safari.
            pushStateToWebView()
        case "openSafari", "openSettings", "open-preferences", "open-settings":
            openSafariForExtensionSetup()
        default:
            break
        }
    }

}
