import subprocess
import re
import os
import time
import requests
from pathlib import Path
from dotenv import load_dotenv

# Explicitly load .env from python-worker folder or fallback to parent root
env_path = Path(__file__).resolve().parent / '.env'
if not env_path.exists():
    env_path = Path(__file__).resolve().parent.parent / '.env'

load_dotenv(dotenv_path=env_path)

SUPABASE_URL = os.getenv("NEXT_PUBLIC_SUPABASE_URL") or os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")

print(f"[Tunnel Debug] Loaded .env from: {env_path}")
print(f"[Tunnel Debug] SUPABASE_URL present: {bool(SUPABASE_URL)}")
print(f"[Tunnel Debug] SUPABASE_KEY present: {bool(SUPABASE_KEY)}")

def update_supabase_worker_url(url: str):
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("[Tunnel Error] Supabase credentials missing! Cannot update app_config.")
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

    print(f"[Tunnel Debug] Sending POST to {rest_url} with payload: {payload}")

    try:
        res = requests.post(rest_url, headers=headers, json=payload, timeout=10)
        print(f"[Tunnel Debug] Supabase response status: {res.status_code}")
        print(f"[Tunnel Debug] Supabase response body: {res.text}")

        if res.status_code in (200, 201, 204):
            print(f"[Tunnel] Successfully updated Supabase app_config worker_url to: {url}")
            return True
        else:
            print(f"[Tunnel Error] Failed to update Supabase: {res.status_code} - {res.text}")
            return False
    except Exception as e:
        print(f"[Tunnel Error] Exception posting worker url to Supabase: {e}")
        return False

def main():
    print("[Tunnel] Starting Cloudflare Tunnel on http://localhost:8000 ...")
    cmd = ["cloudflared", "tunnel", "--url", "http://localhost:8000"]
    
    process = subprocess.Popen(
        cmd, 
        stdout=subprocess.PIPE, 
        stderr=subprocess.STDOUT, 
        text=True, 
        bufsize=1,
        encoding='utf-8',
        errors='replace'
    )
    
    url_pattern = re.compile(r'https://[a-zA-Z0-9-]+\.trycloudflare\.com')
    found_url = False

    try:
        if process.stdout:
            for line in process.stdout:
                print(line, end='', flush=True)
                if not found_url:
                    match = url_pattern.search(line)
                    if match:
                        tunnel_url = match.group(0)
                        found_url = True
                        print(f"\n[Tunnel] -> Captured Cloudflare URL: {tunnel_url}\n", flush=True)
                        update_supabase_worker_url(tunnel_url)
    except KeyboardInterrupt:
        process.terminate()

if __name__ == "__main__":
    main()
