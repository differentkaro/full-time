// content.js - V3.0 Advanced Detection
(function () {
if (window.__ifxContentLoaded) return; // already injected
window.__ifxContentLoaded = true;

function getCookies() {
    // We can't reach cookies from here if they are HttpOnly, but background can.
    return document.cookie;
}

function isPlayerSrc(src, iframe) {
    return src.includes('.shop') || src.includes('.xyz') || src.includes('live.html') ||
        src.includes('_pa=') || (iframe && iframe.id === 'iframe-el-id');
}

// Collect iframes from a root, recursing into open shadow roots.
function collectIframes(root, out = []) {
    root.querySelectorAll('iframe').forEach(f => out.push(f));
    root.querySelectorAll('*').forEach(el => {
        if (el.shadowRoot) collectIframes(el.shadowRoot, out);
    });
    return out;
}

function scanForStreams() {
    const findings = [];
    
    // 1. Iframe check (light DOM + open shadow roots, src or data-src)
    collectIframes(document).forEach(iframe => {
        const src = iframe.src || iframe.getAttribute('data-src') || '';
        if (src && isPlayerSrc(src, iframe)) {
            findings.push({
                src,
                type: 'iframe',
                origin: window.location.origin
            });
        }
    });

    // 2. Scan internal scripts for URLs
    document.querySelectorAll('script:not([src])').forEach(script => {
        const text = script.textContent;
        // Look for common stream patterns in strings
        const hlsMatch = text.match(/https?:\/\/[^"']+\.m3u8/i);
        const playerMatch = text.match(/https?:\/\/[^"']+\/live\.html[^"']+/i);
        
        if (playerMatch) {
            findings.push({
                src: playerMatch[0],
                type: 'script-extracted',
                origin: window.location.origin
            });
        }
    });

    if (findings.length > 0 && chrome.runtime?.id) {
        // Cycle 42: Ranking & De-duplication
        const sorted = findings.sort((a, b) => {
            const score = (url) => (url.includes('.m3u8') ? 10 : 0) + (url.includes('live.html') ? 5 : 0);
            return score(b.src) - score(a.src);
        });

        // Cycle 89: Silent Resolver Signal
        // If we found a high-quality stream, signal the background silent resolver
        const topStream = sorted[0];
        if (topStream.src.includes('live.html') || topStream.src.includes('.m3u8')) {
            chrome.runtime.sendMessage({
                type: 'IFRAME_DETECTED',
                src: topStream.src
            }).catch(() => {});
        }

        chrome.runtime.sendMessage({
            type: 'STREAMS_DETECTED',
            streams: sorted,
            cookies: getCookies()
        }).catch(() => {
            console.log("Cycle 38: Context invalidated, message suppressed.");
        });
    }
}

// 3. Listen for postMessage (Advanced detection)
window.addEventListener('message', (event) => {
    const data = event.data;
    if (typeof data === 'string' && data.includes('http')) {
        // Potential stream URL sent via postMessage
        const urlMatch = data.match(/https?:\/\/[^"'\s]+/);
        if (urlMatch && (urlMatch[0].includes('mp4') || urlMatch[0].includes('m3u8') || urlMatch[0].includes('live.html'))) {
            chrome.runtime.sendMessage({
                type: 'POSTMESSAGE_STREAM',
                src: urlMatch[0],
                origin: window.location.origin
            });
        }
    }
});

// Cycle 15: Sniff events from bypass.js
window.addEventListener('IFRAME_EXTRACTOR_URL_DETECTED', (event) => {
    const data = event.detail;
    if (typeof data === 'string' && (data.includes('http') || data.includes('m3u8'))) {
        chrome.runtime.sendMessage({
            type: 'ELITE_URL_DETECTED',
            src: data,
            origin: window.location.origin
        });
    }
});

scanForStreams();
setInterval(scanForStreams, 10000);

// Debounced observer for dynamically created iframes (src may be set late)
let scanTimer = null;
const domObserver = new MutationObserver(() => {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanForStreams, 300);
});
domObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'data-src']
});

// Injection
if (window.top !== window.self) {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('bypass.js');
    (document.head || document.documentElement).appendChild(s);
    s.onload = () => s.remove();
}

// Popup listener
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GET_IFRAMES') {
        scanForStreams(); // Refresh before responding
        sendResponse({
            streams: collectIframes(document).map(i => ({ src: i.src, id: i.id })),
            origin: window.location.origin
        });
    }
});
})();
