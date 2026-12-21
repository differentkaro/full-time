// sidepanel.js - Side panel controller (no inline scripts; all API text via textContent)
const FALLBACK_LOGO = 'https://cfcdn.aifvfjuf56juh.cfd/zqwin007/Image/team/images/default.png';
const REFRESH_MS = 60000;
const $ = (id) => document.getElementById(id);

const state = { matches: [], filter: 'all', query: '', loading: false, error: null, site: null, collapsed: new Set(), lastFetch: 0 };

/** http://zq.win007.com logos are blocked as mixed content; route via HTTPS CDN proxy. */
function proxyLogoUrl(url) {
    if (!url) return null;
    if (url.startsWith('http://zq.win007.com/')) {
        return url.replace('http://zq.win007.com/', 'https://cfcdn.aifvfjuf56juh.cfd/zqwin007/');
    }
    if (url.startsWith('http://')) return url.replace('http://', 'https://');
    return url;
}

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
}

const isLive = (m) => m.state >= 1 && m.state <= 3;
const isUpcoming = (m) => m.state === 0;
const isFinished = (m) => m.state === -1;
const FT_NAME = 'Earlier today';
const FT_WINDOW_MS = 24 * 3600 * 1000;

function parseTime(m) {
    const t = m.matchTime_t;
    if (t === undefined || t === null || t === '') return null;
    let d;
    if (typeof t === 'number' || /^\d+$/.test(String(t))) {
        const n = Number(t);
        d = new Date(n < 1e12 ? n * 1000 : n);
    } else {
        d = new Date(String(t).replace(' ', 'T'));
    }
    return isNaN(d.getTime()) ? null : d;
}

function formatKickoff(d) {
    const now = new Date();
    const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const dayStart = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((dayStart(d) - dayStart(now)) / 86400000);
    if (diff === 0) return { day: 'Today', hm };
    if (diff === 1) return { day: 'Tomorrow', hm };
    if (diff === -1) return { day: 'Yesterday', hm };
    return { day: d.toLocaleDateString([], { month: 'short', day: 'numeric' }), hm };
}

function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function teamEl(name, logoUrl) {
    const t = el('div', 'team');
    const src = proxyLogoUrl(logoUrl);
    const makeAvatar = () => el('div', 'avatar', initials(name));
    let visual;
    if (src) {
        visual = el('img', 'logo');
        visual.alt = '';
        visual.loading = 'lazy';
        visual.referrerPolicy = 'no-referrer';
        visual.addEventListener('error', () => {
            if (visual.parentNode) visual.replaceWith(makeAvatar());
        }, { once: true });
        visual.src = src;
    } else {
        visual = makeAvatar();
    }
    t.append(visual, el('div', 'team-name', name || 'TBD'));
    return t;
}

function showToast(msg, type) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('error', type !== 'success');
    t.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { t.hidden = true; }, 4500);
}

async function watch(match, btn) {
    if (btn.disabled) return;
    const label = btn.querySelector('.label');
    const prev = label.textContent;
    btn.disabled = true;
    btn.classList.add('loading');
    label.textContent = 'Loading\u2026';
    try {
        const res = await chrome.runtime.sendMessage({ type: 'PLAY_MATCH', match });
        if (!res || !res.success) throw new Error((res && res.error) || 'Could not start stream');
    } catch (e) {
        showToast('Failed to open stream: ' + (e && e.message ? e.message : 'unknown error'));
    } finally {
        btn.disabled = false;
        btn.classList.remove('loading');
        label.textContent = prev;
    }
}

const PHASE = { 1: '1H', 2: 'HT', 3: '2H' };

