#!/bin/sh

# Replaces the contents of /public with the app. Everything else in that folder
# is deleted.
set -e

if [ ! -d /public ]; then
  echo "Mount the public folder of PocketBase at /public"
  exit 1
fi

# index.html refers to the assets, so they have to be there first
mkdir -p /public/assets
cp -r /dist/assets/. /public/assets/
cp -r /dist/. /public/

# Delete the files of the previous version
cd /public
find . -type f -exec sh -c 'for f; do [ -e "/dist/$f" ] || rm -v "$f"; done' sh {} +
find . -mindepth 1 -type d -empty -delete

echo "Deployed"

# CapRover restarts containers that exit
trap 'exit 0' TERM INT
sleep infinity &
wait
