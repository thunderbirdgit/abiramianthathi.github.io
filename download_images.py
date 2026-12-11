#!/usr/bin/env python3
import os
import ssl
import time
import urllib.error
import urllib.request

IMAGES = [
    ("images/kamakshi-garbhalayam.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Kamakshi%20Ambal%20in%20Garbhalayam.jpg"),
    ("images/kamakshi-moolavar-kanchi.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Kamakshi%20moolavar%20kanchi.jpg"),
    ("images/bangaru-kamakshi.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Idol-of-bangaru-kamakshi.jpg"),
    ("images/meenakshi-deity-madurai-1.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Image%20of%20a%20deity%2C%20Meenakshi%20Temple%2C%20Madurai%20%281%29%20%2837470095826%29.jpg"),
    ("images/meenakshi-statue.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Statue%20of%20Meenakshi.jpg"),
    ("images/meenakshi-deity-madurai-6.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Image%20of%20a%20deity%2C%20Meenakshi%20Temple%2C%20Madurai%20%286%29%20%2837487009322%29.jpg"),
    ("images/chinnamanali-mariamman-deity.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Chinnamanali%20Mariamman%20Deity.JPG"),
    ("images/mahasakthi-mariamman-murti.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Mahasakthi%20Mariamman%20%28%20Make-up%29.jpg"),
    ("images/devi-tripura-sundari-idol.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Idol%20of%20Devi%20Tripura%20Sundari.JPG"),
    ("images/tripura-sundari-idol.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Idol%20of%20Tripura%20Sundari.JPG"),
    ("images/tripurasundari-devi-idol.jpg", "https://commons.wikimedia.org/wiki/Special:FilePath/Idol%20of%20Tripurasundari%20Devi.jpg"),
]

USER_AGENT = "AbiramiAnthathiExplorer/1.0 (local-dev-fetcher; python-urllib)"
REQUEST_DELAY_SEC = 5.0
MAX_RETRIES = 4


def build_ssl_context():
    try:
        import certifi
        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def fetch_with_backoff(url, ssl_context):
    for attempt in range(MAX_RETRIES):
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "image/*,*/*;q=0.8",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=45, context=ssl_context) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < MAX_RETRIES - 1:
                retry_after = exc.headers.get("Retry-After") if exc.headers else None
                try:
                    wait_sec = max(float(retry_after), 8.0 * (attempt + 1))
                except (TypeError, ValueError):
                    wait_sec = 10.0 * (2 ** attempt)
                print(f"Rate-limited (429). Waiting {wait_sec:.0f}s before retry {attempt + 1}/{MAX_RETRIES - 1}...")
                time.sleep(wait_sec)
                continue
            raise


def main():
    ssl_context = build_ssl_context()
    os.makedirs("images", exist_ok=True)

    for idx, (out_path, url) in enumerate(IMAGES):
        if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
            print(f"Skipping {out_path} (already exists, {os.path.getsize(out_path)} bytes)")
            continue

        if idx > 0:
            time.sleep(REQUEST_DELAY_SEC)

        try:
            data = fetch_with_backoff(url, ssl_context)
            with open(out_path, "wb") as f:
                f.write(data)
            print(f"Downloaded {out_path} ({len(data)} bytes)")
        except Exception as exc:
            print(f"Failed {out_path}: {exc}")


if __name__ == "__main__":
    main()
