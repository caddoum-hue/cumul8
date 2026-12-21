#!/bin/bash
# Génère les voix off du batch 04 (Remy, +6 %) à partir de voix-b4.tsv. À lancer sur le Mac.
set -e
cd "$(dirname "$0")"
VENV=~/.cache/edge-tts-venv
mkdir -p mp3
while IFS=$'\t' read -r id start end text; do
  [ -z "$id" ] && continue
  "$VENV/bin/edge-tts" --voice fr-FR-RemyMultilingualNeural --rate=+6% --text "$text" --write-media "mp3/$id.mp3"
  echo "ok $id"
done < voix-b4.tsv
