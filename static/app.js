// [as] epg

let currentShow = 'rick-and-morty';
let currentHours = 6;
let fullSchedule = [];

function switchShow(slug) {
    currentShow = slug;
    updateEpgUrls();
    loadCurrent();
    loadSchedule(currentHours);
}

function updateEpgUrls() {
    const base = window.location.origin;
    document.getElementById('epg-url-combined').value = base + '/epg.xml';
    document.getElementById('epg-url-single').value = base + '/epg/' + currentShow + '.xml';
}

function copyUrl(id) {
    const el = document.getElementById(id);
    el.select();
    navigator.clipboard.writeText(el.value).then(() => {
        const btn = el.parentElement.querySelector('button');
        btn.textContent = 'copied';
        setTimeout(() => { btn.textContent = 'copy'; }, 1200);
    });
}

// time formatting

function fmtTime(t) {
    let d;
    if (typeof t === 'string') {
        if (!t.endsWith('Z') && !t.includes('+') && !t.includes('-', 10)) t += 'Z';
        d = new Date(t);
    } else {
        d = new Date(t);
    }
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
}

function fmtEp(s, e) {
    if (!s || !e) return '';
    return 's' + String(s).padStart(2, '0') + 'e' + String(e).padStart(2, '0');
}

// load current + next

async function loadCurrent() {
    try {
        const r = await fetch('/api/current?show=' + currentShow);
        const d = await r.json();

        // poster
        const col = document.getElementById('poster-col');
        const img = document.getElementById('show-poster');
        if (d.poster) {
            img.src = d.poster;
            col.style.display = 'flex';
        } else {
            col.style.display = 'none';
        }

        // now playing
        const np = document.getElementById('now-playing');
        if (d.now_playing) {
            const ep = d.now_playing;
            np.innerHTML = `
                <div class="now-time">${fmtTime(ep.startTime)}</div>
                <div class="now-title">${ep.episodeName}</div>
                <div class="now-meta">${fmtEp(ep.seasonNumber, ep.episodeNumber)}${ep.duration ? ' · ' + ep.duration + 'm' : ''}</div>
                ${ep.description && ep.description !== 'No description available.' ? '<div class="now-desc">' + ep.description + '</div>' : ''}
            `;
        } else {
            np.innerHTML = '<span class="dim">nothing scheduled</span>';
        }

        // up next
        const un = document.getElementById('up-next');
        if (d.up_next) {
            const ep = d.up_next;
            un.innerHTML = `
                <div class="now-time">${fmtTime(ep.startTime)}</div>
                <div class="now-title">${ep.episodeName}</div>
                <div class="now-meta">${fmtEp(ep.seasonNumber, ep.episodeNumber)}${ep.duration ? ' · ' + ep.duration + 'm' : ''}</div>
            `;
        } else {
            un.innerHTML = '<span class="dim">nothing scheduled</span>';
        }

        // updated
        if (d.last_updated) {
            const t = new Date(d.last_updated);
            document.getElementById('last-updated').textContent = 'updated ' + t.toLocaleTimeString();
        }
    } catch (e) {
        document.getElementById('now-playing').innerHTML = '<span class="dim">failed to load</span>';
    }
}

// schedule

const BREAKS = [
    'commercial break', '[as]', 'station break', 'we\'ll be right back',
    'all kids out of the pool', 'intermission', 'break',
];

async function loadSchedule(hours) {
    currentHours = hours;
    document.querySelectorAll('.rbtn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-hours') == hours);
    });

    try {
        const r = await fetch('/api/schedule/' + hours + '?show=' + currentShow);
        const d = await r.json();
        fullSchedule = d.schedule || [];
        renderSchedule(fullSchedule);
    } catch (e) {
        document.getElementById('schedule-list').innerHTML = '<div class="dim" style="padding:40px 0;text-align:center">failed to load</div>';
    }
}

function renderSchedule(data) {
    const el = document.getElementById('schedule-list');
    if (!data || !data.length) {
        el.innerHTML = '<div class="dim" style="padding:40px 0;text-align:center">no episodes in range</div>';
        return;
    }

    let html = '';
    for (let i = 0; i < data.length; i++) {
        const ep = data[i];

        // gap detection
        if (i > 0) {
            const prev = data[i - 1];
            const prevEnd = getMs(prev.startTime) + prev.duration * 60000;
            const gap = (getMs(ep.startTime) - prevEnd) / 60000;
            if (gap > 2) {
                const label = BREAKS[Math.floor(Math.random() * BREAKS.length)];
                html += `<div class="sched-item sched-break">
                    <div class="sched-time">${Math.round(gap)}m</div>
                    <div class="sched-ep"></div>
                    <div class="sched-name">${label}</div>
                </div>`;
            }
        }

        const epCode = fmtEp(ep.seasonNumber, ep.episodeNumber);
        html += `<div class="sched-item">
            <div class="sched-time">${fmtTime(ep.startTime)}</div>
            <div class="sched-ep">${epCode}</div>
            <div class="sched-name">${ep.episodeName}</div>
        </div>`;
    }

    el.innerHTML = html;
}

function getMs(t) {
    if (typeof t === 'number') return t;
    let s = t;
    if (!s.endsWith('Z') && !s.includes('+') && !s.includes('-', 10)) s += 'Z';
    return new Date(s).getTime();
}

function filterSchedule() {
    const q = document.getElementById('search-input').value.toLowerCase();
    if (!q) return renderSchedule(fullSchedule);
    renderSchedule(fullSchedule.filter(e => e.episodeName.toLowerCase().includes(q)));
}

// refresh

async function forceRefresh() {
    const btn = document.getElementById('refresh-btn');
    btn.disabled = true;
    btn.textContent = 'refreshing...';
    try {
        await fetch('/api/refresh?show=' + currentShow);
        await loadCurrent();
        await loadSchedule(currentHours);
        btn.textContent = 'done';
    } catch (e) {
        btn.textContent = 'error';
    }
    setTimeout(() => { btn.textContent = 'refresh'; btn.disabled = false; }, 1500);
}

// init

document.addEventListener('DOMContentLoaded', () => {
    updateEpgUrls();
    loadCurrent();
    loadSchedule(6);
    setInterval(() => { loadCurrent(); loadSchedule(currentHours); }, 60000);
});
