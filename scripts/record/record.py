#!/usr/bin/env python3
"""Record a book summary with Gemini TTS.

Pipeline: read the spoken text -> split into short chunks on paragraph borders ->
synthesize each chunk in its own request -> check each chunk -> join, normalise
loudness, write WAV + MP3 and a report with the offset of every chunk.

Short requests are deliberate: gemini-3.8-flash-tts is reported to change voice
about every 500 input tokens inside one long request, so each request stays below that.

  python scripts/record/record.py <slug> --dry-run
  python scripts/record/record.py <slug> --audition Charon,Sulafat,Sadaltager,Achird,Kore
  python scripts/record/record.py <slug> --voice Charon --style "warm, conversational"
  python scripts/record/record.py <slug> --text-file narration/<file>.md --name ear

The API key is read from the GEMINI_API_KEY environment variable by the SDK.
Chunks are cached, so a run that stops (daily quota, network) continues where it left off.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
import re
import struct
import sys
import time
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
BOOKS = ROOT / "content" / "books"
OUT = ROOT / "recordings"
# Same cut as scripts/qa-lint.mjs: everything from the sources heading on is not read aloud.
SOURCES_HEADING = re.compile(r"^## (?:מקורות|היקף הסקירה)", re.M)
SENTENCE_END = re.compile(r"(?<=[.?!])\s+")
AUDIO_TOKENS_PER_SECOND = 25  # Gemini API pricing page


# ---------- text ----------

def read_spoken(path: Path) -> list[dict]:
    """Paragraphs of the read-aloud text, numbered from 1 the way qa-lint numbers them."""
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n.*?\n---\n(.*)$", raw, re.S)
    body = m.group(1) if m else raw
    cut = SOURCES_HEADING.search(body)
    spoken = body[: cut.start()] if cut else body
    paragraphs = []
    for p in (p.strip() for p in re.split(r"\n\s*\n", spoken)):
        if not p:
            continue
        heading = p.startswith("#")
        paragraphs.append({"n": len(paragraphs) + 1, "text": p.lstrip("# ").strip() if heading else p, "heading": heading})
    return paragraphs


def parse_range(spec: str | None, total: int) -> tuple[int, int]:
    if not spec:
        return 1, total
    a, _, b = spec.partition("-")
    first, last = int(a), int(b or a)
    if not 1 <= first <= last <= total:
        raise SystemExit(f"--paragraphs {spec}: the text has paragraphs 1-{total}")
    return first, last


def est_tokens(text: str, chars_per_token: float) -> int:
    return math.ceil(len(text) / chars_per_token)


def make_chunks(paragraphs: list[dict], max_tokens: int, cpt: float) -> list[dict]:
    """Group whole paragraphs up to max_tokens. A heading starts a new chunk.
    A single paragraph over the limit is split between sentences, never inside one."""
    units = []
    for p in paragraphs:
        if est_tokens(p["text"], cpt) <= max_tokens:
            units.append({"paras": [p["n"]], "text": p["text"], "heading": p["heading"], "glue": "\n\n"})
            continue
        part = ""
        for s in SENTENCE_END.split(p["text"]):
            if part and est_tokens(part + " " + s, cpt) > max_tokens:
                units.append({"paras": [p["n"]], "text": part, "heading": False, "glue": " "})
                part = s
            else:
                part = f"{part} {s}".strip()
        if part:
            units.append({"paras": [p["n"]], "text": part, "heading": False, "glue": " "})

    chunks: list[dict] = []
    for u in units:
        last = chunks[-1] if chunks else None
        fits = last and est_tokens(last["text"] + "\n\n" + u["text"], cpt) <= max_tokens
        if last and fits and not u["heading"] and u["glue"] == "\n\n" and last["glue"] == "\n\n":
            last["text"] += "\n\n" + u["text"]
            last["paras"] += u["paras"]
        else:
            chunks.append({"paras": list(u["paras"]), "text": u["text"], "heading": u["heading"], "glue": u["glue"]})
    for i, c in enumerate(chunks, start=1):
        c["i"] = i
        c["words"] = len(c["text"].split())
        c["est_tokens"] = est_tokens(c["text"], cpt)
    return chunks


# ---------- API ----------

def make_client():
    try:
        from google import genai
    except ImportError:
        raise SystemExit("Missing SDK. Run: pip install -r scripts/record/requirements.txt")
    # Client-level timeout (milliseconds) so no call, countTokens included, can wait forever.
    return genai.Client(http_options={"api_version": "v1beta", "timeout": 240_000})


def with_deadline(fn, seconds: float):
    """Run fn() in a daemon thread and give up after `seconds`. A request that never answers
    is abandoned instead of holding the whole run until the job timeout."""
    import threading

    box: dict = {}

    def run():
        try:
            box["value"] = fn()
        except BaseException as e:  # passed back to the caller
            box["error"] = e

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(seconds)
    if t.is_alive():
        raise TimeoutError(f"no answer from the API after {seconds:.0f}s")
    if "error" in box:
        raise box["error"]
    return box["value"]


def calibrate(client, model: str, sample: str) -> float | None:
    """Characters per input token for this text, from one countTokens call."""
    try:
        total = with_deadline(lambda: client.models.count_tokens(model=model, contents=sample), 60).total_tokens
        return len(sample) / total if total else None
    except Exception as e:  # countTokens may not be offered for the TTS model
        print(f"  countTokens not available ({type(e).__name__}); using the default ratio")
        return None


def decode_audio(raw: bytes | str) -> tuple[np.ndarray, int]:
    """Bytes from the API -> (int16 mono samples, sample rate). Accepts WAV or bare 16-bit PCM."""
    if isinstance(raw, str):
        raw = base64.b64decode(raw)
    if raw[:4] != b"RIFF":
        return np.frombuffer(raw[: len(raw) // 2 * 2], dtype="<i2").copy(), 24000
    # Walk the RIFF chunks by hand: a streamed WAV can carry a wrong length in its header.
    pos, rate, channels, width = 12, 24000, 1, 2
    while pos + 8 <= len(raw):
        tag, size = raw[pos:pos + 4], struct.unpack("<I", raw[pos + 4:pos + 8])[0]
        if tag == b"fmt ":
            _, channels, rate, _, _, bits = struct.unpack("<HHIIHH", raw[pos + 8:pos + 24])
            width = bits // 8
        elif tag == b"data":
            data = raw[pos + 8:] if size in (0, 0xFFFFFFFF) or pos + 8 + size > len(raw) else raw[pos + 8:pos + 8 + size]
            if width != 2:
                raise ValueError(f"expected 16-bit audio, got {width * 8}-bit")
            pcm = np.frombuffer(data[: len(data) // 2 * 2], dtype="<i2")
            if channels > 1:
                pcm = pcm.reshape(-1, channels).mean(axis=1).astype("<i2")
            return pcm.copy(), rate
        pos += 8 + size + (size & 1)
    raise ValueError("WAV without a data chunk")


def audio_from(interaction) -> bytes | str:
    out = getattr(interaction, "output_audio", None)
    if out is not None and getattr(out, "data", None):
        return out.data
    for step in getattr(interaction, "steps", None) or []:
        for item in getattr(step, "content", None) or []:
            data = getattr(item, "data", None)
            if data:
                return data
    raise ValueError("the response has no audio")


def synthesize_gc(client, model: str, voice: str, style: str, text: str, timeout: float) -> tuple[np.ndarray, int]:
    """The request through generateContent. The primary endpoint: it reports an exhausted quota
    with 429 straight away, so a run stops cleanly instead of waiting on requests that never answer."""
    part = {"text": text}
    if style:
        part["speech_metadata"] = {"style": style}
    response = with_deadline(lambda: client.models.generate_content(
        model=model,
        contents=[{"role": "user", "parts": [part]}],
        config={"response_modalities": ["AUDIO"], "speech_config": {"voice_config": {"voice": voice}}},
    ), timeout + 15)
    return decode_audio(response.candidates[0].content.parts[0].inline_data.data)


def synthesize(client, model: str, voice: str, style: str, text: str, timeout: float) -> tuple[np.ndarray, int]:
    content = {"type": "text", "text": text}
    if style:
        content["annotations"] = [{"type": "speech_metadata", "style": style}]
    interaction = with_deadline(lambda: client.interactions.create(
        model=model,
        input=[{"type": "user_input", "content": [content]}],
        response_format={"type": "audio"},
        generation_config={"speech_config": [{"voice": voice}]},
        timeout=timeout,
    ), timeout + 15)
    return decode_audio(audio_from(interaction))


class QuotaStop(Exception):
    pass


# ---- Batch mode -------------------------------------------------------------------------------
# The same model and request, sent as Batch API jobs: half the price, separate limits from the
# daily request quota, but the answer comes later (usually within hours, at most ~24 h).
# "submit" sends every chunk that is not in the cache and writes batch.json next to the take;
# "collect" fetches the answers into the chunk cache and the normal run then assembles the take
# (a chunk that came back faulty or empty is recorded again through the regular endpoint).

BATCH_GROUP = 10  # chunks per job, so one job's inline answer stays a manageable size (~30 MB)
BATCH_PENDING = {"JOB_STATE_QUEUED", "JOB_STATE_PENDING", "JOB_STATE_RUNNING", "JOB_STATE_UPDATING",
                 "JOB_STATE_PAUSED", "JOB_STATE_CANCELLING", "JOB_STATE_UNSPECIFIED"}
BATCH_DONE = {"JOB_STATE_SUCCEEDED", "JOB_STATE_PARTIALLY_SUCCEEDED"}


def chunk_file(args, voice: str, c: dict, chunk_dir: Path) -> Path:
    key = hashlib.sha1("|".join(["mock" if args.mock else args.model, voice, args.style, c["text"]]).encode()).hexdigest()[:10]
    return chunk_dir / f"{c['i']:03d}.{voice.lower()}.{key}.wav"


def state_name(job) -> str:
    s = getattr(job, "state", None)
    return getattr(s, "name", None) or str(s)


def batch_submit(client, args, voice: str, chunks: list[dict], chunk_dir: Path, state_path: Path) -> None:
    if state_path.exists():
        jobs = json.loads(state_path.read_text())["jobs"]
        print(f"a batch is already waiting for this take ({len(jobs)} job(s)); collect it first, "
              f"or delete {state_path.name} to send again")
        return
    todo = [c for c in chunks if not chunk_file(args, voice, c, chunk_dir).exists()]
    if not todo:
        print("every chunk is already recorded; nothing to send (run the take normally to assemble it)")
        return
    part = lambda text: {"text": text, **({"speech_metadata": {"style": args.style}} if args.style else {})}
    jobs = []
    for g in range(0, len(todo), BATCH_GROUP):
        group = todo[g:g + BATCH_GROUP]
        requests = [{
            "contents": [{"role": "user", "parts": [part(c["text"])]}],
            "config": {"response_modalities": ["AUDIO"], "speech_config": {"voice_config": {"voice": voice}}},
            "metadata": {"chunk": str(c["i"])},
        } for c in group]
        job = client.batches.create(model=args.model, src=requests,
                                    config={"display_name": f"{args.slug}-{voice.lower()}-{g // BATCH_GROUP + 1}"})
        jobs.append({"name": job.name, "chunks": [c["i"] for c in group]})
        print(f"  batch job {job.name}: chunks {group[0]['i']}-{group[-1]['i']} ({len(group)}), {state_name(job)}", flush=True)
    state_path.write_text(json.dumps({"model": args.model, "voice": voice, "style": args.style,
                                      "submitted": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "jobs": jobs}, indent=2))
    print(f"sent {len(todo)} of {len(chunks)} chunks in {len(jobs)} batch job(s); collect them later")


def batch_collect(client, args, voice: str, chunks: list[dict], chunk_dir: Path, state_path: Path) -> str:
    """Returns 'none' (nothing was sent), 'pending' (a job still runs) or 'done' (all answers are in;
    chunks of a failed job, and faulty answers, are left for the normal run to record)."""
    if not state_path.exists():
        print("no batch is waiting for this take")
        return "none"
    state = json.loads(state_path.read_text())
    by_number = {c["i"]: c for c in chunks}
    pending, failed, saved, rejected = [], [], 0, []
    for j in state["jobs"]:
        job = client.batches.get(name=j["name"])
        s = state_name(job)
        print(f"  batch job {j['name']}: {s}", flush=True)
        if s in BATCH_PENDING:
            pending.append(j)
            continue
        if s not in BATCH_DONE:
            failed.append({**j, "state": s, "error": str(getattr(job, "error", "") or "")[:300]})
            continue
        answers = (job.dest.inlined_responses if job.dest else None) or []
        for n, answer in zip(j["chunks"], answers):
            meta = getattr(answer, "metadata", None) or {}
            n = int(meta.get("chunk", n))
            c = by_number.get(n)
            if c is None or getattr(answer, "error", None) or not answer.response:
                rejected.append(n)
                continue
            try:
                pcm, sr = decode_audio(answer.response.candidates[0].content.parts[0].inline_data.data)
            except Exception as e:  # noqa: BLE001 - an empty or odd answer is recorded again normally
                print(f"  {n:>3}  batch answer unusable ({type(e).__name__}); it will be recorded normally")
                rejected.append(n)
                continue
            check = check_chunk(pcm, sr, c["words"])
            fault = hard_fail(check, args)
            if fault:
                print(f"  {n:>3}  batch answer faulty ({fault}); it will be recorded normally")
                rejected.append(n)
                continue
            write_wav(chunk_file(args, voice, c, chunk_dir), pcm, sr)
            saved += 1
    print(f"batch: {saved} chunk(s) saved, {len(rejected)} to record normally {rejected if rejected else ''}, "
          f"{len(pending)} job(s) still running, {len(failed)} failed")
    for f in failed:
        print(f"  failed job {f['name']} ({f['state']}): chunks {f['chunks']} will be recorded normally. {f['error']}")
    if pending:
        state["jobs"] = pending
        state_path.write_text(json.dumps(state, indent=2))
        return "pending"
    state_path.unlink()
    return "done"


def synthesize_with_retry(client, args, text: str) -> tuple[np.ndarray, int]:
    # An unanswered request (one in four on the afternoon of 12.12.2026, nearly all that evening)
    # turned out to be the Interactions endpoint going silent once the quota was used up. An answered
    # request takes ~10-17 s, so a timeout is retried at once on the other endpoint; a 429 waits
    # 20/45/90 s (per-minute limit) and then stops the run, keeping what was recorded (daily limit).
    timeouts, max_timeouts = 0, 16
    waits = [20, 45, 90]
    attempt = 0
    while True:
        started = time.time()
        # generateContent first: when the quota is used up it answers 429 at once, while the
        # Interactions endpoint just never answers (seen on 12.12.2026). Interactions is the fallback.
        call = synthesize if timeouts % 2 else synthesize_gc
        try:
            return call(client, args.model, args.voice, args.style, text, args.timeout)
        except TimeoutError as e:
            timeouts += 1
            if timeouts >= max_timeouts:
                raise
            print(f"    no answer after {time.time() - started:.0f}s; asking again ({timeouts}/{max_timeouts - 1})", flush=True)
            time.sleep(3)
            continue
        except Exception as e:
            msg = f"{type(e).__name__}: {e} (after {time.time() - started:.0f}s)"
            quota = "429" in msg or "RESOURCE_EXHAUSTED" in msg
            blocked = "content_blocked" in msg or "SAFETY" in msg
            # A request the API rejects outright (bad key, bad argument, unknown model) will not pass on a retry.
            rejected = any(t in msg for t in ("INVALID_ARGUMENT", "BadRequest", "PERMISSION_DENIED", "PermissionDenied",
                                              "UNAUTHENTICATED", "Authentication", "NOT_FOUND", "NotFound", "API key"))
            if blocked or rejected or attempt == len(waits):
                if quota:
                    raise QuotaStop(msg[:300])
                raise
            print(f"    request failed ({msg[:120]}); retry in {waits[attempt]}s", flush=True)
            time.sleep(waits[attempt])
            attempt += 1


def mock_synthesize(text: str) -> tuple[np.ndarray, int]:
    """A tone as long as the text would take to read. For testing the pipeline without the API."""
    sr = 24000
    seconds = max(1.0, len(text.split()) / 140 * 60)
    t = np.arange(int(sr * seconds)) / sr
    tone = 0.2 * np.sin(2 * np.pi * 120 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t))
    pad = np.zeros(int(sr * 0.3))
    return (np.concatenate([pad, tone, pad]) * 32767).astype("<i2"), sr


# ---------- audio checks ----------

def dbfs(x: np.ndarray) -> float:
    rms = float(np.sqrt(np.mean((x.astype(np.float64) / 32768) ** 2))) if len(x) else 0.0
    return 20 * math.log10(rms) if rms > 0 else -120.0


def median_pitch(pcm: np.ndarray, sr: int) -> float | None:
    """Median fundamental frequency in Hz (autocorrelation, voiced frames only).
    A chunk whose pitch sits far from the others is the sign of a voice switch."""
    step = max(1, sr // 8000)
    x = pcm.astype(np.float64) / 32768
    x = np.convolve(x, np.ones(step) / step, mode="same")[::step]
    fs = sr / step
    n, hop = 512, 256
    if len(x) < n * 4:
        return None
    frames = np.lib.stride_tricks.sliding_window_view(x, n)[::hop]
    frames = frames - frames.mean(axis=1, keepdims=True)
    energy = (frames ** 2).mean(axis=1)
    frames = frames[energy > max(energy.max() * 0.02, 1e-7)]
    if len(frames) < 10:
        return None
    spec = np.fft.rfft(frames * np.hanning(n), 2 * n, axis=1)
    ac = np.fft.irfft(np.abs(spec) ** 2, axis=1)[:, :n]
    lo, hi = int(fs / 400), int(fs / 60)
    peak = ac[:, lo:hi].argmax(axis=1) + lo
    strength = ac[np.arange(len(ac)), peak] / np.maximum(ac[:, 0], 1e-12)
    voiced = strength > 0.45
    return float(np.median(fs / peak[voiced])) if voiced.sum() >= 10 else None


def check_chunk(pcm: np.ndarray, sr: int, words: int) -> dict:
    seconds = len(pcm) / sr
    return {
        "seconds": round(seconds, 2),
        "wpm": round(words / seconds * 60, 1) if seconds else 0.0,
        "level_dbfs": round(dbfs(pcm), 1),
        "clipped": bool((np.abs(pcm.astype(np.int32)) >= 32760).mean() > 0.001),
        "pitch_hz": (lambda p: round(p, 1) if p else None)(median_pitch(pcm, sr)),
    }


def hard_fail(check: dict, args) -> str | None:
    """Faults that are worth an automatic retake."""
    if check["level_dbfs"] < -50:
        return "silent"
    if check["wpm"] > args.max_wpm:
        return f"too short for its text ({check['wpm']} wpm): likely cut off"
    if check["wpm"] < args.min_wpm:
        return f"too long for its text ({check['wpm']} wpm): likely repeated or padded"
    return None


# ---------- assembly ----------

def trim(pcm: np.ndarray, sr: int) -> np.ndarray:
    """Cut the silence at both ends, keep 50 ms, fade 10 ms so joins don't click."""
    loud = np.flatnonzero(np.abs(pcm.astype(np.int32)) > 184)  # about -45 dBFS
    if len(loud) == 0:
        return pcm
    pad = int(sr * 0.05)
    out = pcm[max(0, loud[0] - pad): min(len(pcm), loud[-1] + pad)].astype(np.float64)
    fade = min(int(sr * 0.01), len(out) // 2)
    ramp = np.linspace(0, 1, fade)
    out[:fade] *= ramp
    out[-fade:] *= ramp[::-1]
    return out.astype("<i2")


def normalise(pcm: np.ndarray, sr: int, target_lufs: float) -> tuple[np.ndarray, dict]:
    import pyloudnorm

    x = pcm.astype(np.float64) / 32768
    before = pyloudnorm.Meter(sr).integrated_loudness(x)
    gain = target_lufs - before
    ceiling = 10 ** (-1 / 20)  # keep peaks under -1 dBFS
    peak = float(np.abs(x).max()) or 1e-9
    gain = min(gain, 20 * math.log10(ceiling / peak))
    y = x * 10 ** (gain / 20)
    return (y * 32767).astype("<i2"), {
        "lufs_before": round(before, 1), "gain_db": round(gain, 1), "lufs_after": round(before + gain, 1),
    }


def write_wav(path: Path, pcm: np.ndarray, sr: int) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.astype("<i2").tobytes())


