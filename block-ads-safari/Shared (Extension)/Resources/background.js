const ext = (typeof browser !== 'undefined' && browser && browser.runtime) ? browser : chrome;

const NATIVE_APP_ID = 'com.example.BlockAds';
const DEF_SET = { on: true, auto: true, pick: true, deep: true, links: true, pop: true };
const DEF_RULES = () => ({ sel: [], txt: [], lnk: [] });

let syncingFromNative = false;

const sGet = k => new Promise(resolve => {
    try {
        const r = ext.storage.local.get(k, res => resolve(res ? res[k] : null));
        if (r && typeof r.then === 'function') r.then(res => resolve(res ? res[k] : null)).catch(() => resolve(null));
    } catch (e) { resolve(null); }
});

const sSet = obj => new Promise(resolve => {
    try {
        const r = ext.storage.local.set(obj, () => resolve());
        if (r && typeof r.then === 'function') r.then(() => resolve()).catch(() => resolve());
    } catch (e) { resolve(); }
});

const parseObj = (raw, fallback) => {
    try {
        const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return (v && typeof v === 'object') ? Object.assign({}, fallback, v) : fallback;
    } catch (e) { return fallback; }
};

const sendNative = payload => new Promise(resolve => {
    try {
        if (!ext.runtime || typeof ext.runtime.sendNativeMessage !== 'function') {
            resolve(null);
            return;
        }
        const r = ext.runtime.sendNativeMessage(NATIVE_APP_ID, payload, res => resolve(res || null));
        if (r && typeof r.then === 'function') {
            r.then(res => resolve(res || null)).catch(() => resolve(null));
        }
    } catch (e) {
        resolve(null);
    }
});

async function notifyAllTabs() {
    try {
        if (!ext.tabs || typeof ext.tabs.query !== 'function') return;
        const tabs = await new Promise(resolve => {
            const r = ext.tabs.query({}, resolve);
            if (r && typeof r.then === 'function') r.then(resolve).catch(() => resolve([]));
        });
        if (!Array.isArray(tabs)) return;
        for (const t of tabs) {
            if (t && t.id != null) {
                try {
                    const p = ext.tabs.sendMessage(t.id, { type: 'SYNC_NOW' });
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                } catch (e) {}
            }
        }
    } catch (e) {}
}

async function syncWithNativeApp() {
    try {
        const [rawSet, rawGlb] = await Promise.all([sGet('settings'), sGet('global')]);
        const localSet = parseObj(rawSet, Object.assign({}, DEF_SET, { _t: 0 }));
        const localGlb = parseObj(rawGlb, DEF_RULES());

        const res = await sendNative({
            action: 'get',
            settings: localSet,
            global: localGlb,
            _t: localSet._t || 0
        });
        if (!res || typeof res !== 'object') return false;

        const nativeSet = parseObj(res.settings, null);
        const nativeGlb = parseObj(res.global, null);
        if (!nativeSet) return false;

        const nativeT = Number(nativeSet._t || res._t || 0);
        const localT = Number(localSet._t || 0);

        const nextSetStr = JSON.stringify(Object.assign({}, DEF_SET, nativeSet, { _t: nativeT || Date.now() }));
        const nextGlbStr = nativeGlb ? JSON.stringify(Object.assign(DEF_RULES(), nativeGlb)) : null;

        let changed = false;
        const updates = {};

        if (nativeT >= localT) {
            if (rawSet !== nextSetStr) {
                updates.settings = nextSetStr;
                changed = true;
            }
            if (nextGlbStr && rawGlb !== nextGlbStr) {
                updates.global = nextGlbStr;
                changed = true;
            }
        } else if (localT > nativeT) {
            await sendNative({
                action: 'set',
                settings: localSet,
                global: localGlb,
                _t: localT
            });
        }

        if (changed) {
            syncingFromNative = true;
            try {
                await sSet(updates);
            } finally {
                setTimeout(() => { syncingFromNative = false; }, 150);
            }
            await notifyAllTabs();
        }
        return changed;
    } catch (e) {
        return false;
    }
}

async function pushToNativeApp() {
    if (syncingFromNative) return;
    try {
        const [rawSet, rawGlb] = await Promise.all([sGet('settings'), sGet('global')]);
        const localSet = parseObj(rawSet, Object.assign({}, DEF_SET, { _t: Date.now() }));
        const localGlb = parseObj(rawGlb, DEF_RULES());
        await sendNative({
            action: 'set',
            settings: localSet,
            global: localGlb,
            _t: localSet._t || Date.now()
        });
    } catch (e) {}
}

ext.runtime.onInstalled.addListener(async () => {
    try {
        const res = await sGet('settings');
        if (!res) {
            await sSet({
                settings: JSON.stringify(Object.assign({}, DEF_SET, { _t: Date.now() }))
            });
        }
        await syncWithNativeApp();
    } catch (e) {}
});

if (ext.runtime.onStartup) {
    ext.runtime.onStartup.addListener(() => {
        syncWithNativeApp();
    });
}

if (ext.tabs && ext.tabs.onActivated) {
    ext.tabs.onActivated.addListener(() => {
        syncWithNativeApp();
    });
}

if (ext.tabs && ext.tabs.onUpdated) {
    ext.tabs.onUpdated.addListener((tabId, changeInfo) => {
        if (changeInfo && (changeInfo.status === 'loading' || changeInfo.status === 'complete')) {
            syncWithNativeApp();
        }
    });
}

if (ext.storage && ext.storage.onChanged) {
    ext.storage.onChanged.addListener((changes, area) => {
        if (area && area !== 'local') return;
        if (syncingFromNative) return;
        if (changes && (changes.settings || changes.global)) {
            pushToNativeApp();
        }
    });
}

ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'PING') {
        sendResponse({ ok: true });
        return;
    }
    if (msg.type === 'SYNC_FROM_NATIVE') {
        syncWithNativeApp().then(changed => {
            sendResponse({ ok: true, changed });
        }).catch(() => {
            sendResponse({ ok: false });
        });
        return true;
    }
    if (msg.type === 'PUSH_TO_NATIVE') {
        pushToNativeApp().then(() => {
            sendResponse({ ok: true });
        }).catch(() => {
            sendResponse({ ok: false });
        });
        return true;
    }
});

syncWithNativeApp();
setInterval(syncWithNativeApp, 2500);
