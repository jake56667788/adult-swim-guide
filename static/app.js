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

// Rick-style break quotes
const RICK_BREAK_QUOTES = [
    { title: "Wubba Lubba Dub Dub!", desc: "Time to get schwifty with some snacks" },
    { title: "Get Some Szechuan Sauce", desc: "I'm driven by finding that sauce, Morty" },
    { title: "Hit The Bathroom, Morty", desc: "Don't be gross, Morty. Just go." },
    { title: "Snack Break, B*tch!", desc: "I turned myself into a snack, Morty!" },
    { title: "Commercial Break", desc: "Nobody exists on purpose. Go get food." },
    { title: "Interdimensional Snack Run", desc: "In another dimension, you already have snacks" },
    { title: "Time For Meeseeks", desc: "Look at me! I'm Mr. Meeseeks! Get some food!" },
    { title: "Portal To The Kitchen", desc: "20 minute adventure, in and out" },
    { title: "Existence Is Pain", desc: "But snacks make it bearable. Go get some." },
    { title: "Pickle Rick Break", desc: "I'm Pickle Riiiick! Now go eat something" },
    { title: "Tiny Rick Says...", desc: "Let me out! Let me out of this commercial!" },
    { title: "Squanch Break", desc: "I squanch my family. Go squanch some food." },
    { title: "Plumbus Time", desc: "Everyone has a Plumbus. Get yours some snacks." },
    { title: "Bird Person Says", desc: "It has been a challenging mating season. Eat." },
    { title: "Evil Morty's Plan", desc: "The only way out is through... the kitchen" },
    { title: "Council Of Ricks", desc: "The council decrees: snack time, Mortys" },
    { title: "Blips And Chitz!", desc: "Roy died getting snacks. Don't be like Roy." },
    { title: "Simple Rick's", desc: "Come home to the taste of shattering expectations" },
    { title: "Peace Among Worlds", desc: "This means peace. Also means get snacks." },
    { title: "Morty's Mindblowers", desc: "You won't remember this break anyway" },
    { title: "Two Brothers...", desc: "In a van. Getting snacks. It's just two brothers." },
    { title: "Ball Fondlers Break", desc: "The Ball Fondlers approve this snack message" },
    { title: "Goodbye Moonmen", desc: "The worlds can be one together. With snacks." },
    { title: "Jessica's Here!", desc: "Just kidding Morty. Go get some food, loser." },
    { title: "Gazorpazorp Says", desc: "On Gazorpazorp, this is snack acquisition time" }
];

function getRandomRickQuote() {
    return RICK_BREAK_QUOTES[Math.floor(Math.random() * RICK_BREAK_QUOTES.length)];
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

// Display schedule with break detection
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
            : 'S??E??';

        const localTime = formatLocalTime(episode.startTime);

        // Check for gap before this episode (except first one)
        if (i > 0) {
            const prevEpisode = scheduleData[i - 1];
            const prevEndTime = getEndTime(prevEpisode);
            const currentStartTime = getStartTimeMs(episode.startTime);
            const gapMinutes = (currentStartTime - prevEndTime) / 1000 / 60;

            // If gap is more than 2 minutes, show a break
            if (gapMinutes > 2) {
                const rickQuote = getRandomRickQuote();
                html += `
                    <div class="schedule-item schedule-break">
                        <div class="schedule-time">🍿</div>
                        <div class="schedule-details">
                            <div class="schedule-title">${rickQuote.title}</div>
                            <div class="schedule-meta">${rickQuote.desc} • ~${Math.round(gapMinutes)} min</div>
                        </div>
                    </div>
                `;
            }
        }

        html += `
            <div class="schedule-item">
                <div class="schedule-time">${localTime}</div>
                <div class="schedule-details">
                    <div class="schedule-title">${episode.episodeName}</div>
                    <div class="schedule-meta">${seasonEp} • ${episode.duration} min</div>
                </div>
            </div>
        `;
    }

    scheduleList.innerHTML = html;
}

// Helper to get start time in milliseconds
function getStartTimeMs(timeValue) {
    if (typeof timeValue === 'number') return timeValue;
    let str = timeValue;
    if (!str.endsWith('Z') && !str.includes('+') && !str.includes('-', 10)) {
        str = str + 'Z';
    }
    return new Date(str).getTime();
}

// Helper to get end time of an episode in milliseconds
function getEndTime(episode) {
    const startMs = getStartTimeMs(episode.startTime);
    const durationMs = episode.duration * 60 * 1000; // duration is in minutes
    return startMs + durationMs;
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
