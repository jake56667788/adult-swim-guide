// Adult Swim EPG JavaScript — Multi-Show

let currentShow = 'rick-and-morty';
let currentScheduleHours = 6;
let fullScheduleData = [];

const API_BASE_URL = '';

// ─── Show Switching ───────────────────────────────────────────────────────────

function switchShow(slug) {
    currentShow = slug;

    // Update badge
    const selector = document.getElementById('show-selector');
    const showName = selector.options[selector.selectedIndex].text;
    document.getElementById('show-name-badge').textContent = showName;

    // Update EPG URLs
    updateEpgUrls();

    // Reload data
    loadCurrentEpisode();
    loadSchedule(currentScheduleHours);

    console.log(`🔄 Switched to: ${showName} (${slug})`);
}

// ─── EPG URL Management ──────────────────────────────────────────────────────

function updateEpgUrls() {
    const base = window.location.origin;
    document.getElementById('epg-url-combined').value = `${base}/epg.xml`;
    document.getElementById('epg-url-single').value = `${base}/epg/${currentShow}.xml`;
}

function copyUrl(inputId) {
    const input = document.getElementById(inputId);
    input.select();
    navigator.clipboard.writeText(input.value).then(() => {
        const btn = input.parentElement.querySelector('.copy-btn');
        const original = btn.textContent;
        btn.textContent = '✅ Copied!';
        setTimeout(() => { btn.textContent = original; }, 1500);
    });
}

// ─── Load Current Episode ────────────────────────────────────────────────────

