"""
Rick and Morty EPG - Vercel Serverless API
"""

from http.server import BaseHTTPRequestHandler
import json
import requests
from bs4 import BeautifulSoup
from datetime import datetime
import os
import re
from urllib.parse import urlparse, parse_qs

# Global schedule storage
schedule_data = {
    'schedule': [],
    'last_updated': None,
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
    if not episode:
        return None
    
    start_time = episode.get('startTime', 0)  # Already in milliseconds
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
        'startTime': start_time,  # Raw timestamp in ms for JavaScript
        'startTimeFormatted': start_dt.strftime('%I:%M %p'),
        'seriesName': episode.get('seriesName', 'Rick and Morty'),
        'description': description
    }

def ensure_data():
    if not schedule_data['schedule'] or schedule_data['last_updated'] is None:
        fetch_schedule_from_adult_swim()
        fetch_descriptions_from_tvmaze()
    elif (datetime.now() - schedule_data['last_updated']).total_seconds() > 1800:
        fetch_schedule_from_adult_swim()

# Read template file
def get_html_template():
    template_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'templates', 'index.html')
    try:
        with open(template_path, 'r', encoding='utf-8') as f:
            return f.read()
    except:
        return "<html><body><h1>Rick and Morty EPG</h1><p>Template not found</p></body></html>"

def get_static_file(filename):
    static_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'static', filename)
    try:
        with open(static_path, 'r', encoding='utf-8') as f:
            return f.read()
    except:
        return None

# Rick-style break quotes for EPG
import random
RICK_BREAK_QUOTES = [
    ("Wubba Lubba Dub Dub!", "Time to get schwifty with some snacks, Morty!"),
    ("Get Some Szechuan Sauce", "I'm driven by finding that sauce, Morty!"),
    ("Hit The Bathroom, Morty", "Don't be gross, Morty. Just go. I'll wait here."),
    ("Snack Break, B*tch!", "I turned myself into a snack, Morty! I'm Snack Riiiick!"),
    ("Commercial Break", "Nobody exists on purpose. Nobody belongs anywhere. Go get some food."),
    ("Interdimensional Snack Run", "In another dimension, you already have snacks. Think about that."),
    ("Time For Meeseeks", "Look at me! I'm Mr. Meeseeks! Get some food before I cease to exist!"),
    ("Portal To The Kitchen", "20 minute adventure, Morty. In and out. Quick snack run."),
    ("Existence Is Pain", "But snacks make it bearable. Go get some, you little turd."),
    ("Pickle Rick Break", "I'm Pickle Riiiick! Now go eat something that isn't me!"),
    ("Tiny Rick Says...", "Let me out! Let me out of this commercial break!"),
    ("Squanch Break", "I squanch my family. Go squanch some food, Morty."),
    ("Plumbus Time", "Everyone has a Plumbus. Get yours some snacks."),
    ("Bird Person Says", "It has been a challenging mating season for Bird Person. Eat."),
    ("Evil Morty's Plan", "The only way out is through... the kitchen."),
    ("Council Of Ricks", "The council decrees: snack time for all Mortys."),
    ("Blips And Chitz!", "Roy died getting snacks at age 55. Don't be like Roy."),
    ("Simple Rick's", "Come home to the taste of shattering the grand illusion."),
    ("Peace Among Worlds", "This gesture means peace. It also means get snacks."),
    ("Morty's Mindblowers", "You won't remember this break anyway, Morty."),
    ("Two Brothers...", "In a van. Getting snacks. And then a meteor hits."),
    ("Ball Fondlers Break", "The Ball Fondlers approve this snack acquisition."),
    ("Goodbye Moonmen", "The worlds can be one together. Cosmos without hatred. With snacks."),
    ("Jessica's Here!", "Just kidding Morty. Go get some food, you thirsty loser."),
    ("Gazorpazorp Says", "On Gazorpazorp, this is mandatory snack acquisition time.")
]