def write_mp3(path: Path, pcm: np.ndarray, sr: int, kbps: int) -> None:
    import lameenc

    enc = lameenc.Encoder()
    enc.set_bit_rate(kbps)
    enc.set_in_sample_rate(sr)
    enc.set_channels(1)
    enc.set_quality(2)
    path.write_bytes(bytes(enc.encode(pcm.astype("<i2").tobytes())) + bytes(enc.flush()))


# ---------- main ----------

def main() -> None:
    ap = argparse.ArgumentParser(description="Record a book summary with Gemini TTS.")
    ap.add_argument("slug")
    ap.add_argument("--text-file", help="read this file instead of content/books/<slug>.md (a narration script)")
    ap.add_argument("--paragraphs", help="only these paragraphs of the spoken text, e.g. 1-7")
    ap.add_argument("--name", help="name of this take; default: the voice name")
    ap.add_argument("--model", default="gemini-3.8-flash-tts")
    ap.add_argument("--voice", default="Iapetus")
    ap.add_argument("--style", default="", help="one short, constant delivery direction; empty = the model's natural read")
    ap.add_argument("--audition", help="comma-separated voices: record only the first chunk with each")
    ap.add_argument("--max-tokens", type=int, default=400, help="input tokens per request (keep under ~500)")
    ap.add_argument("--chars-per-token", type=float, help="skip the countTokens call and use this ratio")
    ap.add_argument("--max-chunks", type=int, help="stop after this many chunks (a short first test)")
    ap.add_argument("--redo", help="comma-separated chunk numbers to record again")
    ap.add_argument("--retakes", type=int, default=2, help="automatic retakes of a faulty chunk")
    ap.add_argument("--rpm", type=float, default=8, help="requests per minute to stay under")
    ap.add_argument("--timeout", type=float, default=25, help="seconds to wait for one request (answered requests take ~10-17 s; unanswered ones never answer)")
    ap.add_argument("--min-wpm", type=float, default=70)
    ap.add_argument("--max-wpm", type=float, default=240)
    ap.add_argument("--gap", type=float, default=0.7, help="seconds of silence between chunks")
    ap.add_argument("--lufs", type=float, default=-19.0)
    ap.add_argument("--kbps", type=int, default=64, help="MP3 bit rate; 64 since 12.12.2026 (book 1 was published at 96)")
    ap.add_argument("--price", type=float, default=9.0, help="USD per 1M audio output tokens, for the cost line")
    ap.add_argument("--dry-run", action="store_true", help="show the chunks and stop; no API call")
    ap.add_argument("--mock", action="store_true", help="test the pipeline with tones instead of the API")
    ap.add_argument("--batch", choices=["submit", "collect"],
                    help="Batch API (half price, separate limits, answer within hours): submit the missing chunks, "
                         "or collect the answers and then assemble the take as usual")
    args = ap.parse_args()

    source = Path(args.text_file) if args.text_file else BOOKS / f"{args.slug}.md"
    if not source.is_absolute():
        source = (Path.cwd() / source) if (Path.cwd() / source).exists() else ROOT / source
    if not source.exists():
        raise SystemExit(f"not found: {source}")
    paragraphs = read_spoken(source)
    first, last = parse_range(args.paragraphs, len(paragraphs))
    paragraphs = paragraphs[first - 1:last]
    text_all = "\n\n".join(p["text"] for p in paragraphs)

    needs_api = not (args.dry_run or args.mock)
    client = make_client() if needs_api else None
    # The ratio decides the chunk borders, and the chunk cache is keyed on chunk text, so a
    # ratio measured once for a source file is kept and reused (otherwise a countTokens
    # failure on a later run would re-chunk the book and record it all again).
    ratio_file = OUT / args.slug / f"chars-per-token.{source.stem}.json"
    cpt = args.chars_per_token
    if not cpt and ratio_file.exists():
        cpt = json.loads(ratio_file.read_text())["chars_per_token"]
    if not cpt and client:
        cpt = calibrate(client, args.model, text_all[:3000])
        if cpt:
            ratio_file.parent.mkdir(parents=True, exist_ok=True)
            ratio_file.write_text(json.dumps({"chars_per_token": cpt}))
    measured = bool(cpt)
    cpt = cpt or 2.5  # cautious default for pointed Hebrew: more tokens assumed, shorter chunks

    chunks = make_chunks(paragraphs, args.max_tokens, cpt)
    if args.max_chunks:
        chunks = chunks[: args.max_chunks]
    words = sum(c["words"] for c in chunks)
    print(f"{source.name}: paragraphs {first}-{last}, {words} words, {len(chunks)} chunks "
          f"({cpt:.2f} chars/token, {'measured' if measured else 'assumed'})")
    for c in chunks:
        ps = c["paras"]
        span = f"{ps[0]}" if ps[0] == ps[-1] else f"{ps[0]}-{ps[-1]}"
        print(f"  {c['i']:>3}  par {span:<7} {c['words']:>4} words  ~{c['est_tokens']:>3} tokens")
    if args.dry_run:
        print(f"requests needed: {len(chunks)} (before retakes)")
        return

    if args.batch:
        if args.audition or args.mock:
            raise SystemExit("--batch works with one voice and the real API (no --audition, no --mock)")
        out_dir = OUT / args.slug / (args.name or args.voice.lower())
        chunk_dir = out_dir / "chunks"
        chunk_dir.mkdir(parents=True, exist_ok=True)
        state_path = out_dir / "batch.json"
        if args.batch == "submit":
            batch_submit(client, args, args.voice, chunks, chunk_dir, state_path)
            return
        status = batch_collect(client, args, args.voice, chunks, chunk_dir, state_path)
        if status == "pending":
            print("NOT READY: the batch is still running; collect again later.")
            sys.exit(4)
        missing = [c["i"] for c in chunks if not chunk_file(args, args.voice, c, chunk_dir).exists()]
        if status == "none" and missing:
            # Never turn a collect into a full normal recording (that would spend the daily quota).
            raise SystemExit(f"no batch was sent for this take and {len(missing)} chunk(s) are missing; "
                             f"run it with --batch submit first")
        # The normal run below uses the cached chunks, records again only the few that came back
        # faulty or empty, and assembles the take.

    voices = [v.strip() for v in args.audition.split(",")] if args.audition else [args.voice]
    if args.audition:
        chunks = chunks[:1]
    redo = {int(n) for n in args.redo.split(",")} if args.redo else set()
    interval = 60 / args.rpm
    last_call = 0.0

    for voice in voices:
        args.voice = voice
        name = "audition" if args.audition else (args.name or voice.lower())
        out_dir = OUT / args.slug / name
        chunk_dir = out_dir / "chunks"
        chunk_dir.mkdir(parents=True, exist_ok=True)
        results, pieces, sr = [], [], 24000
        stopped = None
        unanswered = []  # chunks the API never answered; the run goes on and they are retried next time

        for c in chunks:
            path = chunk_file(args, voice, c, chunk_dir)
            if c["i"] in redo and path.exists():
                path.unlink()
            takes, fault = 0, None
            if path.exists():
                with wave.open(str(path), "rb") as w:
                    sr = w.getframerate()
                    pcm = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").copy()
                check = check_chunk(pcm, sr, c["words"])
            else:
                while True:
                    takes += 1
                    print(f"  {c['i']:>3}  requesting ({c['words']} words, take {takes}) {time.strftime('%H:%M:%S')}", flush=True)
                    wait = interval - (time.time() - last_call)
                    if needs_api and wait > 0:
                        time.sleep(wait)
                    last_call = time.time()
                    try:
                        pcm, sr = mock_synthesize(c["text"]) if args.mock else synthesize_with_retry(client, args, c["text"])
                    except QuotaStop as e:
                        stopped = str(e)
                        break
                    except TimeoutError as e:
                        unanswered.append(c["i"])
                        print(f"  {c['i']:>3}  SKIPPED, no answer ({e}); paragraphs {c['paras']}: {c['text'][:80]}...", flush=True)
                        pcm = None
                        break
                    check = check_chunk(pcm, sr, c["words"])
                    fault = hard_fail(check, args)
                    if not fault or takes > args.retakes:
                        break
                    print(f"  {c['i']:>3}  retake: {fault}")
                if stopped:
                    break
                if pcm is None:
                    continue
                write_wav(path, pcm, sr)
            print(f"  {c['i']:>3}  {voice:<12} {check['seconds']:>6.1f}s  {check['wpm']:>5.1f} wpm  "
                  f"pitch {check['pitch_hz'] or '-':>6}  {'cached' if not takes else f'{takes} take(s)'}"
                  f"{'  FAULT: ' + fault if fault else ''}")
            results.append({"chunk": c["i"], "paragraphs": c["paras"], "words": c["words"], "heading": c["heading"],
                            "file": path.name, "takes": takes, "fault": fault, **check})
            pieces.append(trim(pcm, sr))

        if stopped:
            print(f"\nQuota reached after {len(results)} of {len(chunks)} chunks. The recorded chunks are saved; "
                  f"run the same command again later to continue.\n  {stopped}")
            return
        if unanswered:
            print(f"\nNOT ASSEMBLED: {len(unanswered)} of {len(chunks)} chunks got no answer: {unanswered}. "
                  f"The other chunks are saved; run the same take again to retry only these.")
            sys.exit(3)

        if args.audition:
            pcm, _ = normalise(pieces[0], sr, args.lufs)
            write_mp3(out_dir / f"{voice.lower()}.mp3", pcm, sr, args.kbps)
            continue

        # Flag chunks that stand out from the rest of the take: pace, and pitch (a voice switch).
        for field, limit, label in (("wpm", 0.25, "pace"), ("pitch_hz", 0.12, "pitch")):
            values = [r[field] for r in results if r[field]]
            if len(values) >= 4:
                mid = float(np.median(values))
                for r in results:
                    if r[field] and abs(r[field] - mid) / mid > limit:
                        r.setdefault("listen", []).append(f"{label} {r[field]} vs median {mid:.1f}")

        # Join: a short lead-in, a gap between chunks, a longer one before a heading.
        parts, offset = [np.zeros(int(sr * 0.3), dtype="<i2")], 0.3
        for r, piece in zip(results, pieces):
            if r["chunk"] != results[0]["chunk"]:
                gap = args.gap * (2 if r["heading"] else 1)
                parts.append(np.zeros(int(sr * gap), dtype="<i2"))
                offset += gap
            r["start"] = round(offset, 2)
            parts.append(piece)
            offset += len(piece) / sr
        parts.append(np.zeros(int(sr * 0.8), dtype="<i2"))
        full, loud = normalise(np.concatenate(parts), sr, args.lufs)
        seconds = len(full) / sr

        mp3_path = out_dir / f"{args.slug}.{name}.mp3"
        write_wav(out_dir / f"{args.slug}.{name}.wav", full, sr)
        write_mp3(mp3_path, full, sr, args.kbps)
        audio_tokens = int(sum(r["seconds"] * max(r["takes"], 0) for r in results) * AUDIO_TOKENS_PER_SECOND)
        report = {
            "slug": args.slug, "source": str(source.relative_to(ROOT)) if source.is_relative_to(ROOT) else str(source),
            "paragraphs": [first, last], "model": args.model, "voice": voice, "style": args.style,
            "chars_per_token": round(cpt, 2), "chars_per_token_measured": measured,
            "duration_seconds": round(seconds, 1), "words": words, "wpm": round(words / seconds * 60, 1),
            "loudness": loud, "sample_rate": sr, "mp3_kbps": args.kbps,
            "audio_tokens_this_run": audio_tokens, "cost_usd_this_run": round(audio_tokens / 1e6 * args.price, 3),
            "chunks": results,
        }
        (out_dir / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

        to_listen = [r for r in results if r.get("listen") or r["fault"] or r["clipped"]]
        print(f"\n{mp3_path.relative_to(ROOT)}  {int(seconds // 60)}:{int(seconds % 60):02d}  "
              f"{loud['lufs_after']} LUFS  ~${report['cost_usd_this_run']} this run")
        for r in to_listen:
            why = "; ".join((r.get("listen") or []) + ([r["fault"]] if r["fault"] else []) + (["clipping"] if r["clipped"] else []))
            print(f"  listen to chunk {r['chunk']} at {int(r['start'] // 60)}:{int(r['start'] % 60):02d}: {why}")
        if not to_listen:
            print("  no chunk stands out on pace or pitch")

    if args.audition:
        print(f"\nauditions: {(OUT / args.slug / 'audition').relative_to(ROOT)}/")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
