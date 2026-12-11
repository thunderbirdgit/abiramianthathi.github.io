# Abirami Anthathi Visual Explorer

Interactive static web application covering the **Kaappu** and **Stanzas 1–10** of *Abirami Anthathi*.

## Fast Local Images (Top Tamil Nadu Deities)

Because the zip creation sandbox does not have outbound internet access to pre-download external photos into the archive, this build (`v13`) is configured to load images **locally from `images/`** first (`templeLocalPath` in `data.js`), with a fallback to Wikimedia Commons if a local file hasn't been downloaded yet.

1. Run the included downloader once inside `abirami-anthathi-explorer/`:
   ```bash
   python3 download_images.py
   ```
2. Once downloaded into `images/`, `visuals.js` loads every image straight from your local disk with zero internet lag.

## Credits

- Reference & devotional source link: https://valmikiramayanam.in/?p=6348
- Tamil Nadu deity images sourced from Wikimedia Commons (including Kamakshi Ambal, Meenakshi Amman, Mariamman, Kanyakumari Bhagavathy Amman, Angala Parameswary Amman, Muthumari Amman, and Adhiparasakthi; individual source links and credits are shown below each image and in `data.js`).

## MP3 Audio & 2-Second Pause Behavior

- `data.js` points every stanza to `audio/kaappu.mp3` and `audio/verse-01.mp3` through `audio/verse-10.mp3`.
- Place your `.mp3` files inside `audio/` matching those exact filenames (`kaappu.mp3`, `verse-01.mp3`, `verse-02.mp3`, ..., `verse-10.mp3`).
- `audio.js` plays each `.mp3` through `<audio id="verse-audio">`, waits **2 seconds** (`INTER_VERSE_PAUSE_MS = 2000`) when a verse ends, and advances to the next verse with system voice (`window.speechSynthesis`) disabled.

## Run on Localhost

1. Extract this archive into a folder.
2. Download the local deity images:
   ```bash
   python3 download_images.py
   ```
3. Start a local static server on port `4173`:
   ```bash
   python3 -m http.server 4173
   ```
4. Open **http://localhost:4173** in your browser.
