#!/usr/bin/env bash
set -euo pipefail

INPUT_FILE="kaappu.mp3"
OUTPUT_DIR="abhirami_split"
mkdir -p "$OUTPUT_DIR"

# Format: "filename|start_time|end_time"
SEGMENTS=(
  "kaappu|00:00:00|00:00:20"
  "verse-01|00:00:20|00:00:38"
  "verse-02|00:00:38|00:00:57.600"
  "verse-03|00:00:57.700|00:01:15.600"
  "verse-04|00:01:15.700|00:01:33.600"
  "verse-05|00:01:33.650|00:01:52.050"
  "verse-06|00:01:52.080|00:02:09"
  "verse-07|00:02:09.100|00:02:27.800"
  "verse-08|00:02:27.850|00:02:47.900"
  "verse-09|00:02:47.950|00:03:07.900"
  "verse-10|00:03:07.950|00:03:26"
)

for item in "${SEGMENTS[@]}"; do
  IFS='|' read -r name start end <<< "$item"
  out_file="${OUTPUT_DIR}/${name}.mp3"
  ffmpeg -nostdin -y -i "$INPUT_FILE" -ss "$start" -to "$end" -c copy "$out_file"
  echo "Created: $out_file"
done

