#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch, which GitHub Pages serves.
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
cd "$repo"

npm run build

remote="$(git remote get-url origin)"
rev="$(git rev-parse --short HEAD)"
name="$(git config user.name)"
email="$(git config user.email)"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R dist/. "$tmp/"
touch "$tmp/.nojekyll"

cd "$tmp"
git init -q -b gh-pages
git config user.name "$name"
git config user.email "$email"
git add -A
git commit -q -m "Deploy $rev"
git push -f "$remote" gh-pages

echo "Published $rev to gh-pages."
