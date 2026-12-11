"""Read-only debug endpoint: shows what the scraper sees on an Adult Swim stream page.
Usage: /api/debug?show=rick-and-morty
Delete this file when done.
"""

import json
import re
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

import requests


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        params = parse_qs(urlparse(self.path).query)
        slug = params.get("show", ["rick-and-morty"])[0]
        slug = re.sub(r"[^a-z0-9-]", "", slug)
        url = f"https://www.adultswim.com/streams/{slug}"
        out = {"url": url}
        try:
            r = requests.get(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                },
                timeout=15,
            )
            html = r.text
            out["status"] = r.status_code
            out["length"] = len(html)
            out["has_NEXT_DATA"] = "__NEXT_DATA__" in html
            out["has_REDUX_STATE"] = "__REDUX_STATE__" in html
            out["counts"] = {
                k: html.count(k)
                for k in ["episodeName", "startTime", "marathon", "seriesName", "duration"]
            }
            out["script_tags_with_id_or_type"] = re.findall(
                r"<script[^>]*(?:id|type)=[^>]*>", html
            )[:30]
            snippets = {}
            for key in ["episodeName", "startTime"]:
                i = html.find(key)
                if i != -1:
                    snippets[key] = html[max(0, i - 400) : i + 600]
                    # nearest preceding <script ...> opening tag
                    j = html.rfind("<script", 0, i)
                    if j != -1:
                        snippets[key + "_enclosing_script_tag"] = html[
                            j : html.find(">", j) + 1
                        ][:300]
            out["snippets"] = snippets
        except Exception as e:
            out["error"] = str(e)

        body = json.dumps(out, indent=2).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)
