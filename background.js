// background.js V9.2 Absolute Shield (Cycles 61-65)

let ruleIdCounter = 3000;

// ---------------------------------------------------------------------------
// SITE_CONFIG: one entry per white-label mirror (keyed by registrable domain).
//   d          - value of the `d=` query param sent to the list API
//   detailHost - host that serves /football/{id}-{teamLink}.html detail pages
// To add a mirror: add an entry here and its host to manifest host_permissions.
// No auto-discovery: unknown domains use DEFAULT_SITE_KEY (see resolveSite).
// ---------------------------------------------------------------------------
const SITE_CONFIG = {
    'livesports088.is':  { d: 'afr.livesports088.is',  detailHost: 'www.808ball16.com' },
    '808ball16.com':     { d: 'afr.808ball16.com',     detailHost: 'www.808ball16.com' },
    // NOTE: mirrors rotate; 808ball12.com was retired (redirects to ads), so these
    // entries now use www.808ball16.com for detail pages. detailHost may need updating again.
    'livesports077.com': { d: 'afr.livesports077.com', detailHost: 'www.808ball16.com' },
    '808ball12.com':     { d: 'afr.livesports077.com', detailHost: 'www.808ball16.com' }
};
const DEFAULT_SITE_KEY = 'livesports077.com';

// Allowlists derived only from the static config / known player infrastructure.
const ALLOWED_DETAIL_HOSTS = new Set(Object.values(SITE_CONFIG).map(c => c.detailHost.toLowerCase()));
const ALLOWED_D_VALUES = new Set(Object.values(SITE_CONFIG).map(c => c.d));
const PLAYER_DOMAINS = ['playaindg12.xyz', 'aifvfjuf56juh.cfd'];
// Player hosts on rotating domains are accepted by TLD (matches the 403 listener patterns).
const PLAYER_TLDS = ['.shop', '.xyz', '.cfd', '.stream', '.live'];

function isAllowedPlayerSrc(src) {
    try {
        const u = new URL(src);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
        const h = u.hostname.toLowerCase();
        return PLAYER_DOMAINS.some(d => h === d || h.endsWith('.' + d)) ||
               PLAYER_TLDS.some(t => h.endsWith(t));
    } catch (e) { return false; }
}

// Returns a detail host guaranteed to be in the allowlist.
function safeDetailHost(host) {
    const h = typeof host === 'string' ? host.toLowerCase() : '';
    return ALLOWED_DETAIL_HOSTS.has(h) ? h : siteFromKey(DEFAULT_SITE_KEY).detailHost;
}

// Approximation of the registrable domain (handles co.uk-style suffixes).
function registrableDomain(hostname) {
    const parts = hostname.toLowerCase().split('.').filter(Boolean);
    if (parts.length <= 2) return parts.join('.');
    const tld = parts[parts.length - 1];
    const sld = parts[parts.length - 2];
    const take = (tld.length === 2 && ['co', 'com', 'org', 'net', 'gov', 'ac'].includes(sld)) ? 3 : 2;
    return parts.slice(-take).join('.');
}

// Registrable domains of every allowed site (detail hosts + site keys).
const ALLOWED_SITE_DOMAINS = [...new Set([
    ...Object.keys(SITE_CONFIG),
    ...Object.values(SITE_CONFIG).map(c => c.detailHost)
].map(registrableDomain))];

// Known ad redirect hosts (blocked only inside extension-owned tabs).
const AD_HOSTS = ['l2kimi.com'];

// Session DNR rule-id ranges (3000+ is reserved for player rules and is purged by handleOpenPlayer).
const NAV_LOCK_BASE = 2000;   // 2000-2499: detail-tab main_frame navigation lock
const AD_BLOCK_BASE = 2500;   // 2500-2999: detail-tab ad host block
let navRuleSeq = 0;

// Tabs owned by the extension (detail + player): popups they spawn are closed.
const guardedTabs = new Set();

