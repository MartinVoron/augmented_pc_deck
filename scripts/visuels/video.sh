#!/usr/bin/env sh
# Convertit la vidéo brute de Playwright (test-results/video.webm) en
# docs/video/demo.mp4 (à télécharger) et docs/video/demo.gif (affichée dans le README).
# Demande ffmpeg. Lancé par `npm run visuels`, après le script Playwright.
#
# VITESSE règle le rythme : 1 tient la démonstration en 10 s, 0.5 la ralentit de moitié
# (20 s, par défaut), 2 l'accélère (5 s). Exemple : `VITESSE=0.75 sh scripts/visuels/video.sh`.
set -eu
cd "$(dirname "$0")/../.."
debut=$(cat test-results/video-debut.txt)
total=$(ffprobe -v error -show_entries format=duration -of csv=p=0 test-results/video.webm)
vitesse=${VITESSE:-0.5}
# Durée finale : 10 s à la vitesse 1.
facteur=$(awk "BEGIN { print (10 / $vitesse) / ($total - $debut) }")
mkdir -p docs/video
ffmpeg -v error -y -ss "$debut" -i test-results/video.webm \
  -vf "setpts=$facteur*PTS,fps=30" -an -c:v libx264 -pix_fmt yuv420p -crf 23 \
  -movflags +faststart docs/video/demo.mp4
ffmpeg -v error -y -i docs/video/demo.mp4 \
  -vf "fps=12,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" \
  -loop 0 docs/video/demo.gif
ffprobe -v error -show_entries format=duration -of csv=p=0 docs/video/demo.mp4
