#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node_modules/.bin/vite build --config pages/vite.config.mjs
cp public/favicon.svg public/summit.svg docs/
touch docs/.nojekyll