chrome.tabs.onCreated.addListener((tab) => {
    if (tab.openerTabId !== undefined && guardedTabs.has(tab.openerTabId)) {
        chrome.tabs.remove(tab.id).catch(() => {});
    }
});
if (chrome.webNavigation && chrome.webNavigation.onCreatedNavigationTarget) {
    chrome.webNavigation.onCreatedNavigationTarget.addListener((details) => {
        if (guardedTabs.has(details.sourceTabId)) {
            chrome.tabs.remove(details.tabId).catch(() => {});
        }
    });
}
chrome.tabs.onRemoved.addListener((tabId) => { guardedTabs.delete(tabId); });

function siteFromKey(key) {
    const c = SITE_CONFIG[key];
    return { key, d: c.d, detailHost: c.detailHost };
}

// Resolve which site the list/detail requests should target, based on the active tab.
async function resolveSite() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (tab && tab.url && /^https?:/i.test(tab.url)) {
            const host = new URL(tab.url).hostname;
            const key = registrableDomain(host);
            if (SITE_CONFIG[key]) return siteFromKey(key);
        }
    } catch (e) { /* fall through to default */ }
    return siteFromKey(DEFAULT_SITE_KEY);
}

function detailOriginFor(site) {
    return `https://${safeDetailHost(site.detailHost)}`;
}

// Cycle 11: WebRTC IP Leak Protection intentionally removed.
// Setting 'disable_non_proxied_udp' blocked UDP-based WebRTC calls,
// which caused Google Meet and similar apps to report no mic/speaker found.
// Request-header DNR rules already handle the anonymisation we need.

// Cycle 125: AGGRESSIVE GLOBAL CDN SHIELD
async function setupGlobalRules(detailOrigin) {
    // Only allowlisted detail origins may feed the Referer/Origin rule
    let host = '';
    try { host = new URL(detailOrigin).hostname; } catch (e) {}
    detailOrigin = `https://${safeDetailHost(host)}`;
    const rules = [
        {
            id: 100,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                requestHeaders: [
                    { header: 'Referer', operation: 'set', value: detailOrigin + '/' },
                    { header: 'Origin', operation: 'set', value: detailOrigin },
                    { header: 'Sec-Fetch-Site', operation: 'set', value: 'same-origin' }
                ]
            },
            condition: {
                urlFilter: "*://*aifvfjuf56juh.cfd/*",
                resourceTypes: ["xmlhttprequest", "image", "other"]
            }
        },
        {
            id: 101,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                responseHeaders: [
                    { header: 'Access-Control-Allow-Origin', operation: 'set', value: '*' },
                    { header: 'Content-Security-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Resource-Policy', operation: 'set', value: 'cross-origin' }
                ]
            },
            condition: {
                urlFilter: "*://*aifvfjuf56juh.cfd/*",
                resourceTypes: ["xmlhttprequest", "image", "other"]
            }
        }
    ];
    await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [100, 101],
        addRules: rules
    });
}
setupGlobalRules();

function enableSidePanelOnActionClick() {
    try {
        chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(e => console.warn('sidePanel behavior failed', e));
    } catch (e) { console.warn('sidePanel unavailable', e); }
}
enableSidePanelOnActionClick();
chrome.runtime.onInstalled.addListener(enableSidePanelOnActionClick);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'OPEN_PLAYER') {
        const { src, origin } = message;
        if (isAllowedPlayerSrc(src)) handleOpenPlayer(src, origin).catch(() => {});
    } else if (message.type === 'CHECK_DNR_READY') {
        // Cycle 27 Handshake
        chrome.declarativeNetRequest.getSessionRules().then(rules => {
            const isReady = rules.some(r => r.id >= 3000);
            sendResponse({ ready: isReady });
        }).catch(() => sendResponse({ ready: false }));
        return true; 
    } else if (message.type === 'GET_MATCH_LIST') {
        fetchMatchList().then(sendResponse, (e) => sendResponse({ success: false, error: String(e && e.message || e) }));
        return true;
    } else if (message.type === 'PLAY_MATCH') {
        handlePlayMatch(message.match).then(sendResponse, (e) => sendResponse({ success: false, error: String(e && e.message || e) }));
        return true;
    }
});