function rowEl(m) {
    const live = isLive(m);
    const fin = isFinished(m);
    const d = parseTime(m);
    const row = el('article', 'row' + (live ? ' is-live' : '') + (fin ? ' is-ft' : ''));
    const main = el('div', 'row-main');
    const meta = el('div', 'meta');
    if (live) {
        meta.append(el('span', 'hl', 'LIVE ' + (PHASE[m.state] || '')));
    } else if (fin) {
        meta.textContent = 'FT';
    } else if (d) {
        meta.textContent = formatKickoff(d).day;
    } else {
        meta.textContent = 'TBD';
    }
    const teams = el('div', 'teams');
    teams.append(teamEl(m.homeName, m.homeLogoUrl), teamEl(m.awayName, m.awayLogoUrl));

    const btn = el('button', 'watch');
    btn.type = 'button';
    btn.append(el('span', 'label', 'Watch'));
    btn.setAttribute('aria-label', `Watch ${m.homeName || ''} vs ${m.awayName || ''}`);
    if ('hasChannel' in m && !m.hasChannel) btn.title = 'No channel flag from API (stream may still be available)';
    btn.addEventListener('click', () => watch(m, btn));
    main.append(meta, teams);
    if (!fin) main.append(btn);

    const side = el('div', 'row-side');
    if (live || fin) {
        const sc = el('div', 'score');
        sc.setAttribute('aria-label', `Score ${m.homeScore ?? 0} to ${m.awayScore ?? 0}`);
        const hs = m.homeScore ?? 0, as = m.awayScore ?? 0;
        if (String(hs).length > 1 || String(as).length > 1) sc.classList.add('wide');
        sc.append(el('span', '', hs), el('span', 'sep', '-'), el('span', '', as));
        side.append(sc);
    } else {
        side.append(el('div', 'kick', d ? formatKickoff(d).hm : 'TBD'));
    }
    row.append(main, side);
    return row;
}

function filtered() {
    const q = state.query.trim().toLowerCase();
    return state.matches.filter((m) => {
        if (state.filter === 'live' && !isLive(m)) return false;
        if (state.filter === 'upcoming' && !isUpcoming(m)) return false;
        if (!q) return true;
        return [m.homeName, m.awayName, m.leagueEn].some((s) => String(s || '').toLowerCase().includes(q));
    });
}

function stateBox(icon, title, text, retry, isError) {
    const b = el('div', 'state' + (isError ? ' is-error' : ''));
    b.append(el('h2', '', title), el('p', '', text));
    if (retry) {
        const r = el('button', 'btn', 'Retry');
        r.type = 'button';
        r.addEventListener('click', () => refresh(true));
        b.append(r);
    }
    return b;
}

