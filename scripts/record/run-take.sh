#!/usr/bin/env bash
# One "take" of record.py. Used by .github/workflows/record.yml; works locally too.
#   SLUG=<slug> TAKE=trial|audition|source|ear|full VOICE=Charon STYLE="" bash scripts/record/run-take.sh
#
#   trial     source + ear + audition, in that order (the comparison first, in case the daily quota ends)
#   source    the approved text, the paragraphs the ear script was derived from
#   ear       narration/<slug>.ear-opening.md
#   audition  the first chunk in several voices
#   full      the whole approved text
#   full-ear  the whole ear script, narration/<slug>.ear.md
#
#   BATCH=submit|collect (full and full-ear only): the Batch API instead of one request at a time.
#   submit sends the missing chunks and ends; collect fetches the answers and assembles the take.
#   If the batch is still running, collect ends without an error and writes ready=false to
#   $GITHUB_OUTPUT, so the workflow does not publish.
set -Eeuo pipefail

: "${SLUG:?set SLUG to the book slug}"
TAKE="${TAKE:-trial}"
VOICE="${VOICE:-Iapetus}"
STYLE="${STYLE:-}"
VOICES="${VOICES:-Charon,Sulafat,Sadaltager,Achird,Kore}"
EAR="narration/$SLUG.ear-opening.md"
LOG="$(mktemp)"
BATCH="${BATCH:-none}"
BATCH_ARGS=()
case "$BATCH" in
  none|"") ;;
  submit|collect)
    if [ "$TAKE" != full ] && [ "$TAKE" != full-ear ]; then
      echo "::error title=Batch::BATCH=$BATCH works only with the takes full and full-ear."
      exit 1
    fi
    BATCH_ARGS=(--batch "$BATCH") ;;
  *) echo "::error::Unknown BATCH value: $BATCH"; exit 1 ;;
esac

if [ -z "${GEMINI_API_KEY:-}" ] && [[ "${RECORD_ARGS:-}" != *--mock* ]]; then
  echo "::error title=Missing API key::Add a repository secret named GEMINI_API_KEY_FOR_RECORDER (Settings > Secrets and variables > Actions > Secrets)."
  exit 1
fi
if [ ! -f "content/books/$SLUG.md" ]; then
  echo "::error title=Unknown book::content/books/$SLUG.md does not exist."
  exit 1
fi

# On failure, put the end of the output on the run page as an annotation.
trap 'echo "::error title=Recording failed::$(tail -n 15 "$LOG" | sed "s/%/%25/g" | awk "{printf \"%s%%0A\", \$0}")"' ERR

rec() {
  # shellcheck disable=SC2086
  python -u scripts/record/record.py "$SLUG" --voice "$VOICE" --style "$STYLE" ${RECORD_ARGS:-} "$@" 2>&1 | tee -a "$LOG"
}
# The paragraphs of the approved text that the ear script was derived from (its front matter says so).
need_ear() {
  if [ ! -f "$EAR" ]; then
    echo "::error title=No ear script::$EAR does not exist for this book."
    exit 1
  fi
  RANGE="$(grep -m1 -o 'paragraphs [0-9]*-[0-9]*' "$EAR" | cut -d' ' -f2)"
}

case "$TAKE" in
  trial)    need_ear; rec --paragraphs "$RANGE" --name source; rec --text-file "$EAR" --name ear; rec --audition "$VOICES" ;;
  source)   need_ear; rec --paragraphs "$RANGE" --name source ;;
  ear)      need_ear; rec --text-file "$EAR" --name ear ;;
  audition) rec --audition "$VOICES" ;;
  full|full-ear)
    if [ "$TAKE" = full ]; then
      FULL_ARGS=(--name full)
    else
      if [ ! -f "narration/$SLUG.ear.md" ]; then
        echo "::error title=No ear script::narration/$SLUG.ear.md does not exist for this book."
        exit 1
      fi
      FULL_ARGS=(--text-file "narration/$SLUG.ear.md" --name full-ear)
    fi
    STATUS=0
    rec "${FULL_ARGS[@]}" "${BATCH_ARGS[@]}" || STATUS=$?
    if [ "$STATUS" -eq 4 ]; then
      echo "::notice title=Batch still running::Nothing to publish yet. Run the same take with batch=collect again later."
      [ -n "${GITHUB_OUTPUT:-}" ] && echo "ready=false" >> "$GITHUB_OUTPUT"
      exit 0
    elif [ "$STATUS" -ne 0 ]; then
      echo "::error title=Recording failed::$(tail -n 15 "$LOG" | sed "s/%/%25/g" | awk "{printf \"%s%%0A\", \$0}")"
      exit "$STATUS"
    fi
    if [ "$BATCH" = submit ]; then
      echo "::notice title=Batch sent::$(grep -E '^sent |already|nothing to send' "$LOG" | tail -n 1)"
      [ -n "${GITHUB_OUTPUT:-}" ] && echo "ready=false" >> "$GITHUB_OUTPUT"
    fi
    ;;
  *)        echo "::error::Unknown take: $TAKE"; exit 1 ;;
esac

if grep -q "Quota reached" "$LOG"; then
  echo "::warning title=Daily quota reached::Part of the take was recorded and saved. Run the same take again later to continue."
fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  { echo '```'; grep -E '\.mp3 |listen to chunk|no chunk stands out|auditions:|Quota reached' "$LOG" || true; echo '```'; } >> "$GITHUB_STEP_SUMMARY"
fi