async function fetchMatchList() {
    try {
        const site = await resolveSite();
        // Point the static CDN Referer/Origin rule at this site's detail-page origin
        await setupGlobalRules(detailOriginFor(site)).catch(() => {});
        const dParam = encodeURIComponent(ALLOWED_D_VALUES.has(site.d) ? site.d : siteFromKey(DEFAULT_SITE_KEY).d);
        const timestamp = Date.now();
        
        // Fetch all feeds in parallel; matchList endpoint is retired (404)
        const urls = [
            `https://dapiab.aifvfjuf56juh.cfd/api/merge/schedules?d=${dParam}&_t=${timestamp}`,
            `https://cfapi.aifvfjuf56juh.cfd/api/getFocusMatch?category=-1&_t=${timestamp}`
        ];

        const results = await Promise.all(urls.map(async (url) => {
            try {
                const r = await fetch(url);
                if (!r.ok) return null;
                const res = await r.json();
                const list = Array.isArray(res) ? res : (res && (res.matchList || res.data?.matchList)) || [];
                return Array.isArray(list) ? list : [];
            } catch (e) {
                return null;
            }
        }));

        if (results.every(r => r === null)) {
            return { success: false, error: "Couldn't reach the match feed. Try again." };
        }

        // Merge and de-duplicate
        const matchMap = new Map();
        results.forEach(list => {
            (list || []).forEach(m => {
                if (!m || matchMap.has(m.matchId)) return;
                matchMap.set(m.matchId, { ...m, leagueEn: m.leagueEn || m.leagueName, _detailHost: site.detailHost });
            });
        });

        const finalMatches = Array.from(matchMap.values());
        return { success: true, matches: finalMatches, site: site.detailHost };
    } catch (e) {
        console.error("Match Fetch Failed:", e);
        return { success: false, error: e.message };
    }
}

