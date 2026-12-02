#!/usr/bin/env sh
# Convertit la vidéo brute de Playwright (test-results/video.webm) en une vidéo de 10 s :
# docs/video/demo.mp4 (à télécharger) et docs/video/demo.gif (affichée dans le README).
# Demande ffmpeg. Lancé par `npm run visuels`, après le script Playwright.
set -eu
cd "$(dirname "$0")/../.."
debut=$(cat test-results/video-debut.txt)
total=$(ffprobe -v error -show_entries format=duration -of csv=p=0 test-results/video.webm)
# Accélère juste ce qu'il faut pour tenir en 10 secondes.
facteur=$(awk "BEGIN { print 10 / ($total - $debut) }")
mkdir -p docs/video
ffmpeg -v error -y -ss "$debut" -i test-results/video.webm \
  -vf "setpts=$facteur*PTS,fps=30" -an -c:v libx264 -pix_fmt yuv420p -crf 23 \
  -movflags +faststart docs/video/demo.mp4
ffmpeg -v error -y -i docs/video/demo.mp4 \
  -vf "fps=12,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" \
  -loop 0 docs/video/demo.gif
ffprobe -v error -show_entries format=duration -of csv=p=0 docs/video/demo.mp4
