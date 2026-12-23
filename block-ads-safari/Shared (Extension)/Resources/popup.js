(async function () {
    'use strict';

    const ext = (typeof browser !== 'undefined' && browser && browser.storage) ? browser : chrome;
    const DEF_SET = { on: true, auto: true, pick: true, deep: true, links: true, pop: true };
    const DEF_RULES = () => ({ sel: [], txt: [], lnk: [] });

    const $ = id => document.getElementById(id);
    const SW_MAP = [
        ['sw-on', 'on'],
        ['sw-auto', 'auto'],
        ['sw-pop', 'pop'],
        ['sw-links', 'links'],
        ['sw-pick', 'pick']
    ];

    const sGet = k => new Promise(resolve => {
        try {
            const r = ext.storage.local.get(k, res => resolve(res ? res[k] : null));
            if (r && typeof r.then === 'function') r.then(res => resolve(res ? res[k] : null)).catch(() => resolve(null));
        } catch (e) { resolve(null); }
    });

    const sSet = (k, v) => new Promise(resolve => {
        try {
            const r = ext.storage.local.set({ [k]: v }, () => resolve());
            if (r && typeof r.then === 'function') r.then(() => resolve()).catch(() => resolve());
        } catch (e) { resolve(); }
    });

    const parseObj = (raw, fallback) => {
        try {
            const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return (v && typeof v === 'object') ? Object.assign({}, fallback, v) : fallback;
        } catch (e) { return fallback; }
    };

    const countRules = r => {
        if (!r || typeof r !== 'object') return 0;
        return (Array.isArray(r.sel) ? r.sel.length : 0) +
               (Array.isArray(r.txt) ? r.txt.length : 0) +
               (Array.isArray(r.lnk) ? r.lnk.length : 0);
    };

    let set = Object.assign({}, DEF_SET);
    let activeTabId = null;
    let activeHost = '';

    async function getActiveTab() {
        try {
            const tabs = await new Promise(resolve => {
                const r = ext.tabs.query({ active: true, currentWindow: true }, resolve);
                if (r && typeof r.then === 'function') r.then(resolve).catch(() => resolve([]));
            });
            return tabs && tabs[0] ? tabs[0] : null;
        } catch (e) { return null; }
    }

    function renderUI() {
        SW_MAP.forEach(([id, key]) => {
            const el = $(id);
            if (el) el.checked = !!set[key];
        });
        const st = $('p-state');
        const stTxt = $('p-state-t');
        if (st && stTxt) {
            st.classList.toggle('off', !set.on);
            stTxt.textContent = set.on ? 'Đang bật' : 'Đang tắt';
        }
    }

    async function loadState() {
        try {
            if (ext.runtime && typeof ext.runtime.sendMessage === 'function') {
                await new Promise(resolve => {
                    const r = ext.runtime.sendMessage({ type: 'SYNC_FROM_NATIVE' }, () => resolve());
                    if (r && typeof r.then === 'function') r.then(() => resolve()).catch(() => resolve());
                });
            }
        } catch (e) {}

        const rawSet = await sGet('settings');
        set = parseObj(rawSet, Object.assign({}, DEF_SET));
        renderUI();

        const rawGlb = await sGet('global');
        const glb = parseObj(rawGlb, DEF_RULES());
        $('st-glb').textContent = String(countRules(glb));

        const tab = await getActiveTab();
        if (tab && tab.id != null) {
            activeTabId = tab.id;
            try {
                const u = new URL(tab.url || '');
                if (/^https?:$/.test(u.protocol) && u.hostname) {
                    activeHost = u.hostname;
                    $('st-site-lbl').textContent = activeHost;
                    const rawSite = await sGet('site:' + activeHost);
                    const site = parseObj(rawSite, DEF_RULES());
                    $('st-site').textContent = String(countRules(site));
                }
            } catch (e) {}
        }
    }

    SW_MAP.forEach(([id, key]) => {
        const el = $(id);
        if (!el) return;
        el.addEventListener('change', async () => {
            set[key] = el.checked;
            set._t = Date.now();
            renderUI();
            await sSet('settings', JSON.stringify(set));
            if (activeTabId != null) {
                try { ext.tabs.sendMessage(activeTabId, { type: 'SYNC_NOW' }); } catch (e) {}
            }
        });
    });

    const openBtn = $('p-open-panel');
    if (openBtn) {
        openBtn.addEventListener('click', async () => {
            if (activeTabId == null) {
                const tab = await getActiveTab();
                if (tab) activeTabId = tab.id;
            }
            if (activeTabId != null) {
                try {
                    ext.tabs.sendMessage(activeTabId, { type: 'OPEN_PANEL' }, () => {
                        window.close();
                    });
                    setTimeout(() => window.close(), 150);
                } catch (e) {
                    window.close();
                }
            }
        });
    }

    await loadState();
})();
