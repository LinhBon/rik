(function () {
    'use strict';

    function pageShield(W, INIT, MARK_PW) {
        if (W.__gdarShield) return;
        W.__gdarShield = true;
        const D = W.document, de = D.documentElement;
        let raw = '', R = INIT || null;
        const rules = () => {
            const e = D.documentElement;
            const s = (e && e.getAttribute('data-gdar-lk')) || '';
            if (s && s !== raw) { raw = s; try { R = JSON.parse(s); } catch (x) {} }
            return R;
        };
        const parse = u => {
            try { const o = new W.URL(String(u), W.location.href); return /^https?:$/.test(o.protocol) ? o : null; }
            catch (e) { return null; }
        };
        const same = h => { const me = W.location.hostname.toLowerCase(); return h === me || h.endsWith('.' + me) || me.endsWith('.' + h); };
        const OKHOST = /(^|\.)(accounts\.google\.com|appleid\.apple\.com|login\.microsoftonline\.com|login\.live\.com|github\.com|discord\.com|paypal\.com|stripe\.com|vnpay\.vn|vnpayment\.vn|momo\.vn|zalopay\.vn|facebook\.com)$/i;
        const AD_URL = /popunder|clickunder|pop[-_]?under|utm_medium=pop/i;
        const AD_SIG = /popMagic|PopMagic|aclib\.runPop|ExoLoader|atOptions\s*=|popunder|clickunder|pop_under|\brunPop\b|HilltopAds|adsterra|ad-maven|admaven/i;
        const okHost = h => { const r = rules(); return OKHOST.test(h) || !!(r && r.allow && r.allow.some(k => h === k || h.endsWith('.' + k))); };
        const hit = (o, list) => {
            const h = o.hostname.toLowerCase();
            const full = h + o.pathname.toLowerCase() + o.search.toLowerCase();
            return list.some(k => /[\/?=&]/.test(k) ? full.includes(k) : h.includes(k));
        };
        const badNav = u => {
            const r = rules();
            if (!r || !r.on || !u) return false;
            const o = parse(u);
            if (!o || same(o.hostname.toLowerCase())) return false;
            return !!((r.keys && r.keys.length && hit(o, r.keys)) || (r.res && r.res.length && hit(o, r.res)));
        };
        const badRes = u => {
            const r = rules();
            if (!r || !r.on || !r.res || !u) return false;
            const o = parse(u);
            return !!o && !same(o.hostname.toLowerCase()) && hit(o, r.res);
        };
        const locked = ms => {
            const r = rules(), e = D.documentElement;
            return !!(r && r.on) && Date.now() - (+(e && e.getAttribute('data-gdar-t')) || 0) < (ms || 3000);
        };

        let gT = 0, gOK = false, gHref = '', gDepth = 0, popSig = 0, gIsoT = 0, tapN = 0, hijT = 0;
        ['pointerdown', 'touchstart', 'mousedown', 'click', 'keydown'].forEach(t => W.addEventListener(t, e => {
            if (!e.isTrusted) return;
            const el = e.target;
            if (el && el.id === 'gdar-host') return;
            const now = Date.now();
            if (now - gT > 800) tapN++;
            gT = now;
            gOK = !!(el && el.closest && el.closest('a[href],button,[role=button],input,select,summary,label'));
            const a = el && el.closest && el.closest('a[href]');
            const rh = a ? (a.getAttribute('href') || '') : '';
            gHref = (a && rh && !/^(#|javascript:)/i.test(rh)) ? a.href : '';
            if (gHref && !gIsoT) gIsoT = gT;
        }, { capture: true, passive: true }));
        const popOK = () => Date.now() - gT < 1500 && gOK;
        const isolate = ev => {
            const r = rules();
            return !!(r && r.on && r.pop && gIsoT && gHref && ev && ev.isTrusted && Date.now() - gIsoT < 1500);
        };
        const markHijack = () => { if (tapN === 1 && !gOK && !gHref && Date.now() - gT < 1500) hijT = Date.now(); };

        const gestureLink = o => {
            if (!gHref || Date.now() - gT > 3000) return false;
            const g = parse(gHref);
            return !!g && g.origin === o.origin && g.pathname === o.pathname;
        };
        const samePage = o => { const L = W.location; return o.origin === L.origin && o.pathname === L.pathname && o.search === L.search; };
        const navBad = o => {
            const r = rules();
            if (!r || !r.on || !o) return false;
            if (badNav(o.href) || AD_URL.test(o.href) || locked(6000)) return true;
            const h = o.hostname.toLowerCase();
            if (same(h) || okHost(h) || !r.pop) return false;
            return !gestureLink(o);
        };
        const popBlocked = u => {
            const r = rules();
            return !!(r && r.on) && (locked() || badNav(u) || (!!r.pop && !popOK()));
        };
        const fakeWin = () => new Proxy(function () {}, {
            get: (t, k) => (k === 'closed' ? false : (typeof k === 'symbol' || k === 'then') ? undefined : fakeWin()),
            set: () => true, apply: () => undefined
        });

        const WATCH = { SCRIPT: 1, IFRAME: 1, IMG: 1, LINK: 1, SOURCE: 1, EMBED: 1, OBJECT: 1, VIDEO: 1, AUDIO: 1, TRACK: 1 };
        const blockEl = el => {
            try { if (el.tagName === 'SCRIPT') el.type = 'javascript/blocked'; } catch (e) {}
            W.setTimeout(() => { try { el.dispatchEvent(new W.Event('load')); } catch (e) {} }, 0);
        };
        const sa = W.Element.prototype.setAttribute;
        W.Element.prototype.setAttribute = function (n, v) {
            if (WATCH[this.tagName] && typeof n === 'string') {
                const l = n.toLowerCase();
                if ((l === 'src' || l === 'href' || l === 'data') && badRes(v)) { blockEl(this); return; }
                if (l === 'src' && (this.tagName === 'VIDEO' || this.tagName === 'AUDIO') && isAdMedia(this)) return;
            }
            return sa.apply(this, arguments);
        };
        const defSet = (P, p, wrap) => {
            const d = P && Object.getOwnPropertyDescriptor(P, p);
            if (!d || !d.set) return;
            Object.defineProperty(P, p, { configurable: true, enumerable: d.enumerable, get: d.get, set: wrap(d) });
        };
        [['HTMLScriptElement', 'src'], ['HTMLIFrameElement', 'src'], ['HTMLImageElement', 'src'],
         ['HTMLLinkElement', 'href'], ['HTMLSourceElement', 'src'], ['HTMLEmbedElement', 'src'],
         ['HTMLObjectElement', 'data'], ['HTMLMediaElement', 'src']].forEach(x => {
            const C = W[x[0]];
            defSet(C && C.prototype, x[1], d => function (v) { if (badRes(v)) { blockEl(this); return; } return d.set.call(this, v); });
        });

        const MP = W.HTMLMediaElement && W.HTMLMediaElement.prototype;
        const gd = n => MP && Object.getOwnPropertyDescriptor(MP, n);
        const dMu = gd('muted'), dVo = gd('volume'), dAu = gd('autoplay');
        const isAdMedia = m => {
            try {
                const r = rules();
                if (!r || !r.on || !m) return false;
                if (m.hasAttribute('data-gdar-m')) return true;
                const s = m.getAttribute('src') || m.currentSrc || '';
                if (s && badRes(s)) return true;
                if (m.isConnected) {
                    if (m.closest('[data-gdar],[data-gdar-inv]')) return true;
                    if (r.kill && m.closest(r.kill)) return true;
                }
            } catch (e) {}
            return false;
        };
        const hushMedia = m => {
            try { sa.call(m, 'data-gdar-m', ''); } catch (e) {}
            try { if (dMu && dMu.set) dMu.set.call(m, true); } catch (e) {}
            try { if (dVo && dVo.set) dVo.set.call(m, 0); } catch (e) {}
            try { if (dAu && dAu.set) dAu.set.call(m, false); } catch (e) {}
            try { m.removeAttribute('autoplay'); } catch (e) {}
            try { if (!m.paused) m.pause(); } catch (e) {}
        };
        if (MP) {
            const pl0 = MP.play;
            if (pl0) MP.play = function () {
                if (isAdMedia(this)) { hushMedia(this); return W.Promise.resolve(); }
                return pl0.apply(this, arguments);
            };
            [['src', () => true], ['srcObject', v => !!v], ['autoplay', v => !!v], ['muted', v => !v], ['volume', v => +v > 0]]
                .forEach(([name, risky]) => defSet(MP, name, d => function (v) {
                    if (risky(v) && isAdMedia(this)) { hushMedia(this); return; }
                    return d.set.call(this, v);
                }));
        }
        try {
            const A0 = W.Audio;
            if (A0) {
                const A = function (s) {
                    const a = new A0();
                    if (s != null) {
                        if (badRes(s)) { try { sa.call(a, 'data-gdar-m', ''); } catch (e) {} }
                        else a.src = s;
                    }
                    return a;
                };
                A.prototype = A0.prototype;
                W.Audio = A;
            }
        } catch (e) {}

        const f0 = W.fetch;
        if (f0) W.fetch = function (i) {
            const u = i && i.url ? i.url : i;
            if (badRes(u)) return W.Promise.resolve(new W.Response('', { status: 200 }));
            return f0.apply(this, arguments);
        };
        const xo = W.XMLHttpRequest && W.XMLHttpRequest.prototype.open;
        if (xo) W.XMLHttpRequest.prototype.open = function () {
            const a = [].slice.call(arguments);
            if (badRes(a[1])) a[1] = 'data:text/plain,';
            return xo.apply(this, a);
        };
        const sb = W.Navigator && W.Navigator.prototype.sendBeacon;
        if (sb) W.Navigator.prototype.sendBeacon = function (u) { if (badRes(u)) return true; return sb.apply(this, arguments); };

        const strip = s => {
            if (typeof s !== 'string' || s.length > 300000 || s.indexOf('<') < 0) return s;
            const r = rules();
            if (!r || !r.on) return s;
            return s.replace(/<(script|iframe|img|embed)\b[^>]*?\bsrc\s*=\s*["']?([^"'\s>]+)[^>]*>(\s*<\/\1>)?/gi,
                (m, t, u) => (badRes(u) ? '' : m))
                .replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => (AD_SIG.test(c) ? '' : m));
        };
        ['write', 'writeln'].forEach(k => {
            const o = W.Document.prototype[k];
            W.Document.prototype[k] = function () { return o.apply(this, [].map.call(arguments, strip)); };
        });
        const iah = W.Element.prototype.insertAdjacentHTML;
        W.Element.prototype.insertAdjacentHTML = function (p, h) { return iah.call(this, p, strip(h)); };
        defSet(W.Element.prototype, 'innerHTML', d => function (v) { return d.set.call(this, strip(v)); });
        defSet(W.HTMLIFrameElement && W.HTMLIFrameElement.prototype, 'srcdoc', d => function (v) { return d.set.call(this, strip(v)); });

        const op = W.open;
        const guardedOpen = function (u, t) {
            const r = rules();
            if (r && r.on) {
                const o = u ? parse(u) : null;
                const tg = String(t || '').toLowerCase();
                let bad = popBlocked(u);
                if (!bad && o) {
                    if (tg === '_self' || tg === '_top' || tg === '_parent') bad = navBad(o);
                    else if (AD_URL.test(o.href)) bad = true;
                    else if (r.pop) {
                        const hh = o.hostname.toLowerCase();
                        if (samePage(o)) bad = true;
                        else if (!same(hh) && !okHost(hh) && !gestureLink(o)) bad = true;
                        else if (gDepth > 0 && !gestureLink(o)) bad = true;
                    }
                } else if (!bad && !o && r.pop && (!u || /^about:blank$/i.test(String(u)))) bad = true;
                if (bad) { popSig = Date.now(); return fakeWin(); }
            }
            return op.apply(this, arguments);
        };
        try { Object.defineProperty(W, 'open', { configurable: false, enumerable: true, get: () => guardedOpen, set: () => {} }); }
        catch (e) { W.open = guardedOpen; }

        ['showModal', 'show'].forEach(k => {
            const P = W.HTMLDialogElement && W.HTMLDialogElement.prototype, o = P && P[k];
            if (o) P[k] = function () {
                const r = rules();
                if (r && r.on && r.ovl && !gT) return;
                return o.apply(this, arguments);
            };
        });
        const blockA = a => {
            const r = rules();
            if (!r || !r.on) return false;
            const o = parse(a.href);
            if (!o) return false;
            if (locked() || badNav(a.href) || AD_URL.test(a.href)) return true;
            if (!r.pop) return false;
            const h = o.hostname.toLowerCase();
            if (!same(h)) return !(okHost(h) || (popOK() && gestureLink(o)));
            return a.target === '_blank' && (!popOK() || samePage(o));
        };
        const ac = W.HTMLAnchorElement.prototype.click;
        W.HTMLAnchorElement.prototype.click = function () { if (blockA(this)) return; return ac.apply(this, arguments); };
        W.addEventListener('click', e => {
            if (e.isTrusted) return;
            const a = e.target && e.target.closest && e.target.closest('a[href]');
            if (a && blockA(a)) { e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);

        const blockForm = f => {
            const r = rules();
            if (!r || !r.on) return false;
            const act = f.getAttribute('action') || W.location.href;
            const o = parse(act);
            if (!o) return false;
            if (locked() || badNav(act)) return true;
            const h = o.hostname.toLowerCase();
            return !!r.pop && ((!same(h) && !okHost(h)) || (f.target === '_blank' && !popOK()));
        };
        const FP = W.HTMLFormElement && W.HTMLFormElement.prototype;
        if (FP) ['submit', 'requestSubmit'].forEach(k => {
            const o = FP[k];
            if (o) FP[k] = function () { if (blockForm(this)) return; return o.apply(this, arguments); };
        });

        try {
            const nav = W.navigation;
            if (nav) nav.addEventListener('navigate', e => {
                if (!e.cancelable || e.hashChange || e.downloadRequest != null) return;
                const r = rules();
                if (!r || !r.on) return;
                const o = parse(e.destination.url);
                if (!o || o.origin === W.location.origin) return;
                if (e.userInitiated) {
                    const nt = e.navigationType;
                    if (r.pop && gHref && (nt === 'push' || nt === 'replace') && Date.now() - gT < 3000 && !gestureLink(o)) {
                        const hh = o.hostname.toLowerCase();
                        if (!same(hh) && !okHost(hh)) {
                            popSig = Date.now();
                            e.preventDefault();
                            const g = gHref;
                            W.setTimeout(() => { try { W.location.href = g; } catch (x) {} }, 0);
                        }
                    }
                    return;
                }
                if (navBad(o)) { popSig = Date.now(); e.preventDefault(); }
            });
        } catch (e) {}

        W.addEventListener('beforeunload', e => {
            const r = rules();
            if (!r || !r.on) return;
            if (locked()) { try { e.preventDefault(); e.returnValue = ''; } catch (x) {} }
            const hij = !!hijT && Date.now() - hijT < 1500 && !gHref;
            if (!W.navigation && r.pop && (Date.now() - popSig < 1200 || gDepth > 0 || hij)) {
                popSig = Date.now();
                [0, 10, 30, 60, 100, 150, 250, 400, 600, 1000, 1500].forEach(ms => W.setTimeout(() => { try { W.stop(); } catch (x) {} }, ms));
            }
        });

        try {
            const GT = { click: 1, auxclick: 1, mousedown: 1, mouseup: 1, pointerdown: 1, pointerup: 1, touchstart: 1, touchend: 1 };
            const wrapMap = new WeakMap();
            const isGlobal = t => t === W || t === D || t === D.documentElement || t === de || t === D.body;
            const ael = W.EventTarget.prototype.addEventListener;
            const rel = W.EventTarget.prototype.removeEventListener;
            const keyOf = (type, o) => type + ((typeof o === 'boolean' ? o : !!(o && o.capture)) ? 'c' : 'b');
            const wrapFn = fn => function (ev) { if (isolate(ev)) return; gDepth++; try { return fn.apply(this, arguments); } finally { gDepth--; markHijack(); } };
            W.EventTarget.prototype.addEventListener = function (type, fn, o) {
                if (GT[type] && fn && isGlobal(this)) {
                    try {
                        let m = wrapMap.get(fn);
                        if (!m) { m = new Map(); wrapMap.set(fn, m); }
                        const k = keyOf(type, o);
                        let w = m.get(k);
                        if (!w) {
                            w = typeof fn === 'function' ? wrapFn(fn) : { handleEvent: wrapFn(fn.handleEvent.bind(fn)) };
                            m.set(k, w);
                        }
                        return ael.call(this, type, w, o);
                    } catch (x) {}
                }
                return ael.apply(this, arguments);
            };
            W.EventTarget.prototype.removeEventListener = function (type, fn, o) {
                if (GT[type] && fn && isGlobal(this)) {
                    const m = wrapMap.get(fn), w = m && m.get(keyOf(type, o));
                    if (w) return rel.call(this, type, w, o);
                }
                return rel.apply(this, arguments);
            };
        } catch (e) {}

        const blockScript = n => {
            try {
                const r = rules();
                if (!r || !r.on || !n || n.tagName !== 'SCRIPT') return;
                const s = n.getAttribute('src');
                if (s) { if (badRes(s)) n.type = 'javascript/blocked'; return; }
                const t = n.textContent || '';
                if (t.length < 400000 && AD_SIG.test(t)) n.type = 'javascript/blocked';
            } catch (e) {}
        };
        const vetNode = n => {
            try {
                if (!n) return n;
                if (n.nodeType === 1 && n.tagName === 'SCRIPT') blockScript(n);
                else if ((n.nodeType === 1 || n.nodeType === 11) && n.querySelectorAll) n.querySelectorAll('script').forEach(blockScript);
            } catch (e) {}
            return n;
        };
        try {
            const fixWin = w => {
                try { if (w && !w.__gdarO) { w.__gdarO = 1; Object.defineProperty(w, 'open', { configurable: false, get: () => guardedOpen, set: () => {} }); } } catch (e) {}
                return w;
            };
            const IP = W.HTMLIFrameElement.prototype;
            defGet(IP, 'contentWindow', g => function () { return fixWin(g.call(this)); });
            defGet(IP, 'contentDocument', g => function () { const d = g.call(this); try { if (d) fixWin(d.defaultView); } catch (e) {} return d; });
            function defGet(P, p, wrap) {
                const d = Object.getOwnPropertyDescriptor(P, p);
                if (d && d.get) Object.defineProperty(P, p, { configurable: true, enumerable: d.enumerable, get: wrap(d.get) });
            }
        } catch (e) {}

        try {
            const q = [];
            q.push = function () { return 0; };
            const descriptor = Object.getOwnPropertyDescriptor(W, 'adsbygoogle');
            let value = W.adsbygoogle;
            Object.defineProperty(W, 'adsbygoogle', {
                configurable: true,
                get: function () {
                    const r = rules();
                    if (r && r.on) return q;
                    return descriptor && descriptor.get ? descriptor.get.call(W) : value;
                },
                set: function (next) {
                    const r = rules();
                    if (r && r.on) return;
                    if (descriptor && descriptor.set) descriptor.set.call(W, next);
                    else value = next;
                }
            });
        } catch (e) {}

        const rc = W.Node.prototype.removeChild;
        W.Node.prototype.removeChild = function (c) { if (c && c.parentNode !== this) return c; return rc.apply(this, arguments); };
        const ib = W.Node.prototype.insertBefore;
        W.Node.prototype.insertBefore = function (n, r) {
            vetNode(n);
            if (r && r.parentNode !== this) return ib.call(this, n, null);
            return ib.apply(this, arguments);
        };
        const apc = W.Node.prototype.appendChild;
        W.Node.prototype.appendChild = function (n) { vetNode(n); return apc.apply(this, arguments); };
        ['append', 'prepend'].forEach(k => {
            const o = W.Element.prototype[k];
            if (o) W.Element.prototype[k] = function () { [].forEach.call(arguments, vetNode); return o.apply(this, arguments); };
        });

        if (de && MARK_PW) de.setAttribute('data-gdar-pw', '1');
    }

    try {
        if (window.self === window.top && !window.frameElement && location.protocol !== 'about:') {
            pageShield(window, null, true);
        }
    } catch (e) {}
})();
