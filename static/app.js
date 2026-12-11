// [as] guide
(() => {
    'use strict';

    const $ = (id) => document.getElementById(id);

    const BREAKS = ['Commercial break', 'Station break', 'Bump', 'Intermission', 'Pool break'];

    let shows = [];
    let slug = decodeURIComponent((location.hash || '').slice(1));
    let hours = 6;
    let schedule = [];
    let nowEp = null;
    let nextEp = null;
    let reloading = false;

    // helpers

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    const fmtDay = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'long' });

    const code = (s, e) => (s && e ? `S${s} E${e}` : '');

    const showName = () => (shows.find((s) => s.slug === slug) || {}).name || '';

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
            `<button type="button" role="tab" data-slug="${esc(s.slug)}" aria-selected="${s.slug === slug}">${esc(s.name)}</button>`
        )).join('');
        const active = $('channel-strip').querySelector('[aria-selected="true"]');
        if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
    }

    function selectShow(next) {
        if (next === slug) return;
        slug = next;
        history.replaceState(null, '', '#' + encodeURIComponent(slug));
        nowEp = nextEp = null;
        schedule = [];
        $('onair').innerHTML = '<p class="status">Loading…</p>';
        $('schedule').innerHTML = '<p class="status">Loading schedule…</p>';
        renderChannels();
        updateUrls();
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
        let html = '';

        if (nowEp) {
            const facts = [code(nowEp.seasonNumber, nowEp.episodeNumber), nowEp.duration ? nowEp.duration + ' min' : '']
                .filter(Boolean).map((f) => `<span>${esc(f)}</span>`).join('');
            const hasDesc = nowEp.description && nowEp.description !== 'No description available.';
            html += `
                <div class="tally"><span class="dot" aria-hidden="true"></span><span>On now, started ${esc(fmtTime(nowEp.startTime))}</span></div>
                <h1 class="title">${esc(nowEp.episodeName)}</h1>
                <div class="facts">${facts}</div>
                ${hasDesc ? `<p class="desc">${esc(nowEp.description)}</p>` : ''}
                <div class="progress">
                    <div class="bar-track" role="progressbar" aria-label="Episode progress" aria-valuemin="0" aria-valuemax="100" id="pbar">
                        <div class="fill" id="pfill"></div>
                    </div>
                    <div class="left"><span id="pleft"></span><span>Ends ${esc(fmtTime(nowEp.startTime + nowEp.duration * 60000))}</span></div>
                </div>`;
        } else {
            html += '<p class="status">Nothing is scheduled on this channel right now.</p>';
        }

        if (nextEp) {
            html += `
                <div class="next">
                    <h2>Up next</h2>
                    <div class="next-row"><time>${esc(fmtTime(nextEp.startTime))}</time><strong>${esc(nextEp.episodeName)}</strong></div>
                </div>`;
        }

        el.innerHTML = html;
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

        const todayKey = new Date().toDateString();
        let prevDay = todayKey;
        let breakN = 0;
        let html = '';

        list.forEach((ep, i) => {
            const dayKey = new Date(ep.startTime).toDateString();
            if (dayKey !== prevDay) {
                html += `<div class="day">${esc(fmtDay(ep.startTime))}</div>`;
                prevDay = dayKey;
            }

            if (!q && i > 0) {
                const prev = list[i - 1];
                const gap = (ep.startTime - (prev.startTime + prev.duration * 60000)) / 60000;
                if (gap > 2) {
                    html += `<div class="row gap"><time>${Math.round(gap)} min</time><span class="name">${BREAKS[breakN++ % BREAKS.length]}</span><span></span></div>`;
                }
            }

            html += `<div class="row">
                <time>${esc(fmtTime(ep.startTime))}</time>
                <span class="name">${esc(ep.episodeName)}</span>
                <span class="code">${esc(code(ep.seasonNumber, ep.episodeNumber))}</span>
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
        updateUrls();
        loadCurrent();
        loadSchedule();

        setInterval(tick, 15000);
        setInterval(() => { loadCurrent(); loadSchedule(); }, 60000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) { loadCurrent(); loadSchedule(); }
        });
    });
})();
