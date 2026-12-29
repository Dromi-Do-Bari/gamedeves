#!/bin/sh
set -eu
dest=../vesper/src/main/assets
master=../media/Vesper-0.22.0.mp4

ffmpeg -v error -y -framerate 24 -i frames/%04d.jpg -c:v libx264 -preset fast \
    -crf 17 -maxrate 13M -bufsize 18M -profile:v high -level 3.1 -g 24 -pix_fmt yuv420p -an film.mp4
ffmpeg -v error -y -i film.mp4 -f f32le -ar 48000 -ac 2 -i mix.f32 -i subtitles.ru.srt \
    -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 192k -c:s mov_text \
    -metadata:s:s:0 language=rus -metadata:s:a:0 language=rus -disposition:s:0 0 \
    -metadata title="Vesper / Двойник" -movflags +faststart "$master"
ffmpeg -v error -y -i film.mp4 -f f32le -ar 48000 -ac 2 -i effects.f32 \
    -c:v libx264 -preset fast -crf 20 -maxrate 5M -bufsize 7M -profile:v main -level 3.1 \
    -g 24 -pix_fmt yuv420p -vf 'scale=1120:504:flags=lanczos' \
    -c:a aac -b:a 128k -movflags +faststart "$dest/prologue.mp4"