async function handlePlayMatch(match) {
    try {
        const detailHost = safeDetailHost(match && match._detailHost);
        const detailUrl = `https://${detailHost}/football/${match.matchId}-${match.teamLink}.html`;
        await setupGlobalRules(`https://${detailHost}`).catch(() => {});
        
        // Cycle 88: SILENT RESOLVER. Create blank first so tab-scoped rules exist before any network load.
        const tab = await chrome.tabs.create({ url: 'about:blank', active: true });
        guardedTabs.add(tab.id);
        const seq = navRuleSeq++ % 500;
        const lockRuleId = NAV_LOCK_BASE + seq;
        const adRuleId = AD_BLOCK_BASE + seq;
        const removeNavRules = () => chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [lockRuleId, adRuleId] }).catch(() => {});
        try {
            await chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: [lockRuleId, adRuleId],
                addRules: [
                    {
                        id: lockRuleId,
                        priority: 10,
                        action: { type: 'block' },
                        condition: {
                            tabIds: [tab.id],
                            resourceTypes: ['main_frame'],
                            excludedRequestDomains: ALLOWED_SITE_DOMAINS
                        }
                    },
                    {
                        id: adRuleId,
                        priority: 10,
                        action: { type: 'block' },
                        condition: {
                            tabIds: [tab.id],
                            requestDomains: AD_HOSTS,
                            resourceTypes: ['main_frame', 'sub_frame', 'script']
                        }
                    }
                ]
            });
            await chrome.tabs.update(tab.id, { url: detailUrl });
        } catch (e) {
            await removeNavRules();
            chrome.tabs.remove(tab.id).catch(() => {});
            return { success: false, error: 'Could not lock detail tab: ' + e.message };
        }

        // Cycle 150: ON-DEMAND INJECTION
        const injectTools = (tabId) => {
            // Detection Scripts
            chrome.scripting.executeScript({
                target: { tabId: tabId, allFrames: true },
                files: ['content.js']
            }).catch(() => {});
            
            chrome.scripting.executeScript({
                target: { tabId: tabId, allFrames: true },
                files: ['bypass.js'],
                world: 'MAIN'
            }).catch(() => {});

            // Loading Overlay
            chrome.scripting.executeScript({
                target: { tabId: tabId },
                func: () => {
                    if (document.getElementById('extractor-overlay')) return;
                    const overlay = document.createElement('div');
                    overlay.id = 'extractor-overlay';
                    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.85);z-index:2147483647;display:flex;flex-direction:column;justify-content:center;align-items:center;color:white;font-family:system-ui,sans-serif;pointer-events:all;backdrop-filter:blur(5px);';
                    overlay.innerHTML = `
                        <div style="width:50px;height:50px;border:5px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin 1s linear infinite;margin-bottom:20px;"></div>
                        <h2 style="margin:0;font-size:24px;">Stream is loading...</h2>
                        <p style="margin-top:10px;color:#ccc;">Please do not interact with the page.</p>
                        <style>@keyframes spin { 100% { transform: rotate(360deg); } } body { overflow: hidden !important; }</style>
                    `;
                    document.documentElement.appendChild(overlay);
                }
            }).catch(() => {});
        };

        // Try injecting immediately
        injectTools(tab.id);

        const overlayListener = (tabId, changeInfo) => {
            if (tabId === tab.id && (changeInfo.status === 'loading' || changeInfo.status === 'complete')) {
                injectTools(tabId);
            }
        };
        chrome.tabs.onUpdated.addListener(overlayListener);
        
        return new Promise((resolve) => {
            let isResolved = false;
            let timeoutId = null;
            let blockedRetries = 0;
            const errorListener = (details) => {
                if (details.tabId !== tab.id || details.frameId !== 0) return;
                if (details.error !== 'net::ERR_BLOCKED_BY_CLIENT') return;
                if (isResolved || blockedRetries >= 2) return;
                blockedRetries++;
                chrome.tabs.update(tab.id, { url: detailUrl }).catch(() => {});
            };
            chrome.webNavigation.onErrorOccurred.addListener(errorListener);
            const cleanup = () => {
                clearTimeout(timeoutId);
                chrome.webNavigation.onErrorOccurred.removeListener(errorListener);
                removeNavRules();
                chrome.runtime.onMessage.removeListener(listener);
                chrome.tabs.onUpdated.removeListener(overlayListener);
                chrome.tabs.onRemoved.removeListener(removedListener);
            };
            const finish = (result, closeTab) => {
                if (isResolved) return;
                isResolved = true;
                cleanup();
                if (closeTab) chrome.tabs.remove(tab.id).catch(() => {});
                resolve(result);
            };

            // Non-async: never answers messages itself (no sendResponse), so it cannot win the response race.
            const listener = (message, sender) => {
                if (isResolved) return false;
                if (sender.tab && sender.tab.id === tab.id && message && message.type === 'IFRAME_DETECTED') {
                    isResolved = true;
                    cleanup();

                    if (!isAllowedPlayerSrc(message.src)) {
                        chrome.tabs.remove(tab.id).catch(() => {});
                        resolve({ success: false, error: 'Player source not on a known player domain' });
                        return false;
                    }
                    // Open player first, then cleanup
                    handleOpenPlayer(message.src, detailUrl)
                        .then(() => chrome.tabs.remove(tab.id).catch(() => {}))
                        .then(() => resolve({ success: true }))
                        .catch((err) => {
                            console.error("Critical: Player launch failed", err);
                            chrome.tabs.remove(tab.id).catch(() => {});
                            resolve({ success: false, error: err.message });
                        });
                }
                return false;
            };
            const removedListener = (tabId) => {
                if (tabId === tab.id) finish({ success: false, error: 'Tab closed before extraction' }, false);
            };

            timeoutId = setTimeout(() => finish({ success: false, error: 'Extraction timed out' }, true), 20000);
            chrome.runtime.onMessage.addListener(listener);
            chrome.tabs.onRemoved.addListener(removedListener);
        });
    } catch (e) {
        return { success: false, error: e.message };
    }
}

