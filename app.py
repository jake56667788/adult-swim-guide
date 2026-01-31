"""
Rick and Morty EPG Web Server
Flask-based server with auto-refresh and REST API
"""

from flask import Flask, jsonify, render_template, send_from_directory
from flask_cors import CORS
import requests
from bs4 import BeautifulSoup
import json
from datetime import datetime, timedelta
import threading
import time
import os

# Get the directory where app.py lives
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, 
            template_folder=os.path.join(BASE_DIR, 'templates'),
            static_folder=os.path.join(BASE_DIR, 'static'),
            static_url_path='/static')
CORS(app, resources={r"/*": {"origins": "*"}})

# Print debug information on startup
print("🔍 Debug: API routes configured:")
print("  - /api/current")
print("  - /api/schedule/<hours>")
print("  - /api/refresh")
print("  - /api/status")

# Global schedule storage
schedule_data = {
    'schedule': [],
    'last_updated': None,
    'refresh_interval': 1800  # 30 minutes in seconds
}

def fetch_schedule_from_adult_swim():
    """Fetch schedule from Adult Swim"""
    url = "https://www.adultswim.com/streams/rick-and-morty"
    
    try:
        print(f"🔄 Fetching schedule from Adult Swim... ({datetime.now().strftime('%Y-%m-%d %H:%M:%S')})")
        
        response = requests.get(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }, timeout=10)
        response.raise_for_status()
        
        soup = BeautifulSoup(response.text, 'html.parser')
        script_tag = soup.find('script', {'id': '__NEXT_DATA__'})
        
        if not script_tag:
            print("❌ Could not find schedule data")
            return False
        
        data = json.loads(script_tag.string)
        redux_state = data.get('props', {}).get('__REDUX_STATE__', {})
        marathon_data = redux_state.get('marathon', {})
        
        if marathon_data:
            for key in marathon_data.keys():
                schedule = marathon_data[key]
                if schedule and isinstance(schedule, list) and len(schedule) > 0:
                    schedule_data['schedule'] = schedule
                    schedule_data['last_updated'] = datetime.now()
                    print(f"✅ Fetched {len(schedule)} episodes")
                    return True
        
        print("❌ No schedule found")
        return False
        
    except Exception as e:
        print(f"❌ Error fetching schedule: {e}")
        return False

def auto_refresh_worker():
    """Background worker to auto-refresh schedule"""
    while True:
        try:
            # Check if we need to refresh
            if schedule_data['last_updated'] is None:
                fetch_schedule_from_adult_swim()
            else:
                time_since_update = (datetime.now() - schedule_data['last_updated']).total_seconds()
                if time_since_update >= schedule_data['refresh_interval']:
                    fetch_schedule_from_adult_swim()
            
            # Sleep for 5 minutes before checking again
            time.sleep(300)
        except Exception as e:
            print(f"❌ Error in auto-refresh worker: {e}")
            time.sleep(60)

def get_current_episode():
    """Get currently playing episode"""
    if not schedule_data['schedule']:
        return None
    
    current_time = datetime.now().timestamp() * 1000
    
    for episode in schedule_data['schedule']:
        start_time = episode.get('startTime', 0)
        duration = episode.get('duration', 0) * 1000
        end_time = start_time + duration
        
        if start_time <= current_time < end_time:
            return episode
    
    return None

def get_next_episode():
    """Get next episode"""
    if not schedule_data['schedule']:
        return None
    
    current_time = datetime.now().timestamp() * 1000
    
    for i, episode in enumerate(schedule_data['schedule']):
        start_time = episode.get('startTime', 0)
        duration = episode.get('duration', 0) * 1000
        end_time = start_time + duration
        
        if start_time <= current_time < end_time:
            if i + 1 < len(schedule_data['schedule']):
                return schedule_data['schedule'][i + 1]
            break
    
    return None

