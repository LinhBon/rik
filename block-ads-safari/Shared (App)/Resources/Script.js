(function () {
    "use strict";

    const DEF_SET = { on: true, auto: true, pick: true, deep: true, links: true, pop: true };
    const DEF_GLB = () => ({ sel: [], txt: [], lnk: [] });

    let state = {
        settings: Object.assign({}, DEF_SET),
        global: DEF_GLB(),
        platform: "ios",
        extEnabled: false,
        extActivated: false,
        extensionStatus: "unknown"
    };
    let activeKind = "sel";

    const $ = id => document.getElementById(id);

    const SW_MAP = [
        ["sw-on", "on"],
        ["sw-auto", "auto"],
        ["sw-pop", "pop"],
        ["sw-links", "links"],
        ["sw-deep", "deep"],
        ["sw-pick", "pick"]
    ];

    const PLACEHOLDERS = {
        sel: "Nhập .banner, #popup hoặc tên class…",
        txt: "Nhập từ khoá cần chặn (VD: Quảng cáo, Tải app…)",
        lnk: "Nhập tên miền chặn chuyển hướng (VD: tinyurl, bet, win…)"
    };

    function postNative(payload) {
        try {
            if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.controller) {
                window.webkit.messageHandlers.controller.postMessage(payload);
            }
        } catch (e) {}
    }

    function normalizeSettings(raw) {
        const s = Object.assign({}, DEF_SET);
        if (raw && typeof raw === "object") {
            SW_MAP.forEach(([, k]) => {
                if (k in raw) s[k] = !!raw[k];
            });
            if (raw._t) s._t = Number(raw._t) || Date.now();
        }
        return s;
    }

    function normalizeGlobal(raw) {
        const g = DEF_GLB();
        if (raw && typeof raw === "object") {
            ["sel", "txt", "lnk"].forEach(k => {
                if (Array.isArray(raw[k])) {
                    g[k] = raw[k].filter(x => typeof x === "string" && x.trim()).map(x => x.trim());
                }
            });
        }
        return g;
    }

    function saveToNative() {
        state.settings._t = Date.now();
        postNative({
            action: "setState",
            settings: state.settings,
            global: state.global
        });
        flashSyncStatus("Đã lưu cấu hình trên thiết bị ✓");
    }

    let syncTimer = null;
    function flashSyncStatus(msg) {
        const txt = $("sync-text");
        if (!txt) return;
        txt.textContent = msg;
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => {
            syncTimer = null;
            txt.textContent = state.settings.on ? "Cấu hình đang bật" : "Cấu hình đã tắt";
        }, 1800);
    }

    let isReviewingGuide = false;

    function updateSafariSetupPlacement() {
        const setupStatus = $("setup-status-pill");
        if (setupStatus) setupStatus.textContent = state.platform === "mac" ? "Hướng dẫn 2 bước" : "Hướng dẫn 3 bước";
        const activated = !!state.extActivated;
        const setupCard = $("safari-setup-card");
        const container = $("app-container");
        const topBar = $("top-bar");
        const footer = $("app-footer");
        const quickDetails = $("quick-guide-details");

        if (!activated) {
            isReviewingGuide = false;
        }

        document.body.classList.toggle("state-on", activated);
        document.body.classList.toggle("state-off", !activated);
        document.body.classList.toggle("needs-setup", !activated);

        if (setupCard) {
            setupCard.classList.toggle("is-top-setup", !activated);
            setupCard.classList.toggle("is-bottom-compact", activated);
            setupCard.classList.toggle("is-reviewing-guide", activated && isReviewingGuide);

            if (container) {
                if (!activated && topBar && topBar.nextElementSibling !== setupCard) {
                    container.insertBefore(setupCard, topBar.nextElementSibling);
                } else if (activated && footer && setupCard.nextElementSibling !== footer) {
                    container.insertBefore(setupCard, footer);
                }
            }
        }

        if (quickDetails && activated && !isReviewingGuide) {
            quickDetails.open = false;
        }

        const markBtnText = $("btn-mark-activated-text");
        const reviewBtnText = $("btn-review-guide-text");
        const statusTitle = $("safari-status-title");

        if (markBtnText) {
            markBtnText.textContent = (activated && isReviewingGuide)
                ? "✓ Đóng hướng dẫn"
                : "Kiểm tra lại trạng thái";
        }

        if (reviewBtnText) {
            reviewBtnText.textContent = isReviewingGuide ? "Ẩn hướng dẫn" : "Xem lại hướng dẫn";
        }

        if (statusTitle) {
            statusTitle.textContent = state.extensionStatus === "enabled"
                ? "Tiện ích Safari đang bật — kiểm tra quyền từng website trong Safari"
                : state.extensionStatus === "connected"
                    ? "Đã nhận kết nối từ tiện ích Safari"
                    : state.extensionStatus === "disabled"
                        ? "Tiện ích Safari đang tắt"
                        : "Chưa xác minh trạng thái — hãy kiểm tra trong Safari";
        }
    }

    function renderUI() {
        const isOn = !!state.settings.on;
        document.body.classList.toggle("power-on", isOn);
        document.body.classList.toggle("power-off", !isOn);

        const pTag = $("power-tag");
        const pHead = $("power-headline");
        const pCap = $("power-caption");
        const syncTxt = $("sync-text");

        if (pTag) pTag.textContent = isOn ? "CẤU HÌNH BẬT" : "ĐANG TẮT";
        if (pHead) pHead.textContent = isOn ? "Đã bật cấu hình chặn" : "Đã tạm tắt chặn quảng cáo";
        if (pCap) {
            pCap.textContent = isOn
                ? "Chặn quảng cáo trên các website đã cấp quyền cho Block Ads trong Safari."
                : "Chạm nút nguồn để bật lại cấu hình chặn quảng cáo.";
        }
        if (syncTxt && !syncTimer) {
            syncTxt.textContent = isOn ? "Cấu hình đang bật" : "Cấu hình đã tắt";
        }

        let activeCount = 0;
        SW_MAP.forEach(([id, key]) => {
            const el = $(id);
            const val = !!state.settings[key];
            if (el) el.checked = val;
            if (val) activeCount++;
        });

        const countBadge = $("active-count-badge");
        if (countBadge) {
            countBadge.textContent = isOn ? `${activeCount}/6 đang bật` : "Đang tạm tắt";
        }

        updateSafariSetupPlacement();
        renderRules();
    }

    function renderRules() {
        const g = state.global;
        const total = g.sel.length + g.txt.length + g.lnk.length;
        const totalEl = $("rule-total-count");
        if (totalEl) totalEl.textContent = String(total);

        const tabs = document.querySelectorAll(".rule-tab");
        tabs.forEach(btn => {
            const k = btn.getAttribute("data-kind");
            btn.classList.toggle("active", k === activeKind);
            btn.classList.toggle("has-items", Array.isArray(g[k]) && g[k].length > 0);
        });

        const inp = $("rule-input");
        if (inp) inp.placeholder = PLACEHOLDERS[activeKind] || "";

        const chipsBox = $("rule-chips");
        if (!chipsBox) return;
        chipsBox.innerHTML = "";

        const list = g[activeKind] || [];
        if (!list.length) {
            const empty = document.createElement("div");
            empty.className = "rule-empty";
            empty.textContent = "Chưa có luật tuỳ chỉnh nào trong mục này";
            chipsBox.appendChild(empty);
            return;
        }

        list.forEach((item, idx) => {
            const chip = document.createElement("span");
            chip.className = "rule-chip";

            const lbl = document.createElement("span");
            lbl.textContent = item;

            const del = document.createElement("button");
            del.type = "button";
            del.setAttribute("aria-label", "Xoá");
            del.textContent = "✕";
            del.addEventListener("click", () => {
                state.global[activeKind].splice(idx, 1);
                renderRules();
                saveToNative();
            });

            chip.appendChild(lbl);
            chip.appendChild(del);
            chipsBox.appendChild(chip);
        });
    }

    function addRuleFromInput() {
        const inp = $("rule-input");
        const fb = $("rule-feedback");
        if (!inp) return;

        const raw = inp.value.trim();
        if (!raw) return;

        const parts = raw.split(/[;\n,]+/).map(s => s.trim()).filter(Boolean);
        const list = state.global[activeKind];
        let added = 0;

        parts.forEach(p => {
            if (!list.includes(p)) {
                list.push(p);
                added++;
            }
        });

        inp.value = "";
        renderRules();

        if (added > 0) {
            saveToNative();
            if (fb) {
                fb.textContent = `✓ Đã lưu ${added} luật trên thiết bị`;
                fb.className = "rule-feedback ok";
            }
        } else if (fb) {
            fb.textContent = "Luật này đã có sẵn trong danh sách";
            fb.className = "rule-feedback err";
        }
    }

    window.show = function (platform, enabled, useSettingsInsteadOfPreferences) {
        document.body.classList.remove("platform-ios", "platform-mac");
        document.body.classList.add(`platform-${platform}`);
        state.platform = platform;

        if (typeof enabled === "boolean") {
            if (platform === "mac") {
                state.extEnabled = enabled;
                state.extActivated = enabled;
            }
        }

        updateSafariSetupPlacement();
    };

    window.receiveNativeState = function (payload) {
        if (!payload || typeof payload !== "object") return;
        if (payload.settings) {
            state.settings = normalizeSettings(payload.settings);
        }
        if (payload.global) {
            state.global = normalizeGlobal(payload.global);
        }
        if ("extActivated" in payload) {
            state.extActivated = !!payload.extActivated;
        } else if ("ext_activated" in payload) {
            state.extActivated = !!payload.ext_activated;
        }
        if (payload.extensionStatus) state.extensionStatus = payload.extensionStatus;
        if ("extEnabled" in payload) {
            state.extEnabled = !!payload.extEnabled;
        }
        if (payload.platform) {
            document.body.classList.remove("platform-ios", "platform-mac");
            document.body.classList.add(`platform-${payload.platform}`);
            state.platform = payload.platform;
        }
        renderUI();
    };

    // Bind Big Power Button
    const powerBtn = $("power-btn");
    if (powerBtn) {
        powerBtn.addEventListener("click", () => {
            state.settings.on = !state.settings.on;
            renderUI();
            saveToNative();
        });
    }

    // Bind 6 Switches
    SW_MAP.forEach(([id, key]) => {
        const el = $(id);
        if (!el) return;
        el.addEventListener("change", () => {
            state.settings[key] = el.checked;
            if (key !== "on" && el.checked && !state.settings.on) {
                state.settings.on = true;
            }
            renderUI();
            saveToNative();
        });
    });

    // Bind Rule Tabs
    const tabBtns = document.querySelectorAll(".rule-tab");
    tabBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            activeKind = btn.getAttribute("data-kind") || "sel";
            const fb = $("rule-feedback");
            if (fb) {
                fb.textContent = "Chỉ áp dụng trên các trang đã cấp quyền cho tiện ích.";
                fb.className = "rule-feedback";
            }
            renderRules();
        });
    });

    // Bind Rule Input & Add
    const addBtn = $("rule-add-btn");
    const ruleInp = $("rule-input");
    if (addBtn) addBtn.addEventListener("click", addRuleFromInput);
    if (ruleInp) {
        ruleInp.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                addRuleFromInput();
            }
        });
    }

    // Bind macOS Safari Extension Preferences button (macOS only)
    const openMacSafariPrefsBtn = $("btn-open-mac-safari-prefs");
    if (openMacSafariPrefsBtn) {
        openMacSafariPrefsBtn.addEventListener("click", () => {
            postNative({ action: "openSafari" });
        });
    }

    // Bind Confirm Activated button ("✓ Tôi đã bật Block Ads xong")
    const markActivatedBtn = $("btn-mark-activated");
    if (markActivatedBtn) {
        markActivatedBtn.addEventListener("click", () => {
            if (state.extActivated && isReviewingGuide) {
                isReviewingGuide = false;
                updateSafariSetupPlacement();
                return;
            }
            postNative({ action: "getState" });
            flashSyncStatus("Hãy kiểm tra Block Ads và quyền website trong Safari");
        });
    }

    // Bind Review Guide button ("Xem lại hướng dẫn" when compact at bottom)
    const reviewGuideBtn = $("btn-review-guide");
    if (reviewGuideBtn) {
        reviewGuideBtn.addEventListener("click", () => {
            isReviewingGuide = !isReviewingGuide;
            updateSafariSetupPlacement();
        });
    }

    // Bind Compact macOS Open Safari Preferences button
    const openPrefsBtn = $("btn-open-safari-settings");
    if (openPrefsBtn) {
        openPrefsBtn.addEventListener("click", () => {
            postNative({ action: "openSafari" });
        });
    }

    // Initial render & fetch from Native
    renderUI();
    postNative({ action: "getState" });
})();
