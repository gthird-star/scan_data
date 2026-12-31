import subprocess
import re
import os
import time
import requests
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

SUPABASE_URL = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")

def update_supabase_worker_url(url: str):
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("[Tunnel] Supabase credentials not found in .env, skipping auto-sync.")
        return False
    
    rest_url = f"{SUPABASE_URL}/rest/v1/app_config"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    payload = {
        "key": "worker_url",
        "value": url,
        "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    }

    try:
        res = requests.post(rest_url, headers=headers, json=payload, timeout=10)
        if res.status_code in (200, 201, 204):
            print(f"[Tunnel] Successfully updated Supabase app_config worker_url to: {url}")
            return True
        else:
            print(f"[Tunnel] Failed to update Supabase: {res.status_code} - {res.text}")
            return False
    except Exception as e:
        print(f"[Tunnel] Error posting worker url to Supabase: {e}")
        return False

def main():
    print("[Tunnel] Starting Cloudflare Tunnel on http://localhost:8000 ...")
    cmd = ["cloudflared", "tunnel", "--url", "http://localhost:8000"]
    
    process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    
    url_pattern = re.compile(r'https://[a-zA-Z0-9-]+\.trycloudflare\.com')
    found_url = False

    try:
        for line in process.stdout:
            print(line, end='')
            if not found_url:
                match = url_pattern.search(line)
                if match:
                    tunnel_url = match.group(0)
                    found_url = True
                    print(f"\n[Tunnel] -> Captured Cloudflare URL: {tunnel_url}\n")
                    update_supabase_worker_url(tunnel_url)
    except KeyboardInterrupt:
        process.terminate()

if __name__ == "__main__":
    main()