async function loadCurrentEpisode() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/current?show=${currentShow}`);
        const data = await response.json();

        // Show poster
        const posterWrap = document.getElementById('show-poster-wrap');
        const posterImg = document.getElementById('show-poster');
        if (data.poster) {
            posterImg.src = data.poster;
            posterImg.alt = data.show + ' poster';
            posterWrap.style.display = 'block';
        } else {
            posterWrap.style.display = 'none';
        }

        // Now Playing
        const nowPlayingEl = document.getElementById('now-playing');
        if (data.now_playing) {
            nowPlayingEl.innerHTML = formatEpisodeCard(data.now_playing);
        } else {
            nowPlayingEl.innerHTML = '<div class="loading">No episode data available</div>';
        }

        // Up Next
        const upNextEl = document.getElementById('up-next');
        if (data.up_next) {
            upNextEl.innerHTML = formatEpisodeCard(data.up_next);
        } else {
            upNextEl.innerHTML = '<div class="loading">No episode data available</div>';
        }

        // Last updated
        if (data.last_updated) {
            const lastUpdated = new Date(data.last_updated);
            document.getElementById('last-updated').textContent =
                `Last updated: ${lastUpdated.toLocaleTimeString()}`;
        }
    } catch (error) {
        console.error('Error loading current episode:', error);
        document.getElementById('now-playing').innerHTML =
            '<div class="loading">Error loading data</div>';
    }
}

// ─── Time Formatting ─────────────────────────────────────────────────────────

function formatLocalTime(timeValue) {
    let date;
    if (typeof timeValue === 'string') {
        if (!timeValue.endsWith('Z') && !timeValue.includes('+') && !timeValue.includes('-', 10)) {
            timeValue = timeValue + 'Z';
        }
        date = new Date(timeValue);
    } else {
        date = new Date(timeValue);
    }
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

// ─── Break Quotes (Adult Swim themed) ────────────────────────────────────────

const BREAK_QUOTES = [
    { title: "Commercial Break", desc: "We'll be right back." },
    { title: "[as] Bump", desc: "Adult Swim. All kids out of the pool." },
    { title: "Snack Run", desc: "Go grab some snacks. We'll wait." },
    { title: "Station Break", desc: "You're watching Adult Swim." },
    { title: "Intermission", desc: "Perfect time to contemplate the void." },
    { title: "[as] Moment", desc: "Do something productive. Or don't." },
    { title: "Break Time", desc: "This is the part where you look at your phone." },
    { title: "Late Night Pause", desc: "It's late. You should probably go to bed." },
    { title: "[as] Interlude", desc: "The gap between episodes. Embrace it." },
    { title: "Pool Break", desc: "The pool is closed. Be right back." },
    { title: "[as] Says", desc: "You're not watching this alone at 3am... right?" },
    { title: "Brief Pause", desc: "We'll be right back. Probably." },
];

function getRandomQuote() {
    return BREAK_QUOTES[Math.floor(Math.random() * BREAK_QUOTES.length)];
}

// ─── Episode Card Format ────────────────────────────────────────────────────

function formatEpisodeCard(episode) {
    const seasonEp = episode.seasonNumber && episode.episodeNumber
        ? `S${String(episode.seasonNumber).padStart(2, '0')}E${String(episode.episodeNumber).padStart(2, '0')}`
        : '';

    const localTime = formatLocalTime(episode.startTime);
    const meta = [seasonEp, `${episode.duration} min`].filter(Boolean).join(' • ');

    return `
        <div class="episode-time">${localTime}</div>
        <div class="episode-title">${episode.episodeName}</div>
        <div class="episode-meta">${meta}</div>
        ${episode.description && episode.description !== 'No description available.'
            ? `<div class="episode-desc">${episode.description}</div>` : ''}
    `;
}

// ─── Schedule ────────────────────────────────────────────────────────────────

async function loadSchedule(hours) {
    currentScheduleHours = hours;

    document.querySelectorAll('.schedule-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-hours') == hours) {
            btn.classList.add('active');
        }
    });

    try {
        const response = await fetch(`${API_BASE_URL}/api/schedule/${hours}?show=${currentShow}`);
        const data = await response.json();

        fullScheduleData = data.schedule;
        displaySchedule(fullScheduleData);
    } catch (error) {
        console.error('Error loading schedule:', error);
        document.getElementById('schedule-list').innerHTML =
            '<div class="loading">Error loading schedule</div>';
    }
}

function displaySchedule(scheduleData) {
    const scheduleList = document.getElementById('schedule-list');

    if (!scheduleData || scheduleData.length === 0) {
        scheduleList.innerHTML = '<div class="loading">No episodes in this time range</div>';
        return;
    }

    let html = '';

    for (let i = 0; i < scheduleData.length; i++) {
        const episode = scheduleData[i];
        const seasonEp = episode.seasonNumber && episode.episodeNumber
            ? `S${String(episode.seasonNumber).padStart(2, '0')}E${String(episode.episodeNumber).padStart(2, '0')}`
            : '';

        const localTime = formatLocalTime(episode.startTime);

        // Gap detection
        if (i > 0) {
            const prevEpisode = scheduleData[i - 1];
            const prevEndTime = getEndTime(prevEpisode);
            const currentStartTime = getStartTimeMs(episode.startTime);
            const gapMinutes = (currentStartTime - prevEndTime) / 1000 / 60;

            if (gapMinutes > 2) {
                const quote = getRandomQuote();
                html += `
                    <div class="schedule-item schedule-break">
                        <div class="schedule-time">📺</div>
                        <div class="schedule-details">
                            <div class="schedule-title">${quote.title}</div>
                            <div class="schedule-meta">${quote.desc} • ~${Math.round(gapMinutes)} min</div>
                        </div>
                    </div>
                `;
            }
        }

        const meta = [seasonEp, `${episode.duration} min`].filter(Boolean).join(' • ');

        html += `
            <div class="schedule-item">
                <div class="schedule-time">${localTime}</div>
                <div class="schedule-details">
                    <div class="schedule-title">${episode.episodeName}</div>
                    <div class="schedule-meta">${meta}</div>
                </div>
            </div>
        `;
    }

    scheduleList.innerHTML = html;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getStartTimeMs(timeValue) {
    if (typeof timeValue === 'number') return timeValue;
    let str = timeValue;
    if (!str.endsWith('Z') && !str.includes('+') && !str.includes('-', 10)) {
        str = str + 'Z';
    }
    return new Date(str).getTime();
}

function getEndTime(episode) {
    const startMs = getStartTimeMs(episode.startTime);
    const durationMs = episode.duration * 60 * 1000;
    return startMs + durationMs;
}

function filterSchedule() {
    const searchTerm = document.getElementById('search-input').value.toLowerCase();

    if (!searchTerm) {
        displaySchedule(fullScheduleData);
        return;
    }

    const filtered = fullScheduleData.filter(episode =>
        episode.episodeName.toLowerCase().includes(searchTerm)
    );

    displaySchedule(filtered);
}

// ─── Refresh ─────────────────────────────────────────────────────────────────

async function forceRefresh() {
    const btn = document.getElementById('refresh-btn');
    btn.disabled = true;
    btn.textContent = '⏳ Refreshing...';

    try {
        await fetch(`${API_BASE_URL}/api/refresh?show=${currentShow}`);
        await loadCurrentEpisode();
        await loadSchedule(currentScheduleHours);
        btn.textContent = '✅ Refreshed!';
        setTimeout(() => {
            btn.textContent = '🔄 Refresh';
            btn.disabled = false;
        }, 2000);
    } catch (error) {
        console.error('Error refreshing:', error);
        btn.textContent = '❌ Error';
        setTimeout(() => {
            btn.textContent = '🔄 Refresh';
            btn.disabled = false;
        }, 2000);
    }
}

// ─── Auto-refresh ────────────────────────────────────────────────────────────

function startAutoRefresh() {
    setInterval(() => {
        loadCurrentEpisode();
        loadSchedule(currentScheduleHours);
    }, 60000);
}

// ─── Initialize ──────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    updateEpgUrls();
    loadCurrentEpisode();
    loadSchedule(6);
    startAutoRefresh();

    console.log('📺 Adult Swim EPG loaded!');
});
