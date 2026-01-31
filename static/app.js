// Rick and Morty EPG JavaScript

let currentScheduleHours = 6;
let fullScheduleData = [];

// Determine the base URL for API calls
const API_BASE_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? '' // Use relative paths for local development
    : ''; // Use relative paths for production too

// Log the current hostname and API base URL for debugging
console.log('Current hostname:', window.location.hostname);
console.log('Using API base URL:', API_BASE_URL);
console.log('Full API URL example:', `${API_BASE_URL}/api/status`);

// Load current and next episode
async function loadCurrentEpisode() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/current`);
        const data = await response.json();

        console.log('Current episode data:', data); // Debug log

        // Update Now Playing
        const nowPlayingEl = document.getElementById('now-playing');
        if (data.now_playing) {
            nowPlayingEl.innerHTML = formatEpisodeCard(data.now_playing);
        } else {
            console.warn('No now_playing data received');
            nowPlayingEl.innerHTML = '<div class="loading">No episode data available</div>';
        }

        // Update Up Next
        const upNextEl = document.getElementById('up-next');
        if (data.up_next) {
            upNextEl.innerHTML = formatEpisodeCard(data.up_next);
        } else {
            console.warn('No up_next data received');
            upNextEl.innerHTML = '<div class="loading">No episode data available</div>';
        }

        // Update last updated time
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

// Format time to user's local timezone
// Handles both Unix timestamps (ms) and ISO strings (treated as UTC)
function formatLocalTime(timeValue) {
    let date;
    if (typeof timeValue === 'string') {
        // ISO string from server - append 'Z' to treat as UTC if not present
        if (!timeValue.endsWith('Z') && !timeValue.includes('+') && !timeValue.includes('-', 10)) {
            timeValue = timeValue + 'Z';
        }
        date = new Date(timeValue);
    } else {
        // Unix timestamp in milliseconds
        date = new Date(timeValue);
    }
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

// Format episode card
function formatEpisodeCard(episode) {
    const seasonEp = episode.seasonNumber && episode.episodeNumber
        ? `S${String(episode.seasonNumber).padStart(2, '0')}E${String(episode.episodeNumber).padStart(2, '0')}`
        : 'S??E??';

    const localTime = formatLocalTime(episode.startTime);

    return `
        <div class="episode-time">${localTime}</div>
        <div class="episode-title">${episode.episodeName}</div>
        <div class="episode-meta">${seasonEp} • ${episode.duration} minutes</div>
    `;
}

// Load schedule
async function loadSchedule(hours) {
    currentScheduleHours = hours;

    // Update active button
    document.querySelectorAll('.schedule-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-hours') == hours) {
            btn.classList.add('active');
        }
    });

    try {
        const response = await fetch(`${API_BASE_URL}/api/schedule/${hours}`);
        const data = await response.json();

        fullScheduleData = data.schedule;
        displaySchedule(fullScheduleData);
    } catch (error) {
        console.error('Error loading schedule:', error);
        document.getElementById('schedule-list').innerHTML =
            '<div class="loading">Error loading schedule</div>';
    }
}

// Display schedule
function displaySchedule(scheduleData) {
    const scheduleList = document.getElementById('schedule-list');

    if (!scheduleData || scheduleData.length === 0) {
        scheduleList.innerHTML = '<div class="loading">No episodes in this time range</div>';
        return;
    }

    scheduleList.innerHTML = scheduleData.map(episode => {
        const seasonEp = episode.seasonNumber && episode.episodeNumber
            ? `S${String(episode.seasonNumber).padStart(2, '0')}E${String(episode.episodeNumber).padStart(2, '0')}`
            : 'S??E??';

        const localTime = formatLocalTime(episode.startTime);

        return `
            <div class="schedule-item">
                <div class="schedule-time">${localTime}</div>
                <div class="schedule-details">
                    <div class="schedule-title">${episode.episodeName}</div>
                    <div class="schedule-meta">${seasonEp} • ${episode.duration} min</div>
                </div>
            </div>
        `;
    }).join('');
}

// Filter schedule by search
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

// Force refresh
async function forceRefresh() {
    const btn = document.getElementById('refresh-btn');
    btn.disabled = true;
    btn.textContent = '⏳ Refreshing...';

    try {
        await fetch(`${API_BASE_URL}/api/refresh`);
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

// Auto-refresh every 60 seconds
function startAutoRefresh() {
    setInterval(() => {
        loadCurrentEpisode();
        loadSchedule(currentScheduleHours);
    }, 60000); // 60 seconds
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    loadCurrentEpisode();
    loadSchedule(6);
    startAutoRefresh();

    console.log('🛸 Rick and Morty EPG loaded!');
});
