#!/usr/bin/env bash
# Move old recordings out of R2 to the branch audio-backup-transfer, from where they are copied
# to Google Drive ("ספריית ההשקעות - גיבוי הקלטות") and the branch is deleted.
#   MODE=pull        copy every R2 object under audio-backup/ to the branch (R2 is not changed)
#   MODE=delete-r2   delete from R2 the audio-backup/ objects whose copy is on the branch with the same size
#   MODE=final       copy the published audio of SLUG (audio/<file> on R2) to the branch audio-final-transfer,
#                    from where it is copied to Google Drive as the final version
# Run as the take backup-pull / backup-delete-r2 of .github/workflows/record.yml.
# Needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET; push access for GITHUB_TOKEN.
set -Eeuo pipefail
MODE="${MODE:?pull, delete-r2, final or delete-branches}"
if [ "$MODE" = delete-branches ]; then
  # The transfer branches are temporary; this session cannot delete branches itself.
  for b in audio-backup-transfer audio-final-transfer; do
    if git ls-remote --exit-code --heads origin "$b" >/dev/null; then git push -q origin --delete "$b"; echo "deleted branch $b"; fi
  done
  exit 0
fi
BRANCH=audio-backup-transfer
[ "$MODE" = final ] && BRANCH=audio-final-transfer
WT=/tmp/backup-transfer

command -v aws >/dev/null || pip install -q awscli
export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
R2=(aws s3api --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" --output json)

git config --global user.name "github-actions[bot]"
git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"
if git fetch -q --depth=1 origin "$BRANCH:refs/remotes/origin/$BRANCH" 2>/dev/null; then
  git worktree add -q -B "$BRANCH" "$WT" "origin/$BRANCH"
else
  git worktree add -q --orphan -b "$BRANCH" "$WT"
fi
mkdir -p "$WT/backup"

if [ "$MODE" = final ]; then
  : "${SLUG:?set SLUG}"
  FILE="$(sed -n '/^audio:/,/^[a-z]/p' "content/books/$SLUG.md" | sed -n 's/^ *file: *//p' | head -1 | tr -d '"'"'"' ')"
  KEY="audio/${FILE:-$SLUG.mp3}"
  mkdir -p "$WT/final"
  "${R2[@]}" get-object --bucket "$R2_BUCKET" --key "$KEY" "$WT/final/$SLUG.mp3" >/dev/null
  SIZE="$(stat -c %s "$WT/final/$SLUG.mp3")"
  # Straight to Google Drive when the Apps Script uploader is set up (scripts/record/drive-upload.gs)
  if [ -n "${DRIVE_UPLOAD_URL:-}" ] && [ -n "${DRIVE_UPLOAD_TOKEN:-}" ]; then
    base64 -w0 "$WT/final/$SLUG.mp3" > /tmp/final.b64
    ANSWER="$(curl -sS -L --max-time 600 -H 'Content-Type: text/plain' --data-binary @/tmp/final.b64 \
      "$DRIVE_UPLOAD_URL?token=$(python3 -c 'import os,urllib.parse;print(urllib.parse.quote(os.environ["DRIVE_UPLOAD_TOKEN"]))')&name=$SLUG.mp3")"
    echo "drive: $ANSWER"
    GOT="$(echo "$ANSWER" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("size") if d.get("ok") else "")' 2>/dev/null || true)"
    if [ "$GOT" = "$SIZE" ]; then
      echo "final: $KEY ($SIZE bytes) saved to Google Drive as $SLUG.mp3"
      if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then echo "- Saved to Google Drive: $SLUG.mp3 ($SIZE bytes)" >> "$GITHUB_STEP_SUMMARY"; fi
      exit 0
    fi
    echo "::warning title=Drive upload failed::The Drive uploader answered: ${ANSWER:0:200}. Falling back to the transfer branch."
  fi
  ( cd "$WT" && git add final && { git diff --cached --quiet || git commit -qm "Final recording: $SLUG ($SIZE bytes)"; } && git push -q origin "$BRANCH" )
  echo "final: $KEY ($SIZE bytes) -> branch $BRANCH, final/$SLUG.mp3"
  exit 0
fi

KEYS="$("${R2[@]}" list-objects-v2 --bucket "$R2_BUCKET" --prefix audio-backup/ --query 'Contents[].[Key,Size]' --output text 2>/dev/null | grep -v '^None' || true)"
echo "R2 audio-backup/:"; echo "${KEYS:-  (empty)}"

if [ "$MODE" = pull ]; then
  n=0
  while read -r key size; do
    [ -n "$key" ] || continue
    out="$WT/backup/$(basename "$key")"
    "${R2[@]}" get-object --bucket "$R2_BUCKET" --key "$key" "$out" >/dev/null
    [ "$(stat -c %s "$out")" = "$size" ] || { echo "::error::size mismatch for $key"; exit 1; }
    n=$((n+1))
  done <<< "$KEYS"
  ( cd "$WT" && ls -l backup > backup/MANIFEST.txt && git add backup && \
    { git diff --cached --quiet || git commit -qm "Old recordings from R2 audio-backup/ ($n files)"; } && \
    git push -q origin "$BRANCH" )
  echo "pulled $n file(s) to branch $BRANCH"
elif [ "$MODE" = delete-r2 ]; then
  n=0
  while read -r key size; do
    [ -n "$key" ] || continue
    f="$WT/backup/$(basename "$key")"
    if [ -f "$f" ] && [ "$(stat -c %s "$f")" = "$size" ]; then
      "${R2[@]}" delete-object --bucket "$R2_BUCKET" --key "$key" >/dev/null
      echo "deleted from R2: $key"; n=$((n+1))
    else
      echo "kept on R2 (no matching copy on the branch): $key"
    fi
  done <<< "$KEYS"
  echo "deleted $n object(s) from R2"
fi