# Episode lookup table for missing season/episode data
EPISODE_LOOKUP = {
    "Pilot": (1, 1), "Lawnmower Dog": (1, 2), "Anatomy Park": (1, 3),
    "M. Night Shaym-Aliens!": (1, 4), "Meeseeks and Destroy": (1, 5),
    "Rick Potion #9": (1, 6), "Raising Gazorpazorp": (1, 7),
    "Rixty Minutes": (1, 8), "Something Ricked This Way Comes": (1, 9),
    "Close Rick-Counters of the Rick Kind": (1, 10), "Ricksy Business": (1, 11),
    "A Rickle in Time": (2, 1), "Mortynight Run": (2, 2),
    "Auto Erotic Assimilation": (2, 3), "Total Rickall": (2, 4),
    "Get Schwifty": (2, 5), "The Ricks Must Be Crazy": (2, 6),
    "Big Trouble in Little Sanchez": (2, 7), "Interdimensional Cable 2: Tempting Fate": (2, 8),
    "Look Who's Purging Now": (2, 9), "The Wedding Squanchers": (2, 10),
    "The Rickshank Rickdemption": (3, 1), "Rickmancing the Stone": (3, 2),
    "Pickle Rick": (3, 3), "Vindicators 3: The Return of Worldender": (3, 4),
    "The Whirly Dirly Conspiracy": (3, 5), "Rest and Ricklaxation": (3, 6),
    "The Ricklantis Mixup": (3, 7), "Morty's Mind Blowers": (3, 8),
    "The ABC's of Beth": (3, 9), "The Rickchurian Mortydate": (3, 10),
    "Edge of Tomorty: Rick Die Rickpeat": (4, 1), "The Old Man and the Seat": (4, 2),
    "One Crew Over the Crewcoo's Morty": (4, 3), "Claw and Hoarder: Special Ricktim's Morty": (4, 4),
    "Rattlestar Ricklactica": (4, 5), "Never Ricking Morty": (4, 6),
    "Promortyus": (4, 7), "The Vat of Acid Episode": (4, 8),
    "Childrick of Mort": (4, 9), "Star Mort Rickturn of the Jerri": (4, 10),
    "Mort Dinner Rick Andre": (5, 1), "Mortyplicity": (5, 2),
    "A Rickconvenient Mort": (5, 3), "Rickdependence Spray": (5, 4),
    "Amortycan Grickfitti": (5, 5), "Rick & Morty's Thanksploitation Spectacular": (5, 6),
    "Gotron Jerrysis Rickvangelion": (5, 7), "Rickternal Friendshine of the Spotless Mort": (5, 8),
    "Forgetting Sarick Mortshall": (5, 9), "Rickmurai Jack": (5, 10)
}

# Episode Descriptions (populated from TVMaze API on startup)
EPISODE_DESCRIPTIONS = {}

def fetch_descriptions_from_tvmaze():
    """Fetch episode descriptions from TVMaze API"""
    try:
        print("🔄 Fetching episode descriptions from TVMaze...")
        url = "https://api.tvmaze.com/shows/216/episodes"  # Rick and Morty show ID
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        
        episodes = response.json()
        
        # Map episode names to summaries
        import re
        for episode in episodes:
            name = episode.get('name')
            summary = episode.get('summary', 'No description available.')
            
            # Strip HTML tags from summary
            if summary:
                summary = re.sub('<[^<]+?>', '', summary)
            
            if name:
                EPISODE_DESCRIPTIONS[name] = summary
        
        print(f"✅ Fetched {len(EPISODE_DESCRIPTIONS)} episode descriptions from TVMaze")
        return True
        
    except Exception as e:
        print(f"❌ Error fetching descriptions from TVMaze: {e}")
        print("⚠️ Continuing without descriptions...")
        return False

def format_episode(episode):
    """Format episode for display"""
    if not episode:
        return None
    
    start_time = episode.get('startTime', 0)
    start_dt = datetime.fromtimestamp(start_time / 1000)
    
    # Get season and episode numbers
    season = episode.get('seasonNumber')
    ep_num = episode.get('episodeNumber')
    episode_name = episode.get('episodeName', 'Unknown')
    
    # If missing, try to look up by episode name
    if (season is None or ep_num is None) and episode_name in EPISODE_LOOKUP:
        season, ep_num = EPISODE_LOOKUP[episode_name]
        
    # Get description
    description = EPISODE_DESCRIPTIONS.get(episode_name, "No description available.")
    
    return {
        'episodeName': episode_name,
        'seasonNumber': season,
        'episodeNumber': ep_num,
        'duration': int(episode.get('duration', 0) / 60),
        'startTime': start_dt.isoformat(),
        'startTimeFormatted': start_dt.strftime('%I:%M %p'),
        'seriesName': episode.get('seriesName', 'Rick and Morty'),
        'description': description
    }