async function handleOpenPlayer(src, origin) {
    if (!isAllowedPlayerSrc(src)) throw new Error('Player source not on a known player domain');
    // Referer/Origin may only be an allowlisted detail origin
    let originHost = '';
    try { originHost = new URL(origin).hostname; } catch (e) {}
    if (!ALLOWED_DETAIL_HOSTS.has(originHost.toLowerCase())) {
        origin = `https://${safeDetailHost(originHost)}/`;
    }
    const mainRuleId = ruleIdCounter++;
    const responseRuleId = ruleIdCounter++;
    
    const searchParams = new URLSearchParams();
    searchParams.set('src', src);
    searchParams.set('origin', origin);
    
    const playerUrl = chrome.runtime.getURL(`player.html?${searchParams.toString()}`);
    const tab = await chrome.tabs.create({ url: playerUrl, active: true });
    const tabId = tab.id;
    guardedTabs.add(tabId);

    const urlObj = new URL(src);
    let originOnly = origin;
    try { originOnly = new URL(origin).origin; } catch (e) {}
    const domainPattern = `${urlObj.protocol}//${urlObj.hostname}/*`;

    // Cycle 39: Dynamic Cookie Forwarding
    let cookieString = "";
    try {
        const cookies = await chrome.cookies.getAll({ url: src });
        cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    } catch (e) {
        console.warn("Cycle 39: Could not fetch cookies for DNR relay.");
    }

    // RULES V7.0 (Surgically Scoped)
    const rules = [
        {
            id: mainRuleId,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                requestHeaders: [
                    { header: 'Referer', operation: 'set', value: origin },
                    { header: 'Origin', operation: 'set', value: originOnly },
                    { header: 'X-Requested-With', operation: 'set', value: 'XMLHttpRequest' },
                    { header: 'Sec-CH-UA', operation: 'set', value: '"Chromium";v="130", "Google Chrome";v="130", "Not?A_Brand";v="99"' },
                    { header: 'Sec-CH-UA-Mobile', operation: 'set', value: '?0' },
                    { header: 'Sec-CH-UA-Platform', operation: 'set', value: '"macOS"' },
                    { header: 'X-CSRF-Token', operation: 'remove' },
                    { header: 'X-Auth-Token', operation: 'remove' },
                    { header: 'X-Forwarded-For', operation: 'remove' },
                    { header: 'Via', operation: 'remove' },
                    { header: 'Sec-Fetch-Site', operation: 'set', value: 'same-origin' },
                    { header: 'Sec-Fetch-Mode', operation: 'set', value: 'navigate' },
                    { header: 'Sec-Fetch-Dest', operation: 'set', value: 'iframe' },
                    { header: 'Upgrade-Insecure-Requests', operation: 'remove' },
                    ...(cookieString ? [{ header: 'Cookie', operation: 'set', value: cookieString }] : [])
                ]
            },
            condition: {
                tabIds: [tabId],
                resourceTypes: ['main_frame', 'sub_frame', 'xmlhttprequest', 'media', 'script', 'stylesheet', 'other', 'websocket']
            }
        },
        {
            id: ruleIdCounter++,
            priority: 2, 
            action: {
                type: 'modifyHeaders',
                requestHeaders: [
                    { header: 'Referer', operation: 'set', value: src },
                    { header: 'Origin', operation: 'set', value: urlObj.origin },
                    { header: 'Sec-Fetch-Site', operation: 'set', value: 'same-origin' }
                ]
            },
            condition: {
                tabIds: [tabId],
                resourceTypes: ['xmlhttprequest', 'media', 'other']
            }
        },
        {
            id: responseRuleId,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                responseHeaders: [
                    { header: 'X-Frame-Options', operation: 'remove' },
                    { header: 'Content-Security-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Resource-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Embedder-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Opener-Policy', operation: 'remove' },
                    { header: 'Access-Control-Allow-Origin', operation: 'set', value: '*' },
                    { header: 'Access-Control-Allow-Methods', operation: 'set', value: 'GET, POST, OPTIONS' },
                    { header: 'Vary', operation: 'remove' },
                    { header: 'Referrer-Policy', operation: 'set', value: 'no-referrer-when-downgrade' }
                ]
            },
            condition: {
                tabIds: [tabId], // SURGICAL: Only affect this player tab
                urlFilter: domainPattern,
                resourceTypes: ['sub_frame', 'xmlhttprequest', 'media']
            }
        },
        {
            // Player hosts rotate subdomains; cover the whole player domain + API CDN for this tab only
            id: ruleIdCounter++,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                responseHeaders: [
                    { header: 'X-Frame-Options', operation: 'remove' },
                    { header: 'Content-Security-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Resource-Policy', operation: 'remove' },
                    { header: 'Cross-Origin-Embedder-Policy', operation: 'remove' },
                    { header: 'Access-Control-Allow-Origin', operation: 'set', value: '*' }
                ]
            },
            condition: {
                tabIds: [tabId],
                requestDomains: [...new Set([...PLAYER_DOMAINS, urlObj.hostname])],
                resourceTypes: ['sub_frame', 'xmlhttprequest', 'media']
            }
        }
    ];

    try {
        // Cycle 65: Clear existing extension rules before adding new ones to prevent ID collisions
        const oldRules = await chrome.declarativeNetRequest.getSessionRules();
        const oldIds = oldRules.filter(r => r.id >= 3000).map(r => r.id);
        
        await chrome.declarativeNetRequest.updateSessionRules({
            removeRuleIds: oldIds,
            addRules: rules
        });
        
        // Cycle 5: Verify rules are active before navigating if possible
        const activeRules = await chrome.declarativeNetRequest.getSessionRules();
        const verified = activeRules.some(r => r.id === mainRuleId);
        
        if (verified) {
            console.log(`Cycle 4/5: Robust rules verified for tab ${tabId}.`);
        } else {
            console.warn('Cycle 5: Rule synchronization lag detected. Retrying...');
            // In a real loop, we'd wait/retry. For now, we move on but log the state.
        }
    } catch (err) {
        console.error('Failed to set V3.0 DNR rules:', err);
    }
}

// Cycle 19: Fault Tolerance (403 Detection) - SCOPED
if (chrome.webRequest && chrome.webRequest.onHeadersReceived) {
    chrome.webRequest.onHeadersReceived.addListener(
        (details) => {
            if (details.type === 'sub_frame' && details.statusCode === 403) {
                console.warn(`Cycle 19: Forbidden (403) detected for: ${details.url}`);
                chrome.tabs.sendMessage(details.tabId, {
                    type: 'STREAM_FORBIDDEN',
                    url: details.url
                }).catch(() => {}); // Tab might not be a target
            }
        },
        { 
            urls: [
                "*://*.shop/*", 
                "*://*.xyz/*", 
                "*://*.cfd/*",
                "*://*.stream/*",
                "*://*.live/*",
                "*://*.livesports088.is/*",
                "*://*.808ball16.com/*"
            ] 
        }
    );
}

// Cleanup
chrome.tabs.onRemoved.addListener(async (tabId) => {
    const rules = await chrome.declarativeNetRequest.getSessionRules();
    const toRemove = rules.filter(r => r.condition.tabIds && r.condition.tabIds.includes(tabId)).map(r => r.id);
    if (toRemove.length > 0) {
        await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: toRemove });
    }
});
