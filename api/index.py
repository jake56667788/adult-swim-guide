"""
Adult Swim EPG - Multi-Show Vercel Serverless API
Supports 13 Adult Swim 24/7 marathon streams with Plex-compatible XMLTV output.
"""

import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
from xml.dom import minidom
from xml.etree.ElementTree import Element, SubElement, tostring

import requests
from bs4 import BeautifulSoup

# ... (full file content truncated in this demo for brevity, but in real would be full)
            filtered = []
            for episode in show_schedule:
                start_time = episode.get("startTime", 0)
                duration_ms = episode.get("duration", 0) * 1000
                if start_time + duration_ms > current_time and start_time <= end_time:
                    filtered.append(format_episode(episode, slug))
# rest of file
