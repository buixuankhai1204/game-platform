import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "public" / "assets" / "audio"
RATE = 22050
CLUCK_FORMANTS = ((950, 260, 1.0), (2300, 420, 0.45))
WOOD_PARTIALS = ((1.0, 1.0, 1.0), (3.93, 0.22, 4.0), (9.2, 0.06, 9.0))


def formants(frequency):
    return sum(gain / (1 + ((frequency - centre) / width) ** 2) for centre, width, gain in CLUCK_FORMANTS)


def voice(seconds, pitches, rasp, breath, noise):
    samples, phase, low, band = [], 0.0, 0.0, 0.0
    count = int(seconds * RATE)
    for i in range(count):
        along = i / count
        start, peak, end = pitches
        pitch = start + (peak - start) * along / 0.25 if along < 0.25 else peak + (end - peak) * (along - 0.25) / 0.75
        time = i / RATE
        pitch *= 1 + 0.02 * math.sin(2 * math.pi * 31 * time)
        phase += 2 * math.pi * pitch / RATE
        tone = sum(formants(h * pitch) * math.sin(h * phase) / h**0.3 for h in range(1, int(5000 / pitch) + 1))
        tone *= 1 - rasp * (0.5 + 0.5 * math.sin(2 * math.pi * 68 * time))
        low += 0.45 * (noise.uniform(-1, 1) - low)
        band += 0.2 * (low - band)
        envelope = min(1, time / 0.008) * min(1, (1 - along) / 0.45) ** 1.6
        samples.append(envelope * (tone + breath * (low - band)))
    return samples


def wood(seconds, pitch):
    samples = []
    count = int(seconds * RATE)
    for i in range(count):
        time = i / RATE
        ring = sum(
            gain * math.sin(2 * math.pi * pitch * ratio * time) * math.exp(-time * fade * 4.5 / seconds)
            for ratio, gain, fade in WOOD_PARTIALS
        )
        samples.append(min(1, time / 0.004) * min(1, (count - i) / (0.02 * RATE)) * ring)
    return samples


def mix(seconds, peak, parts):
    total = [0.0] * int(seconds * RATE)
    for start, loudness, samples in parts:
        top = max(abs(s) for s in samples)
        for i, sample in enumerate(samples, int(start * RATE)):
            total[i] += loudness * sample / top
    top = max(abs(s) for s in total)
    return [s * peak / top for s in total]


def pick():
    noise = random.Random(1)
    return mix(0.27, 0.7, [
        (0.0, 0.7, voice(0.085, (400, 520, 330), 0.25, 0.5, noise)),
        (0.11, 1.0, voice(0.15, (470, 690, 380), 0.2, 0.4, noise)),
    ])


def win():
    notes = ((0.0, 0.7, 523.25), (0.11, 0.75, 659.26), (0.22, 0.8, 783.99), (0.34, 1.0, 1046.5))
    parts = [(start, loudness, wood(0.5, pitch)) for start, loudness, pitch in notes]
    return mix(0.86, 0.65, parts + [(0.34, 0.35, wood(0.5, 783.99))])


def lose():
    noise = random.Random(3)
    return mix(0.86, 0.65, [
        (0.0, 0.75, voice(0.34, (520, 760, 250), 0.65, 0.9, noise)),
        (0.3, 0.8, wood(0.34, 440.0)),
        (0.48, 1.0, wood(0.38, 329.63)),
    ])


SOUNDS = {"pick": pick, "win": win, "lose": lose}


def write(path, samples):
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(struct.pack(f"<{len(samples)}h", *(round(s * 32767) for s in samples)))


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    for name, make in SOUNDS.items():
        write(ROOT / f"{name}.wav", make())
