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
set -Eeuo pipefail

: "${SLUG:?set SLUG to the book slug}"
TAKE="${TAKE:-trial}"
VOICE="${VOICE:-Iapetus}"
STYLE="${STYLE:-}"
VOICES="${VOICES:-Charon,Sulafat,Sadaltager,Achird,Kore}"
EAR="narration/$SLUG.ear-opening.md"
LOG="$(mktemp)"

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
  full)     rec --name full ;;
  full-ear)
    if [ ! -f "narration/$SLUG.ear.md" ]; then
      echo "::error title=No ear script::narration/$SLUG.ear.md does not exist for this book."
      exit 1
    fi
    rec --text-file "narration/$SLUG.ear.md" --name full-ear ;;
  *)        echo "::error::Unknown take: $TAKE"; exit 1 ;;
esac

if grep -q "Quota reached" "$LOG"; then
  echo "::warning title=Daily quota reached::Part of the take was recorded and saved. Run the same take again later to continue."
fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  { echo '```'; grep -E '\.mp3 |listen to chunk|no chunk stands out|auditions:|Quota reached' "$LOG" || true; echo '```'; } >> "$GITHUB_STEP_SUMMARY"
fi
