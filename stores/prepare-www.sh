#!/bin/sh
# Copie l'app (../index.html et ses fichiers) dans www/, que Capacitor embarque dans l'app native.
# Rien n'est modifié : l'app reste la même que sur le site.
set -e
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp ../index.html ../sw.js ../manifest.json ../icon.svg ../icon-*.png www/
cp -R ../img ../legal www/
echo "www prêt : $(du -sh www | cut -f1)"
