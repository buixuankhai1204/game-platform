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


def thud(seconds, noise):
    samples, phase, low = [], 0.0, 0.0
    count = int(seconds * RATE)
    for i in range(count):
        time = i / RATE
        phase += 2 * math.pi * (95 + 190 * math.exp(-time * 28)) / RATE
        low += 0.16 * (noise.uniform(-1, 1) - low)
        body = math.sin(phase) * math.exp(-time * 20) + 1.6 * low * math.exp(-time * 45)
        samples.append(min(1, time / 0.003) * min(1, (count - i) / (0.02 * RATE)) * body)
    return samples


def wind(seconds, calm, strong, noise):
    samples, low, band = [], 0.0, 0.0
    count = int(seconds * RATE)
    for i in range(count):
        swell = math.sin(math.pi * (i / count) ** 0.8) ** 2
        cutoff = 2 * math.sin(math.pi * (calm + (strong - calm) * swell) / RATE)
        low += cutoff * band
        band += cutoff * (noise.uniform(-1, 1) - low - 0.45 * band)
        samples.append(swell * (0.5 * band + low))
    return samples


def scream(seconds, high, low, noise):
    samples, phase, rough = [], 0.0, 0.0
    count = int(seconds * RATE)
    for i in range(count):
        along, time = i / count, i / RATE
        pitch = high * (low / high) ** (along ** 1.3) * min(1, 0.8 + 0.2 * time / 0.05)
        rough += 0.06 * (noise.uniform(-1, 1) - rough)
        phase += 2 * math.pi * pitch * (1 + 0.12 * rough) / RATE
        tone = math.sin(phase) + 0.45 * math.sin(2 * phase + 0.6) + 0.2 * math.sin(3 * phase)
        rasp = 1 - (0.25 + 0.3 * along) * (0.5 + 0.5 * math.sin(2 * math.pi * 83 * time + 9 * rough))
        breath = 0.22 * noise.uniform(-1, 1)
        envelope = min(1, time / 0.03) * min(1, (1 - along) / 0.4) ** 1.3
        samples.append(envelope * rasp * (tone + breath))
    return samples


def wing_beat(seconds, noise):
    samples, low, band = [], 0.0, 0.0
    count = int(seconds * RATE)
    for i in range(count):
        along = i / count
        stroke = math.sin(math.pi * along ** 0.6) ** 2
        cutoff = 2 * math.sin(math.pi * (80 + 130 * stroke) / RATE)
        low += cutoff * band
        band += cutoff * (noise.uniform(-1, 1) - low - 0.7 * band)
        samples.append(stroke * (low + 0.4 * band))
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


def stone():
    noise = random.Random(4)
    return mix(1.32, 0.7, [
        (0.0, 1.0, thud(0.26, noise)),
        (0.2, 0.45, voice(0.1, (470, 740, 400), 0.35, 0.4, noise)),
        (0.29, 0.6, voice(0.14, (560, 900, 440), 0.45, 0.4, noise)),
        (0.38, 0.4, voice(0.1, (420, 650, 360), 0.35, 0.4, noise)),
        (0.46, 0.65, voice(0.22, (520, 860, 380), 0.5, 0.4, noise)),
        (0.56, 0.4, voice(0.11, (620, 980, 480), 0.4, 0.4, noise)),
        (0.65, 0.4, voice(0.1, (440, 690, 370), 0.35, 0.4, noise)),
        (0.72, 0.7, voice(0.32, (580, 980, 370), 0.55, 0.45, noise)),
        (0.84, 0.4, voice(0.12, (490, 760, 400), 0.4, 0.4, noise)),
        (0.95, 0.4, voice(0.1, (640, 1010, 500), 0.4, 0.4, noise)),
        (1.02, 0.6, voice(0.29, (500, 840, 340), 0.5, 0.45, noise)),
        (1.1, 0.3, voice(0.12, (430, 670, 360), 0.35, 0.4, noise)),
    ])


def gust():
    return mix(0.9, 0.6, [(0.0, 1.0, wind(0.9, 260, 800, random.Random(5)))])


def bird():
    noise = random.Random(6)
    return mix(1.32, 0.6, [
        (0.0, 1.0, scream(0.95, 3100, 1650, noise)),
        (1.0, 0.75, wing_beat(0.32, noise)),
    ])


def press():
    return mix(0.12, 0.55, [(0.0, 1.0, wood(0.12, 392.0))])


SOUNDS = {"pick": pick, "win": win, "lose": lose, "stone": stone, "gust": gust, "bird": bird, "press": press}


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
