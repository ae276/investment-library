#!/usr/bin/env bash
# Replace a book's audio on R2 with a recorded take, keeping a copy of the file it replaces.
#   SLUG=<slug> TAKE=full-ear bash scripts/record/publish.sh
# Needs the repository secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.
#
# 1. Only with KEEP_OLD=1: copy the current audio/<file> to audio-backup/<slug>.<UTC timestamp>.mp3.
# 2. Upload recordings/<slug>/<take>/<slug>.<take>.mp3 as audio/<file>, where <file> is audio.file
#    in content/books/<slug>.md, so the site needs no change to play the new recording.
# 3. Read the object back from R2 and from the public address, and check the size matches.
set -Eeuo pipefail

: "${SLUG:?set SLUG}"
TAKE="${TAKE:-full-ear}"
for v in R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; do
  if [ -z "${!v:-}" ]; then
    echo "::error title=Missing R2 secret::Add a repository secret named $v (Settings > Secrets and variables > Actions > Secrets)."
    exit 1
  fi
done

SRC="recordings/$SLUG/$TAKE/$SLUG.$TAKE.mp3"
if [ ! -s "$SRC" ]; then
  echo "::error title=No recording::$SRC was not found. Record the take first (it is restored from the cache of the branch it was recorded on)."
  exit 1
fi
FILE="$(sed -n '/^audio:/,/^[a-z]/p' "content/books/$SLUG.md" | sed -n 's/^ *file: *//p' | head -1 | tr -d '"'"'"' ')"
FILE="${FILE:-$SLUG.mp3}"
KEY="audio/$FILE"
BACKUP="audio-backup/$SLUG.$(date -u +%Y%m%dT%H%M%SZ).mp3"

command -v aws >/dev/null || pip install -q awscli
export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto
# Only send checksums when an operation requires them (R2 compatibility with newer AWS CLI versions)
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
R2=(aws s3api --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" --output json)

echo "bucket object: $KEY"
# The previous recording is not kept (decided 13.12.2026); KEEP_OLD=1 copies it to audio-backup/ first.
if [ "${KEEP_OLD:-0}" = 1 ] && OLD="$("${R2[@]}" head-object --bucket "$R2_BUCKET" --key "$KEY" 2>/dev/null)"; then
  echo "current file: $(echo "$OLD" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["ContentLength"],"bytes, modified",d["LastModified"])')"
  "${R2[@]}" copy-object --bucket "$R2_BUCKET" --copy-source "$R2_BUCKET/$KEY" --key "$BACKUP" >/dev/null
  "${R2[@]}" head-object --bucket "$R2_BUCKET" --key "$BACKUP" >/dev/null
  echo "backup: $BACKUP"
else
  echo "previous recording at $KEY is replaced without a backup"
  BACKUP=""
fi

SIZE="$(stat -c %s "$SRC")"
"${R2[@]}" put-object --bucket "$R2_BUCKET" --key "$KEY" --body "$SRC" \
  --content-type audio/mpeg --cache-control "public, max-age=3600" >/dev/null
NEW="$("${R2[@]}" head-object --bucket "$R2_BUCKET" --key "$KEY")"
GOT="$(echo "$NEW" | python3 -c 'import json,sys;print(json.load(sys.stdin)["ContentLength"])')"
[ "$GOT" = "$SIZE" ] || { echo "::error title=Upload mismatch::R2 has $GOT bytes, the recording has $SIZE."; exit 1; }
echo "uploaded: $KEY ($SIZE bytes)"

# The public address the site plays from (site.config.mjs), checked as a listener would get it
MEDIA="$(node -e "import('./site.config.mjs').then(m => console.log(m.SITE.mediaBase))")"
URL="$MEDIA/$KEY"
PUB="$(curl -sI "$URL" | tr -d '\r' | awk -F': ' 'tolower($1)=="content-length"{print $2}' | tail -1)"
echo "public: $URL ($PUB bytes)"
[ "$PUB" = "$SIZE" ] || echo "::warning title=Public copy differs::$URL answers with ${PUB:-no} length; it may take a moment, or be cached."

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "### Published"
    echo "- New recording: [$KEY]($URL) ($SIZE bytes)"
    if [ -n "$BACKUP" ]; then echo "- Previous recording kept as \`$BACKUP\`"; fi
  } >> "$GITHUB_STEP_SUMMARY"
fi
