// [as] guide
(() => {
    'use strict';

    const $ = (id) => document.getElementById(id);

    // Per-channel accent colour and TVMaze id (for artwork)
    const META = {
        'rick-and-morty':                     { tv: 216,   color: '#8ee04a' },
        'aqua-teen-hunger-force':             { tv: 382,   color: '#ff6a3d' },
        'the-venture-bros':                   { tv: 304,   color: '#f5a524' },
        'off-the-air-smalls':                 { tv: 3971,  color: '#9b8cff' },
        'metalocalypse':                      { tv: 928,   color: '#ff4d52' },
        'primal':                             { tv: 42184, color: '#e8863a' },
        'robot-chicken':                      { tv: 686,   color: '#ffd23f' },
        'samurai-jack':                       { tv: 1603,  color: '#ff6a55' },
        'the-eric-andre-show':                { tv: 3970,  color: '#ff5fa8' },
        'channel-5':                          { tv: null,  color: '#4da3ff' },
        'infomercials':                       { tv: 26853, color: '#ffe45e' },
        'black-jesus':                        { tv: 3155,  color: '#e0b43a' },
        'your-pretty-face-is-going-to-hell':  { tv: 2446,  color: '#b46bff' },
    };

    const BREAKS = ['Commercial break', 'Station break', 'Bump', 'Intermission', 'Pool break'];

    let shows = [];
    let slug = decodeURIComponent((location.hash || '').slice(1));
    let hours = 6;
    let schedule = [];
    let nowEp = null;
    let nextEp = null;
    let apiPoster = '';
    let reloading = false;
    let tuneNext = false;
    const art = {}; // slug -> { poster, eps: { normalizedName: url } }

    // helpers

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    const https = (u) => (u ? String(u).replace(/^http:/, 'https:') : '');
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const color = (s) => (META[s] && META[s].color) || '#f4f4f5';

    const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const fmtDay = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'long' });
    const code = (s, e) => (s && e ? `S${s} E${e}` : '');
    const showName = () => (shows.find((s) => s.slug === slug) || {}).name || '';

    const thumbFor = (ep) => {
        const a = art[slug];
        return (a && a.eps[norm(ep.episodeName)]) || '';
    };

    const thumbHtml = (url) => `<span class="thumb">${url ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async">` : ''}</span>`;

    function applyTheme() {
        document.documentElement.style.setProperty('--accent', color(slug));
    }

    // artwork (TVMaze, straight from the browser)

    async function loadArt(s) {
        const m = META[s];
        if (!m || !m.tv || art[s]) return;
        art[s] = { poster: '', eps: {} };
        try {
            const [info, eps] = await Promise.all([
                fetch(`https://api.tvmaze.com/shows/${m.tv}`).then((r) => r.json()),
                fetch(`https://api.tvmaze.com/shows/${m.tv}/episodes`).then((r) => r.json()),
            ]);
            art[s].poster = https(info.image && (info.image.original || info.image.medium));
            (eps || []).forEach((e) => {
                if (e.image) art[s].eps[norm(e.name)] = https(e.image.medium || e.image.original);
            });
        } catch (e) { /* artwork is optional */ }
        if (s === slug) { renderOnAir(); renderSchedule(); }
    }

    // channels

    async function loadShows() {
        try {
            const r = await fetch('/api/shows');
            const d = await r.json();
            shows = (d.shows || []).map((s) => ({ slug: s.slug, name: s.name }));
        } catch (e) {
            shows = [];
        }
        if (!shows.length) shows = [{ slug: 'rick-and-morty', name: 'Rick and Morty' }];
        if (!shows.some((s) => s.slug === slug)) slug = shows[0].slug;
        renderChannels();
    }

    function renderChannels() {
        $('channel-strip').innerHTML = shows.map((s) => (
            `<button type="button" class="chip" role="tab" style="--c:${color(s.slug)}" data-slug="${esc(s.slug)}" aria-selected="${s.slug === slug}"><i></i>${esc(s.name)}</button>`
        )).join('');
        const active = $('channel-strip').querySelector('[aria-selected="true"]');
        if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
    }

    function selectShow(next) {
        if (next === slug) return;
        slug = next;
        history.replaceState(null, '', '#' + encodeURIComponent(slug));
        nowEp = nextEp = null;
        apiPoster = '';
        schedule = [];
        tuneNext = true;
        $('onair').innerHTML = '<p class="status">Tuning in…</p>';
        $('schedule').innerHTML = '<p class="status">Loading schedule…</p>';
        applyTheme();
        renderChannels();
        updateUrls();
        loadArt(slug);
        loadCurrent();
        loadSchedule();
    }

    function updateUrls() {
        $('epg-all').value = location.origin + '/epg.xml';
        $('epg-one').value = location.origin + '/epg/' + slug + '.xml';
        document.title = (showName() ? showName() + ' on ' : '') + '[as] guide';
    }

    // on now

    async function loadCurrent() {
        const mine = slug;
        try {
            const r = await fetch('/api/current?show=' + encodeURIComponent(mine));
            const d = await r.json();
            if (mine !== slug) return;
            nowEp = d.now_playing || null;
            nextEp = d.up_next || null;
            apiPoster = https(d.poster);
            if (d.last_updated) {
                $('updated').textContent = 'Updated ' + new Date(d.last_updated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
            }
            renderOnAir();
        } catch (e) {
            if (mine !== slug) return;
            $('onair').innerHTML = '<p class="status">Couldn’t load this channel. Tap Refresh to try again.</p>';
        } finally {
            reloading = false;
        }
    }

    function renderOnAir() {
        const el = $('onair');
        const poster = apiPoster || (art[slug] && art[slug].poster) || '';

        if (!nowEp) {
            el.innerHTML = '<p class="status">Nothing is scheduled on this channel right now.</p>';
            return;
        }

        const end = nowEp.startTime + nowEp.duration * 60000;
        const hasDesc = nowEp.description && nowEp.description !== 'No description available.';
        const pills = [code(nowEp.seasonNumber, nowEp.episodeNumber), nowEp.duration ? nowEp.duration + ' min' : '']
            .filter(Boolean).map((f) => `<span class="pill">${esc(f)}</span>`).join('');

        el.innerHTML = `
            <article class="hero">
                <div class="backdrop"></div><div class="veil"></div>
                <div class="hero-top">
                    ${poster ? `<img class="poster" src="${esc(poster)}" alt="">` : ''}
                    <div class="hero-meta">
                        <div class="tally"><span class="dot" aria-hidden="true"></span>On now</div>
                        <div class="range">${esc(fmtTime(nowEp.startTime))} to ${esc(fmtTime(end))}</div>
                        <div class="facts">${pills}</div>
                    </div>
                </div>
                <h1 class="title">${esc(nowEp.episodeName)}</h1>
                ${hasDesc ? `<p class="desc">${esc(nowEp.description)}</p>` : ''}
                <a class="watch" href="https://www.adultswim.com/streams/${encodeURIComponent(slug)}" target="_blank" rel="noopener">Watch live</a>
                <div class="progress">
                    <div class="track" role="progressbar" aria-label="Episode progress" aria-valuemin="0" aria-valuemax="100" id="pbar"><div class="fill" id="pfill"></div></div>
                    <div class="left"><span id="pleft"></span><span>Ends ${esc(fmtTime(end))}</span></div>
                </div>
                ${nextEp ? `
                <div class="next">
                    ${thumbHtml(thumbFor(nextEp))}
                    <div class="next-text">
                        <div class="next-label">Up next at ${esc(fmtTime(nextEp.startTime))}</div>
                        <div class="next-name">${esc(nextEp.episodeName)}</div>
                    </div>
                </div>` : ''}
            </article>`;

        if (poster) el.querySelector('.backdrop').style.backgroundImage = `url("${poster}")`;
        document.title = (showName() ? showName() + ': ' : '') + nowEp.episodeName;

        if (tuneNext) {
            tuneNext = false;
            const hero = el.querySelector('.hero');
            hero.classList.add('tune');
            hero.addEventListener('animationend', () => hero.classList.remove('tune'), { once: true });
        }

        tick();
    }

    function tick() {
        if (!nowEp) return;
        const start = nowEp.startTime;
        const end = start + nowEp.duration * 60000;
        const now = Date.now();
        const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
        const fill = $('pfill');
        if (fill) fill.style.width = pct.toFixed(1) + '%';
        const bar = $('pbar');
        if (bar) bar.setAttribute('aria-valuenow', Math.round(pct));
        const left = $('pleft');
        if (left) {
            const mins = Math.ceil((end - now) / 60000);
            left.textContent = mins > 0 ? mins + ' min left' : 'Wrapping up';
        }
        if (now >= end && !reloading) {
            reloading = true;
            loadCurrent();
            loadSchedule();
        }
    }

    // schedule

    async function loadSchedule() {
        const mine = slug;
        try {
            const r = await fetch('/api/schedule/' + hours + '?show=' + encodeURIComponent(mine));
            const d = await r.json();
            if (mine !== slug) return;
            schedule = d.schedule || [];
            renderSchedule();
        } catch (e) {
            if (mine !== slug) return;
            $('schedule').innerHTML = '<p class="empty">Couldn’t load the schedule. Tap Refresh to try again.</p>';
        }
    }

    function renderSchedule() {
        const el = $('schedule');
        const q = $('search').value.trim().toLowerCase();
        const list = q ? schedule.filter((e) => (e.episodeName || '').toLowerCase().includes(q)) : schedule;

        if (!list.length) {
            el.innerHTML = q
                ? '<p class="empty">No episodes match “' + esc(q) + '” in the next ' + hours + ' hours. Try 24h.</p>'
                : '<p class="empty">No episodes in the next ' + hours + ' hours. Try 12h or 24h.</p>';
            return;
        }

        let prevDay = new Date().toDateString();
        let breakN = 0;
        let html = '';

        list.forEach((ep, i) => {
            const dayKey = new Date(ep.startTime).toDateString();
            if (dayKey !== prevDay) {
                html += `<h2 class="day">${esc(fmtDay(ep.startTime))}</h2>`;
                prevDay = dayKey;
            }

            if (!q && i > 0) {
                const prev = list[i - 1];
                const gap = (ep.startTime - (prev.startTime + prev.duration * 60000)) / 60000;
                if (gap > 2) {
                    html += `<div class="gap">${Math.round(gap)} min ${BREAKS[breakN++ % BREAKS.length].toLowerCase()}</div>`;
                }
            }

            const c = code(ep.seasonNumber, ep.episodeNumber);
            html += `<div class="item">
                ${thumbHtml(thumbFor(ep))}
                <div class="item-text">
                    <div class="item-meta"><span>${esc(fmtTime(ep.startTime))}</span>${c ? `<span>${esc(c)}</span>` : ''}</div>
                    <div class="item-name">${esc(ep.episodeName)}</div>
                </div>
            </div>`;
        });

        el.innerHTML = html;
    }

    // controls

    function setHours(h) {
        hours = h;
        document.querySelectorAll('.seg button').forEach((b) => {
            b.setAttribute('aria-pressed', String(Number(b.dataset.hours) === h));
        });
        loadSchedule();
    }

    async function forceRefresh() {
        const btn = $('refresh');
        btn.disabled = true;
        btn.textContent = 'Refreshing…';
        try {
            await fetch('/api/refresh?show=' + encodeURIComponent(slug));
            await Promise.all([loadCurrent(), loadSchedule()]);
            btn.textContent = 'Updated';
        } catch (e) {
            btn.textContent = 'Failed, retry';
        }
        setTimeout(() => { btn.textContent = 'Refresh'; btn.disabled = false; }, 1500);
    }

    async function copyField(id, btn) {
        const input = $(id);
        input.select();
        try {
            await navigator.clipboard.writeText(input.value);
        } catch (e) {
            document.execCommand('copy');
        }
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    }

    // init

    document.addEventListener('DOMContentLoaded', async () => {
        $('channel-strip').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-slug]');
            if (b) selectShow(b.dataset.slug);
        });
        document.querySelectorAll('.seg button').forEach((b) => {
            b.addEventListener('click', () => setHours(Number(b.dataset.hours)));
        });
        document.querySelectorAll('[data-copy]').forEach((b) => {
            b.addEventListener('click', () => copyField(b.dataset.copy, b));
        });
        $('search').addEventListener('input', renderSchedule);
        $('refresh').addEventListener('click', forceRefresh);
        window.addEventListener('hashchange', () => {
            const s = decodeURIComponent(location.hash.slice(1));
            if (s && shows.some((x) => x.slug === s)) selectShow(s);
        });

        await loadShows();
        applyTheme();
        updateUrls();
        loadArt(slug);
        loadCurrent();
        loadSchedule();

        setInterval(tick, 15000);
        setInterval(() => { loadCurrent(); loadSchedule(); }, 60000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) { loadCurrent(); loadSchedule(); }
        });
    });
})();
