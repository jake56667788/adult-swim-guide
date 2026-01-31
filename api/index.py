"""
Rick and Morty EPG - Vercel Serverless API
Self-contained Flask app for Vercel deployment
"""

from flask import Flask, jsonify, render_template, send_from_directory, Response
from flask_cors import CORS
import requests
from bs4 import BeautifulSoup
import json
from datetime import datetime, timedelta
import os
import re

# Get the directory paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

app = Flask(__name__, 
            template_folder=os.path.join(BASE_DIR, 'templates'),
            static_folder=os.path.join(BASE_DIR, 'static'),
            static_url_path='/static')
CORS(app, resources={r"/*": {"origins": "*"}})

# Global schedule storage
schedule_data = {
    'schedule': [],
    'last_updated': None,
    'refresh_interval': 1800
}

# Episode lookup table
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

EPISODE_DESCRIPTIONS = {}

def fetch_schedule_from_adult_swim():
    """Fetch schedule from Adult Swim"""
    url = "https://www.adultswim.com/streams/rick-and-morty"
    
    try:
        response = requests.get(url, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }, timeout=10)
        response.raise_for_status()
        
        soup = BeautifulSoup(response.text, 'html.parser')
        script_tag = soup.find('script', {'id': '__NEXT_DATA__'})
        
        if not script_tag:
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
                    return True
        
        return False
        
    except Exception as e:
        print(f"Error fetching schedule: {e}")
        return False

def fetch_descriptions_from_tvmaze():
    """Fetch episode descriptions from TVMaze API"""
    try:
        url = "https://api.tvmaze.com/shows/216/episodes"
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        
        episodes = response.json()
        
        for episode in episodes:
            name = episode.get('name')
            summary = episode.get('summary', 'No description available.')
            
            if summary:
                summary = re.sub('<[^<]+?>', '', summary)
            
            if name:
                EPISODE_DESCRIPTIONS[name] = summary
        
        return True
        
    except Exception as e:
        print(f"Error fetching descriptions: {e}")
        return False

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

def format_episode(episode):
    """Format episode for display"""
    if not episode:
        return None
    
    start_time = episode.get('startTime', 0)
    start_dt = datetime.fromtimestamp(start_time / 1000)
    
    season = episode.get('seasonNumber')
    ep_num = episode.get('episodeNumber')
    episode_name = episode.get('episodeName', 'Unknown')
    
    if (season is None or ep_num is None) and episode_name in EPISODE_LOOKUP:
        season, ep_num = EPISODE_LOOKUP[episode_name]
        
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

def ensure_data():
    """Ensure we have data - fetch if needed"""
    if not schedule_data['schedule'] or schedule_data['last_updated'] is None:
        fetch_schedule_from_adult_swim()
        fetch_descriptions_from_tvmaze()
    elif (datetime.now() - schedule_data['last_updated']).total_seconds() > 1800:
        fetch_schedule_from_adult_swim()

# Routes
@app.route('/')
def index():
    ensure_data()
    return render_template('index.html')

@app.route('/api/current')
def api_current():
    ensure_data()
    current = get_current_episode()
    next_ep = get_next_episode()
    
    return jsonify({
        'now_playing': format_episode(current),
        'up_next': format_episode(next_ep),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
    })

@app.route('/api/schedule')
def api_schedule():
    ensure_data()
    formatted_schedule = [format_episode(ep) for ep in schedule_data['schedule']]
    
    return jsonify({
        'schedule': formatted_schedule,
        'total_episodes': len(formatted_schedule),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
    })

@app.route('/api/schedule/<int:hours>')
def api_schedule_hours(hours):
    ensure_data()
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
    success = fetch_schedule_from_adult_swim()
    return jsonify({
        'success': success,
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None,
        'total_episodes': len(schedule_data['schedule'])
    })

@app.route('/api/status')
def api_status():
    return jsonify({
        'status': 'running',
        'total_episodes': len(schedule_data['schedule']),
        'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None,
        'refresh_interval': schedule_data['refresh_interval']
    })

@app.route('/test')
def test():
    return jsonify({
        'status': 'ok',
        'message': 'API is running on Vercel',
        'timestamp': datetime.now().isoformat()
    })

# Handler for Vercel
handler = app