# API Routes
@app.route('/api/current')
def api_current():
    """Get current and next episode"""
    current = get_current_episode()
    next_ep = get_next_episode()
    
    return jsonify({
        'now_playing': format_episode(current),
        'up_next': format_episode(next_ep),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
    })

@app.route('/api/schedule')
def api_schedule():
    """Get full schedule"""
    formatted_schedule = [format_episode(ep) for ep in schedule_data['schedule']]
    
    return jsonify({
        'schedule': formatted_schedule,
        'total_episodes': len(formatted_schedule),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
    })

@app.route('/api/schedule/<int:hours>')
def api_schedule_hours(hours):
    """Get schedule for next N hours"""
    current_time = datetime.now().timestamp() * 1000
    end_time = current_time + (hours * 60 * 60 * 1000)
    
    filtered = []
    for episode in schedule_data['schedule']:
        start_time = episode.get('startTime', 0)
        if current_time <= start_time <= end_time:
            filtered.append(format_episode(episode))
    
    return jsonify({
        'schedule': filtered,
        'hours': hours,
        'total_episodes': len(filtered),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
    })

@app.route('/api/refresh')
def api_refresh():
    """Force refresh schedule"""
    success = fetch_schedule_from_adult_swim()
    return jsonify({
        'success': success,
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None,
        'total_episodes': len(schedule_data['schedule'])
    })

@app.route('/api/debug')
def api_debug():
    """Debug time synchronization"""
    current_time_ms = datetime.now().timestamp() * 1000
    current_dt = datetime.now()
    
    debug_info = {
        'server_time_local': current_dt.strftime('%Y-%m-%d %H:%M:%S'),
        'server_timestamp_ms': current_time_ms,
        'schedule_count': len(schedule_data['schedule']),
        'episodes_debug': []
    }
    
    # Check first 3 episodes
    for i, ep in enumerate(schedule_data['schedule'][:3]):
        start_ms = ep.get('startTime', 0)
        duration_ms = ep.get('duration', 0) * 1000
        end_ms = start_ms + duration_ms
        
        start_dt = datetime.fromtimestamp(start_ms / 1000)
        end_dt = datetime.fromtimestamp(end_ms / 1000)
        
        is_current = start_ms <= current_time_ms < end_ms
        
        debug_info['episodes_debug'].append({
            'index': i,
            'name': ep.get('episodeName'),
            'start_time': start_dt.strftime('%Y-%m-%d %H:%M:%S'),
            'end_time': end_dt.strftime('%Y-%m-%d %H:%M:%S'),
            'start_ms': start_ms,
            'end_ms': end_ms,
            'is_current': is_current,
            'time_diff_minutes': (start_ms - current_time_ms) / 1000 / 60
        })
        
    return jsonify(debug_info)