def generate_epg_xml():
    """Generate XMLTV format EPG with Rick-style breaks"""
    from xml.etree.ElementTree import Element, SubElement, tostring
    from xml.dom import minidom
    from datetime import timedelta
    
    tv = Element('tv')
    tv.set('generator-info-name', 'Rick and Morty EPG')
    
    # Add channel
    channel = SubElement(tv, 'channel')
    channel.set('id', 'rick-and-morty-247')
    display_name = SubElement(channel, 'display-name')
    display_name.text = 'Rick and Morty 24/7'
    
    prev_end_time = None
    quote_index = 0  # Cycle through quotes
    
    for i, episode in enumerate(schedule_data['schedule']):
        start_ms = episode.get('startTime', 0)
        duration_sec = episode.get('duration', 0)
        start_dt = datetime.fromtimestamp(start_ms / 1000)
        end_dt = start_dt + timedelta(seconds=duration_sec)
        
        # Check for gap and add break
        if prev_end_time:
            gap_seconds = (start_dt - prev_end_time).total_seconds()
            if gap_seconds > 120:  # More than 2 minutes gap
                # Add Rick break - cycle through quotes
                quote = RICK_BREAK_QUOTES[quote_index % len(RICK_BREAK_QUOTES)]
                quote_index += 1
                
                break_prog = SubElement(tv, 'programme')
                break_prog.set('channel', 'rick-and-morty-247')
                break_prog.set('start', prev_end_time.strftime('%Y%m%d%H%M%S'))
                break_prog.set('stop', start_dt.strftime('%Y%m%d%H%M%S'))
                
                break_title = SubElement(break_prog, 'title')
                break_title.set('lang', 'en')
                break_title.text = quote[0]
                
                break_desc = SubElement(break_prog, 'desc')
                break_desc.set('lang', 'en')
                break_desc.text = quote[1]
                
                break_cat = SubElement(break_prog, 'category')
                break_cat.set('lang', 'en')
                break_cat.text = 'Commercial Break'
        
        # Add episode
        programme = SubElement(tv, 'programme')
        programme.set('channel', 'rick-and-morty-247')
        programme.set('start', start_dt.strftime('%Y%m%d%H%M%S'))
        programme.set('stop', end_dt.strftime('%Y%m%d%H%M%S'))
        
        title = SubElement(programme, 'title')
        title.set('lang', 'en')
        title.text = episode.get('episodeName', 'Unknown')
        
        desc_text = EPISODE_DESCRIPTIONS.get(episode.get('episodeName'), "No description available.")
        desc = SubElement(programme, 'desc')
        desc.set('lang', 'en')
        desc.text = desc_text
        
        # Episode number
        season = episode.get('seasonNumber')
        ep_num = episode.get('episodeNumber')
        episode_name = episode.get('episodeName', 'Unknown')
        
        if (season is None or ep_num is None) and episode_name in EPISODE_LOOKUP:
            season, ep_num = EPISODE_LOOKUP[episode_name]
        
        if season and ep_num:
            episode_num = SubElement(programme, 'episode-num')
            episode_num.set('system', 'onscreen')
            episode_num.text = f'S{season:02d}E{ep_num:02d}'
        
        category = SubElement(programme, 'category')
        category.set('lang', 'en')
        category.text = 'Animation'
        
        prev_end_time = end_dt
    
    xml_str = minidom.parseString(tostring(tv)).toprettyxml(indent='  ')
    return xml_str

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed_path = urlparse(self.path)
        path = parsed_path.path
        
        # Serve static files
        if path.startswith('/static/'):
            filename = path.replace('/static/', '')
            content = get_static_file(filename)
            if content:
                if filename.endswith('.css'):
                    content_type = 'text/css'
                elif filename.endswith('.js'):
                    content_type = 'application/javascript'
                else:
                    content_type = 'text/plain'
                
                self.send_response(200)
                self.send_header('Content-Type', content_type)
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(content.encode())
                return
            else:
                self.send_response(404)
                self.end_headers()
                return
        
        # API routes
        if path == '/api/current':
            ensure_data()
            current = get_current_episode()
            next_ep = get_next_episode()
            
            response = {
                'now_playing': format_episode(current),
                'up_next': format_episode(next_ep),
                'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())
            return
        
        if path == '/api/schedule' or path.startswith('/api/schedule/'):
            ensure_data()
            
            # Check for hours parameter
            hours = 24
            if '/' in path and path != '/api/schedule':
                try:
                    hours = int(path.split('/')[-1])
                except:
                    hours = 24
            
            current_time = datetime.now().timestamp() * 1000
            end_time = current_time + (hours * 60 * 60 * 1000)
            
            filtered = []
            for episode in schedule_data['schedule']:
                start_time = episode.get('startTime', 0)
                if current_time <= start_time <= end_time:
                    filtered.append(format_episode(episode))
            
            response = {
                'schedule': filtered,
                'hours': hours,
                'total_episodes': len(filtered),
                'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())
            return
        
        if path == '/api/refresh':
            success = fetch_schedule_from_adult_swim()
            response = {
                'success': success,
                'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None,
                'total_episodes': len(schedule_data['schedule'])
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())
            return
        
        if path == '/api/status':
            response = {
                'status': 'running',
                'total_episodes': len(schedule_data['schedule']),
                'last_updated': schedule_data['last_updated'].isoformat() if schedule_data['last_updated'] else None
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())
            return
        
        # EPG XML endpoint
        if path == '/epg.xml':
            ensure_data()
            xml = generate_epg_xml()
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/xml')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(xml.encode())
            return
        
        # Home page
        ensure_data()
        html = get_html_template()
        
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(html.encode())
