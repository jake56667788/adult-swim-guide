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

    // Shown between episodes, bumper style. Same lines the XML guide uses for breaks.
    const BUMPS = [
        'We\u2019ll be right back. Probably. No promises.',
        'Go grab some snacks. We\u2019ll wait.',
        'You\u2019re watching Adult Swim. Yes, at this hour.',
        'Perfect time to contemplate the void. Or get a drink.',
        'This is the part where you look at your phone.',
        'Hey. We\u2019re still here. Are you?',
        'It\u2019s late. You should probably go to bed. But you won\u2019t.',
        'The pool is closed for maintenance. Be right back.',
        'Do something productive. Or don\u2019t. We don\u2019t judge.',
    ];

    let shows = [];
    let slug = decodeURIComponent((location.hash || '').slice(1));
    let hours = 6;
    let schedule = [];
    let nowEp = null;
    let nextEp = null;
    let apiPoster = '';
    let reloading = false;
    let tuneNext = false;
    let loadedOnce = false;
    let bump = BUMPS[Math.floor(Math.random() * BUMPS.length)];
    const art = {}; // slug -> { poster, eps: { normalizedName: url } }

    // helpers

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    const https = (u) => (u ? String(u).replace(/^http:/, 'https:') : '');
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const color = (s) => (META[s] && META[s].color) || '#ffffff';

    const fmtTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const fmtDay = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'long' });
    const fmtDate = (ms) => new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
    const code = (s, e) => (s && e ? `S${s} E${e}` : '');
    const showIndex = () => shows.findIndex((s) => s.slug === slug);
    const showName = () => (shows[showIndex()] || {}).name || '';
    const chNum = (i) => String(i + 1).padStart(2, '0');
    const minsWord = (m) => m + (m === 1 ? ' minute' : ' minutes');

    // Split a clock time into the digits and the AM/PM part, so the digits can be set large.
    const timeParts = (ms) => {
        const t = fmtTime(ms);
        const m = t.match(/^(.*?)[\s\u202f]*([AaPp]\.?\s?[Mm]\.?)$/);
        return m ? { hm: m[1], ap: m[2] } : { hm: t, ap: '' };
    };

    const thumbFor = (ep) => {
        const a = art[slug];
        return (a && a.eps[norm(ep.episodeName)]) || '';
    };

    const thumbHtml = (url) => `<span class="thumb">${url ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async">` : ''}</span>`;

    function announce(msg) {
        const el = $('announce');
        el.textContent = '';
        // a fresh text node so screen readers read it even when it repeats
        setTimeout(() => { el.textContent = msg; }, 60);
    }

    function applyTheme() {
        document.documentElement.style.setProperty('--accent', color(slug));
    }

    function tickClock() {
        const now = Date.now();
        const p = timeParts(now);
        const el = $('clock');
        el.dateTime = new Date(now).toISOString();
        el.innerHTML = `${esc(p.hm)}${p.ap ? `<small>${esc(p.ap)}</small>` : ''}`;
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
        const strip = $('channel-strip');
        const hadFocus = strip.contains(document.activeElement);
        strip.innerHTML = shows.map((s, i) => {
            const on = s.slug === slug;
            return `<button type="button" class="chip" role="tab" id="tab-${esc(s.slug)}" aria-controls="panel" style="--c:${color(s.slug)}" data-slug="${esc(s.slug)}" aria-selected="${on}" tabindex="${on ? 0 : -1}"><span class="num" aria-hidden="true">${chNum(i)}</span><span class="name">${esc(s.name)}</span><i aria-hidden="true"></i></button>`;
        }).join('');
        const active = strip.querySelector('[aria-selected="true"]');
        if (active) {
            $('panel').setAttribute('aria-labelledby', active.id);
            if (hadFocus) active.focus({ preventScroll: true });
            if (strip.scrollWidth > strip.clientWidth) {
                strip.scrollTo({ left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2, behavior: 'auto' });
            }
        }
    }

    // Arrow keys move between channels; Enter or Space tunes in.
    function onStripKey(e) {
        const tabs = Array.from($('channel-strip').querySelectorAll('[role="tab"]'));
        const i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        let j = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j === null) return;
        e.preventDefault();
        tabs[i].tabIndex = -1;
        tabs[j].tabIndex = 0;
        tabs[j].focus();
        tabs[j].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    function selectShow(next) {
        if (next === slug) return;
        slug = next;
        history.replaceState(null, '', '#' + encodeURIComponent(slug));
        nowEp = nextEp = null;
        apiPoster = '';
        schedule = [];
        tuneNext = true;
        loadedOnce = false;
        bump = BUMPS[Math.floor(Math.random() * BUMPS.length)];
        $('onair').innerHTML = '<p class="status">Tuning in\u2026</p>';
        $('schedule').innerHTML = '<p class="status">Loading schedule\u2026</p>';
        $('schedule').setAttribute('aria-busy', 'true');
        applyTheme();
        renderChannels();
        updateUrls();
        loadArt(slug);
        loadCurrent().then(() => {
            if (slug !== next) return;
            announce('Channel ' + chNum(showIndex()) + ', ' + showName() + '. ' +
                (nowEp ? 'On now: ' + nowEp.episodeName + '.' : 'On a break.'));
        });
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
            loadedOnce = true;
            if (d.last_updated) {
                $('updated').textContent = 'Updated ' + fmtTime(new Date(d.last_updated).getTime());
            }
            renderOnAir();
        } catch (e) {
            if (mine !== slug) return;
            $('onair').innerHTML = '<p class="status">Couldn\u2019t load this channel. Tap Refresh to try again.</p>';
        } finally {
            reloading = false;
        }
    }

    // During a break the API has nothing on now, so the next episode comes from the schedule.
    function upcoming() {
        const now = Date.now();
        return schedule.find((e) => e.startTime > now) || null;
    }

    function channelLine(live) {
        const i = showIndex();
        return `<p class="chline">
            <span class="ch">Ch ${chNum(i < 0 ? 0 : i)}</span>
            <span class="chname">${esc(showName())}</span>
            ${live ? '<span class="live"><span class="sq" aria-hidden="true"></span>On now</span>' : '<span class="live off">On a break</span>'}
        </p>`;
    }

    function renderOnAir() {
        const el = $('onair');
        const poster = apiPoster || (art[slug] && art[slug].poster) || '';

        if (!nowEp) {
            if (!loadedOnce) return;
            const up = upcoming();
            el.innerHTML = `
                <article class="hero bumper">
                    ${channelLine(false)}
                    <p class="bump-line">${esc(bump)}</p>
                    ${up ? `
                    <p class="bump-next">Back at <strong>${esc(fmtTime(up.startTime))}</strong> with <strong>${esc(up.episodeName)}</strong> <span id="bleft" class="bleft"></span></p>`
                    : '<p class="bump-next">Nothing is scheduled on this channel right now.</p>'}
                    <a class="btn watch" href="https://www.adultswim.com/streams/${encodeURIComponent(slug)}" target="_blank" rel="noopener">Watch live<span aria-hidden="true">\u2197</span><span class="sr"> (opens adultswim.com in a new tab)</span></a>
                </article>`;
            playTune(el);
            tick();
            return;
        }

        const end = nowEp.startTime + nowEp.duration * 60000;
        const hasDesc = nowEp.description && nowEp.description !== 'No description available.';
        const facts = [
            `<span class="range">${esc(fmtTime(nowEp.startTime))}<span aria-hidden="true"> \u2013 </span><span class="sr"> to </span>${esc(fmtTime(end))}</span>`,
            code(nowEp.seasonNumber, nowEp.episodeNumber) ? `<span>${esc(code(nowEp.seasonNumber, nowEp.episodeNumber))}</span>` : '',
            nowEp.duration ? `<span>${esc(nowEp.duration)} min</span>` : '',
        ].filter(Boolean).join('');

        el.innerHTML = `
            <article class="hero${poster ? ' has-poster' : ''}">
                ${channelLine(true)}
                <div class="hero-body">
                    <div class="hero-text">
                        <h1 class="title">${esc(nowEp.episodeName)}</h1>
                        <p class="facts">${facts}</p>
                        ${hasDesc ? `<p class="desc">${esc(nowEp.description)}</p>` : ''}
                    </div>
                    ${poster ? `<img class="poster" src="${esc(poster)}" alt="" decoding="async">` : ''}
                </div>
                <div class="progress">
                    <div class="track" role="progressbar" aria-label="Episode progress" aria-valuemin="0" aria-valuemax="100" id="pbar"><div class="fill" id="pfill"></div></div>
                    <div class="left"><span id="pleft"></span><span>Ends ${esc(fmtTime(end))}</span></div>
                </div>
                <div class="hero-foot">
                    <a class="btn watch" href="https://www.adultswim.com/streams/${encodeURIComponent(slug)}" target="_blank" rel="noopener">Watch live<span aria-hidden="true">\u2197</span><span class="sr"> (opens adultswim.com in a new tab)</span></a>
                    ${nextEp ? `
                    <div class="next">
                        <div class="next-when"><span class="label">Up next</span><span class="next-time">${esc(fmtTime(nextEp.startTime))}</span></div>
                        ${thumbFor(nextEp) ? thumbHtml(thumbFor(nextEp)) : ''}
                        <div class="next-name">${esc(nextEp.episodeName)}</div>
                    </div>` : ''}
                </div>
            </article>`;

        document.title = (showName() ? showName() + ': ' : '') + nowEp.episodeName;
        playTune(el);
        tick();
    }

    function playTune(el) {
        if (!tuneNext) return;
        tuneNext = false;
        const hero = el.querySelector('.hero');
        if (!hero) return;
        hero.classList.add('tune');
        hero.addEventListener('animationend', () => hero.classList.remove('tune'), { once: true });
    }

    function tick() {
        const now = Date.now();
        if (!nowEp) {
            // On a break: count down to the next episode and tune in when it starts.
            const up = upcoming();
            const bl = $('bleft');
            if (up && bl) {
                const mins = Math.ceil((up.startTime - now) / 60000);
                bl.textContent = mins > 0 ? '(in ' + minsWord(mins) + ')' : '(starting)';
            }
            if (up && now >= up.startTime && !reloading) {
                reloading = true;
                loadCurrent();
                loadSchedule();
            }
            return;
        }
        const start = nowEp.startTime;
        const end = start + nowEp.duration * 60000;
        const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
        const mins = Math.ceil((end - now) / 60000);
        const fill = $('pfill');
        if (fill) fill.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
        const bar = $('pbar');
        if (bar) {
            bar.setAttribute('aria-valuenow', Math.round(pct));
            bar.setAttribute('aria-valuetext', mins > 0 ? minsWord(mins) + ' left' : 'Wrapping up');
        }
        const left = $('pleft');
        if (left) left.textContent = mins > 0 ? mins + ' min left' : 'Wrapping up';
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
            if (!nowEp) renderOnAir();
        } catch (e) {
            if (mine !== slug) return;
            $('schedule').innerHTML = '<p class="empty">Couldn\u2019t load the schedule. Tap Refresh to try again.</p>';
            $('schedule').setAttribute('aria-busy', 'false');
        }
    }

    function dayHeading(ms) {
        return `<li class="day"><h3><span>${esc(fmtDay(ms))}</span><span class="day-date">${esc(fmtDate(ms))}</span></h3></li>`;
    }

    function renderSchedule() {
        const el = $('schedule');
        el.setAttribute('aria-busy', 'false');
        const q = $('search').value.trim().toLowerCase();
        const list = q ? schedule.filter((e) => (e.episodeName || '').toLowerCase().includes(q)) : schedule;

        if (!list.length) {
            el.innerHTML = q
                ? '<p class="empty">No episodes match \u201c' + esc(q) + '\u201d in the next ' + hours + ' hours.' + (hours < 24 ? ' Try 24h.' : '') + '</p>'
                : '<p class="empty">No episodes in the next ' + hours + ' hours.' + (hours < 24 ? ' Try a longer range.' : '') + '</p>';
            return;
        }

        // Some channels have no artwork on TVMaze; drop the empty picture column for them.
        const withArt = list.some((ep) => thumbFor(ep));
        let prevDay = new Date().toDateString();
        let breakN = 0;
        let html = '';

        list.forEach((ep, i) => {
            const dayKey = new Date(ep.startTime).toDateString();
            if (dayKey !== prevDay) {
                html += dayHeading(ep.startTime);
                prevDay = dayKey;
            }

            if (!q && i > 0) {
                const prev = list[i - 1];
                const gap = (ep.startTime - (prev.startTime + prev.duration * 60000)) / 60000;
                if (gap > 2) {
                    html += `<li class="gap"><span>${Math.round(gap)} min ${esc(BREAKS[breakN++ % BREAKS.length].toLowerCase())}</span></li>`;
                }
            }

            const c = code(ep.seasonNumber, ep.episodeNumber);
            const t = timeParts(ep.startTime);
            html += `<li class="item${i === 0 && !q ? ' first' : ''}">
                <span class="item-time"><span class="hm">${esc(t.hm)}</span>${t.ap ? `<span class="ap">${esc(t.ap)}</span>` : ''}</span>
                ${withArt ? thumbHtml(thumbFor(ep)) : ''}
                <span class="item-text">
                    <span class="item-name">${esc(ep.episodeName)}</span>
                    <span class="item-meta">${c ? `<span>${esc(c)}</span>` : ''}${ep.duration ? `<span>${esc(ep.duration)} min</span>` : ''}</span>
                </span>
            </li>`;
        });

        el.innerHTML = `<ol class="list${withArt ? '' : ' no-art'}">${html}</ol>`;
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
        btn.textContent = 'Refreshing\u2026';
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
        announce('Copied to clipboard');
        setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    }

    // init

    document.addEventListener('DOMContentLoaded', async () => {
        tickClock();
        setInterval(tickClock, 5000);

        $('channel-strip').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-slug]');
            if (b) selectShow(b.dataset.slug);
        });
        $('channel-strip').addEventListener('keydown', onStripKey);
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
            if (!document.hidden) { tickClock(); loadCurrent(); loadSchedule(); }
        });
    });
})();
