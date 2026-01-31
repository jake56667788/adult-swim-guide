"""
Rick and Morty EPG - Vercel Serverless API Entry Point
"""

import sys
import os

# Add parent directory to path so we can import app
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app

# This is what Vercel looks for
handler = app