function render() {
    const list = $('list');
    list.replaceChildren();
    const base = state.matches;
    $('cAll').textContent = base.length;
    $('cLive').textContent = base.filter(isLive).length;
    $('cUp').textContent = base.filter(isUpcoming).length;
    const liveN = base.filter(isLive).length;
    $('liveCount').textContent = `${liveN} ON`;
    $('livePill').classList.toggle('none', liveN === 0);
    document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.filter === state.filter)));
    $('footer').hidden = !state.site;
    $('siteLabel').textContent = state.site ? `CONNECTED \u2014 ${state.site}` : '';

    if (state.loading && base.length === 0) {
        for (let i = 0; i < 4; i++) list.append(el('div', 'skeleton'));
        return;
    }
    if (state.error && base.length === 0) {
        list.append(stateBox('!', 'Offline', state.error, true, true));
        return;
    }
    const items = filtered();
    const active = items.filter((m) => !isFinished(m));
    const done = items.filter(isFinished);
    const hasActive = base.some((m) => !isFinished(m));
    if (items.length === 0) {
        const searching = state.query.trim();
        list.append(stateBox('o', searching ? 'No results' : 'No matches',
            searching ? 'Try a different team or league.' : 'Check back soon or refresh.', !searching));
        return;
    }
    const flagEl = (league) => {
        const code = typeof window.flagFor === 'function' ? window.flagFor(league) : null;
        if (!code) return el('span', 'flag-none');
        const img = document.createElement('img');
        img.className = 'flag';
        img.src = 'flags/' + code + '.svg';
        img.alt = '';
        img.width = 18;
        img.height = 12;
        return img;
    };
    const addSection = (name, ms, cls) => {
        const sec = el('section', 'league' + (cls ? ' ' + cls : '') + (state.collapsed.has(name) ? ' collapsed' : ''));
        const head = el('button', 'league-head');
        head.type = 'button';
        head.setAttribute('aria-expanded', String(!state.collapsed.has(name)));
        head.innerHTML = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
        if (!cls) head.append(flagEl(name));
        head.append(el('span', 'name', name), el('span', 'count', ms.length));
        head.addEventListener('click', () => {
            if (state.collapsed.has(name)) state.collapsed.delete(name); else state.collapsed.add(name);
            sec.classList.toggle('collapsed');
            head.setAttribute('aria-expanded', String(!state.collapsed.has(name)));
        });
        const cards = el('div', 'rows');
        ms.forEach((m) => cards.append(rowEl(m)));
        sec.append(head, cards);
        list.append(sec);
    };
    const groups = new Map();
    active.forEach((m) => {
        const k = m.leagueEn || 'Other';
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(m);
    });
    if (!hasActive && !state.query.trim() && done.length) {
        const n = el('div', 'notice');
        n.append(el('strong', '', 'Nothing live right now'), el('span', '', 'Check back closer to kick-off.'));
        list.append(n);
    }
    groups.forEach((ms, name) => addSection(name, ms));
    if (done.length) {
        if (!state.ftInit) {
            state.ftInit = true;
            if (hasActive) state.collapsed.add(FT_NAME);
        }
        addSection(FT_NAME, done, 'ft');
    }
}

async function refresh(showSkeleton) {
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    $('refreshBtn').classList.add('spinning');
    if (showSkeleton && state.matches.length === 0) render();
    try {
        const res = await chrome.runtime.sendMessage({ type: 'GET_MATCH_LIST' });
        if (res && res.success) {
            // States 0-3 only: 0 upcoming, 1-3 live/ongoing
            const now = Date.now();
            state.matches = (res.matches || []).filter((m) => {
                if (m.state >= 0 && m.state <= 3) return true;
                if (m.state !== -1) return false;
                const d = parseTime(m);
                return !d || (now - d.getTime() <= FT_WINDOW_MS && d.getTime() <= now + 3600000);
            });
            state.site = res.site || null;
        } else {
            state.error = (res && res.error) || 'The match list came back empty.';
        }
    } catch (e) {
        state.error = 'Failed to connect to the extension background.';
    }
    state.loading = false;
    state.lastFetch = Date.now();
    $('refreshBtn').classList.remove('spinning');
    if (state.error && state.matches.length) showToast(state.error);
    render();
}

function persist() {
    chrome.storage.local.set({ panelFilter: state.filter, panelSearch: state.query }).catch(() => {});
}

function maybeRefresh() {
    if (document.visibilityState === 'visible' && Date.now() - state.lastFetch > 5000) refresh(false);
}

async function init() {
    try {
        const s = await chrome.storage.local.get(['panelFilter', 'panelSearch']);
        if (['all', 'live', 'upcoming'].includes(s.panelFilter)) state.filter = s.panelFilter;
        if (typeof s.panelSearch === 'string') { state.query = s.panelSearch; $('search').value = s.panelSearch; }
    } catch (e) { /* defaults */ }

    document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
        state.filter = t.dataset.filter; persist(); render();
    }));
    let deb;
    $('search').addEventListener('input', (e) => {
        clearTimeout(deb);
        deb = setTimeout(() => { state.query = e.target.value; persist(); render(); }, 200);
    });
    $('refreshBtn').addEventListener('click', () => refresh(true));
    document.addEventListener('visibilitychange', maybeRefresh);
    window.addEventListener('focus', maybeRefresh);
    setInterval(() => { if (document.visibilityState === 'visible') refresh(false); }, REFRESH_MS);

    refresh(true);
}

document.addEventListener('DOMContentLoaded', init);
