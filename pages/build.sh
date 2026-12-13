#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node_modules/.bin/vite build --config pages/vite.config.mjs
cp public/favicon.svg public/summit.svg docs/
touch docs/.nojekyll
# Support GitHub Pages publishing either / or /docs.
sed 's|<head>|<head><base href="./docs/">|' docs/index.html > index.html
touch .nojekyll
