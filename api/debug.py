"""Read-only debug endpoint. Usage: /api/debug?show=rick-and-morty
Shows what the scraper sees in the Adult Swim page data. Delete when done.
"""

import json
import re
import time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

import requests
from bs4 import BeautifulSoup


def iso_et(ms):
    try:
        dt = datetime.fromtimestamp(ms / 1000, tz=timezone.utc) - timedelta(hours=5)
        return dt.strftime("%Y-%m-%d %H:%M:%S ET")
    except Exception:
        return str(ms)


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        params = parse_qs(urlparse(self.path).query)
        slug = re.sub(r"[^a-z0-9-]", "", params.get("show", ["rick-and-morty"])[0])
        url = f"https://www.adultswim.com/streams/{slug}"
        out = {"url": url}
        now_ms = time.time() * 1000
        out["server_now"] = iso_et(now_ms)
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
            soup = BeautifulSoup(html, "html.parser")
            tag = soup.find("script", {"id": "__NEXT_DATA__"})
            out["has_NEXT_DATA"] = bool(tag)
            if tag:
                data = json.loads(tag.string)
                marathon = (
                    data.get("props", {}).get("__REDUX_STATE__", {}).get("marathon", {})
                )
                out["marathon_keys"] = {}
                for key, val in marathon.items():
                    info = {"type": type(val).__name__}
                    if isinstance(val, list):
                        info["len"] = len(val)
                        if val and isinstance(val[0], dict):
                            info["item_keys"] = list(val[0].keys())
                            info["first"] = {
                                "name": val[0].get("episodeName"),
                                "start": iso_et(val[0].get("startTime", 0)),
                            }
                            info["last"] = {
                                "name": val[-1].get("episodeName"),
                                "start": iso_et(val[-1].get("startTime", 0)),
                            }
                            for i, ep in enumerate(val):
                                s = ep.get("startTime", 0)
                                e = s + ep.get("duration", 0) * 1000
                                if s <= now_ms < e:
                                    info["covers_now"] = {
                                        "index": i,
                                        "name": ep.get("episodeName"),
                                        "start": iso_et(s),
                                        "duration_s": ep.get("duration"),
                                    }
                                    break
                    elif isinstance(val, dict):
                        info["dict_keys"] = list(val.keys())[:20]
                    else:
                        info["value"] = str(val)[:200]
                    out["marathon_keys"][key] = info
                out["redux_top_keys"] = list(
                    data.get("props", {}).get("__REDUX_STATE__", {}).keys()
                )[:30]
            else:
                out["counts"] = {
                    k: html.count(k) for k in ["episodeName", "startTime", "marathon"]
                }
                i = html.find("episodeName")
                if i != -1:
                    j = html.rfind("<script", 0, i)
                    out["enclosing_script_tag"] = (
                        html[j : html.find(">", j) + 1][:300] if j != -1 else None
                    )
                    out["snippet"] = html[max(0, i - 300) : i + 500]
        except Exception as e:
            out["error"] = str(e)

        body = json.dumps(out, indent=2).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)