@app.route('/epg.xml')
def epg_xml():
    """Generate XMLTV format EPG"""
    from xml.etree.ElementTree import Element, SubElement, tostring
    from xml.dom import minidom
    
    # Create root element
    tv = Element('tv')
    tv.set('generator-info-name', 'Rick and Morty EPG')
    tv.set('generator-info-url', 'http://localhost:5000')
    
    # Add channel
    channel = SubElement(tv, 'channel')
    channel.set('id', 'rick-and-morty-247')
    
    display_name = SubElement(channel, 'display-name')
    display_name.text = 'Rick and Morty 24/7'
    
    icon = SubElement(channel, 'icon')
    icon.set('src', 'https://media.cdn.adultswim.com/uploads/20210914/219141616186-1910281358343-RAM.jpg')
    
    # Add programmes
    for episode in schedule_data['schedule']:
        programme = SubElement(tv, 'programme')
        programme.set('channel', 'rick-and-morty-247')
        
        # Format times for XMLTV (YYYYMMDDHHmmss +0000)
        start_time = episode.get('startTime', 0)
        start_dt = datetime.fromtimestamp(start_time / 1000)
        duration_seconds = episode.get('duration', 0)
        end_dt = start_dt + timedelta(seconds=duration_seconds)
        
        programme.set('start', start_dt.strftime('%Y%m%d%H%M%S %z').strip() or start_dt.strftime('%Y%m%d%H%M%S'))
        programme.set('stop', end_dt.strftime('%Y%m%d%H%M%S %z').strip() or end_dt.strftime('%Y%m%d%H%M%S'))
        
        # Title
        title = SubElement(programme, 'title')
        title.set('lang', 'en')
        title.text = episode.get('episodeName', 'Unknown')
        
        # Description
        desc_text = EPISODE_DESCRIPTIONS.get(episode.get('episodeName'), "No description available.")
        desc = SubElement(programme, 'desc')
        desc.set('lang', 'en')
        desc.text = desc_text
        
        # Episode number
        season = episode.get('seasonNumber')
        ep_num = episode.get('episodeNumber')
        episode_name = episode.get('episodeName', 'Unknown')
        
        # Look up missing data
        if (season is None or ep_num is None) and episode_name in EPISODE_LOOKUP:
            season, ep_num = EPISODE_LOOKUP[episode_name]
        
        if season and ep_num:
            episode_num = SubElement(programme, 'episode-num')
            episode_num.set('system', 'xmltv_ns')
            # XMLTV format: season.episode.part (all 0-indexed)
            episode_num.text = f'{season-1}.{ep_num-1}.0/1'
            
            # Also add onscreen format
            episode_num_onscreen = SubElement(programme, 'episode-num')
            episode_num_onscreen.set('system', 'onscreen')
            episode_num_onscreen.text = f'S{season:02d}E{ep_num:02d}'
        
        # Category
        category = SubElement(programme, 'category')
        category.set('lang', 'en')
        category.text = 'Animation'
        
        # Series
        series_title = SubElement(programme, 'sub-title')
        series_title.set('lang', 'en')
        series_title.text = 'Rick and Morty'
    
    # Convert to pretty XML string
    xml_str = minidom.parseString(tostring(tv)).toprettyxml(indent='  ')
    
    return xml_str, 200, {'Content-Type': 'application/xml'}

@app.route('/api/status')
def api_status():
    """Get server status"""
    return jsonify({
        'status': 'running',
        'total_episodes': len(schedule_data['schedule']),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None,
        'refresh_interval': schedule_data['refresh_interval']
    })

# Web Routes
@app.route('/')
def index():
    """Serve main page"""
    return render_template('index.html')

@app.route('/test')
def test():
    """Simple test endpoint"""
    return jsonify({
        'status': 'ok',
        'message': 'API is running',
        'timestamp': datetime.now().isoformat(),
        'routes': [
            '/api/current',
            '/api/schedule/<hours>',
            '/api/refresh',
            '/api/status',
            '/test'
        ]
    })


# Initialize on startup (runs for both Gunicorn and python app.py)
def init_app():
    """Initialize the application - fetch data and start background worker"""
    print("🚀 Server starting initialization...")
    fetch_schedule_from_adult_swim()
    fetch_descriptions_from_tvmaze()
    
    # Start auto-refresh worker in background (skip for serverless)
    if os.environ.get('VERCEL') != '1':
        if not any(t.name == 'RefreshWorker' for t in threading.enumerate()):
            refresh_thread = threading.Thread(target=auto_refresh_worker, name='RefreshWorker', daemon=True)
            refresh_thread.start()
            print("✅ Auto-refresh worker started")

# Initialize only once
init_app()

if __name__ == '__main__':
    # Get port from environment variable (for Render/Heroku) or use 5000
    port = int(os.environ.get('PORT', 5000))
    
    print(f"🌐 Server running on http://0.0.0.0:{port}")
    app.run(host='0.0.0.0', port=port, debug=False)
