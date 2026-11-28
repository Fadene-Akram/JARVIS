"""Arabic text-to-speech through Groq's Orpheus model (Deepgram Aura is English-only).
Orpheus accepts about 200 characters per request, so long text is split, synthesized in
parallel and the WAV pieces are joined."""
import io
import os
import re
import struct
import wave
from concurrent.futures import ThreadPoolExecutor

import requests

URL = "https://api.groq.com/openai/v1/audio/speech"
MODEL = os.getenv("GROQ_TTS_ARABIC_MODEL", "canopylabs/orpheus-arabic-saudi")
VOICE = os.getenv("GROQ_TTS_ARABIC_VOICE", "lulwa")  # abdullah, fahad, sultan, lulwa, noura, aisha
LIMIT = 190

_ARABIC = re.compile(r"[\u0600-\u06FF]")


def is_arabic(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    return bool(letters) and sum(1 for c in letters if _ARABIC.match(c)) / len(letters) > 0.4


def split_text(text: str) -> list[str]:
    sentences = re.split(r"(?<=[.!?؟،,؛;:])\s+", text)
    out, buf = [], ""
    for s in sentences:
        while len(s) > LIMIT:
            cut = s.rfind(" ", 0, LIMIT)
            cut = cut if cut > 0 else LIMIT
            if buf:
                out.append(buf)
                buf = ""
            out.append(s[:cut])
            s = s[cut:].strip()
        if len(buf) + len(s) + 1 <= LIMIT:
            buf = f"{buf} {s}".strip()
        else:
            if buf:
                out.append(buf)
            buf = s
    if buf:
        out.append(buf)
    return [c for c in out if c.strip()]


def _synth(chunk: str) -> bytes:
    r = requests.post(
        URL,
        headers={"Authorization": f"Bearer {os.environ['GROQ_API_KEY']}"},
        json={"model": MODEL, "voice": VOICE, "input": chunk, "response_format": "wav"},
        timeout=30,
    )
    if not r.ok:  # surface Groq's own error message (e.g. "terms not accepted")
        raise RuntimeError(f"Groq TTS {r.status_code}: {r.text[:500]}")
    return r.content


def _pcm(wav: bytes):
    """Return (channels, sample_width, rate, pcm). Reads the chunks by hand because streamed WAVs
    (like Groq's) put 0 or 0xFFFFFFFF in the length fields, which Python's wave module chokes on."""
    if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
        raise ValueError("TTS response is not a WAV file")
    fmt, pos = None, 12
    while pos + 8 <= len(wav):
        chunk_id = wav[pos:pos + 4]
        size = struct.unpack("<I", wav[pos + 4:pos + 8])[0]
        body = pos + 8
        if chunk_id == b"fmt ":
            _, channels, rate, _, _, bits = struct.unpack("<HHIIHH", wav[body:body + 16])
            fmt = (channels, bits // 8, rate)
        elif chunk_id == b"data":
            if fmt is None:
                raise ValueError("WAV data before fmt chunk")
            data = wav[body:] if size in (0, 0xFFFFFFFF) or body + size > len(wav) else wav[body:body + size]
            frame = fmt[0] * fmt[1]
            return (*fmt, data[: len(data) - len(data) % frame])
        pos = body + size + (size & 1)
    raise ValueError("WAV has no data chunk")


def synthesize(text: str) -> bytes:
    chunks = split_text(text)
    with ThreadPoolExecutor(max_workers=3) as pool:
        wavs = list(pool.map(_synth, chunks))  # map keeps the order
    parts = [_pcm(w) for w in wavs]
    channels, width, rate, _ = parts[0]
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(width)
        w.setframerate(rate)
        w.writeframes(b"".join(p[3] for p in parts))
    return out.getvalue()