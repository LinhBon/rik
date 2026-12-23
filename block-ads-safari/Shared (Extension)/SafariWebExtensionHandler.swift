//
//  SafariWebExtensionHandler.swift
//  Shared (Extension)
//
//

import SafariServices
import Foundation

private let appGroupID = "group.com.example.BlockAds"

final class SharedStateStore {
    static let shared = SharedStateStore()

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
        var curPing = Self.extractTimestamp(current["last_ext_ping"])

        let nowMs = Int64(Date().timeIntervalSince1970 * 1000)

        if let act = extActivated {
            curActivated = act
            if act {
                curPing = nowMs
            }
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

class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {

    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem

        let rawMessage: Any?
        if #available(iOS 15.0, macOS 11.0, *) {
            rawMessage = request?.userInfo?[SFExtensionMessageKey]
        } else {
            rawMessage = request?.userInfo?["message"]
        }

        // Rules and Safari profile identifiers are never written to diagnostic logs.

        let msgDict = rawMessage as? [String: Any] ?? [:]
        let action = (msgDict["action"] as? String) ?? "get"

        // Native messaging confirms an extension connection, not website permission on every page.
        var current = SharedStateStore.shared.saveState(settings: nil, global: nil, sites: nil, extActivated: true)
        let nativeSet = (current["settings"] as? [String: Any]) ?? [:]
        let nativeT = SharedStateStore.extractTimestamp(nativeSet["_t"])

        let incomingSet: [String: Any]? = {
            if let d = msgDict["settings"] as? [String: Any] { return d }
            if let s = msgDict["settings"] as? String,
               let data = s.data(using: .utf8),
               let d = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                return d
            }
            return nil
        }()

        let incomingGlb: [String: Any]? = {
            if let d = msgDict["global"] as? [String: Any] { return d }
            if let s = msgDict["global"] as? String,
               let data = s.data(using: .utf8),
               let d = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                return d
            }
            return nil
        }()

        let incomingSites = msgDict["sites"] as? [String: Any]
        let extT = SharedStateStore.extractTimestamp(incomingSet?["_t"] ?? msgDict["_t"])

        if action == "set" || action == "save" {
            if extT >= nativeT || nativeT == 0 {
                current = SharedStateStore.shared.saveState(settings: incomingSet, global: incomingGlb, sites: incomingSites, extActivated: true)
            }
        } else if action == "sync" || action == "get" {
            // If extension has newer state than native (or native hasn't been initialized yet), save extension's state
            if (incomingSet != nil || incomingGlb != nil) && extT > nativeT {
                current = SharedStateStore.shared.saveState(settings: incomingSet, global: incomingGlb, sites: incomingSites, extActivated: true)
            }
        }

        let replyPayload: [String: Any] = [
            "ok": true,
            "action": action,
            "settings": current["settings"] ?? [:],
            "global": current["global"] ?? [:],
            "sites": current["sites"] ?? [:],
            "ext_activated": true,
            "_t": current["_t"] ?? 0
        ]

        let response = NSExtensionItem()
        if #available(iOS 15.0, macOS 11.0, *) {
            response.userInfo = [SFExtensionMessageKey: replyPayload]
        } else {
            response.userInfo = ["message": replyPayload]
        }

        context.completeRequest(returningItems: [response], completionHandler: nil)
    }

}
