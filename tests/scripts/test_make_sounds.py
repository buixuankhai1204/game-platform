import importlib.util
import random
import struct
import tempfile
import unittest
import wave
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "make-sounds.py"
spec = importlib.util.spec_from_file_location("make_sounds", SCRIPT)
sounds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sounds)


def shrillness(samples):
    return sum(a * b < 0 for a, b in zip(samples, samples[1:])) / len(samples)


class MakeSounds(unittest.TestCase):
    def test_each_sound_is_short_small_audible_and_does_not_click(self):
        with tempfile.TemporaryDirectory() as folder:
            for name, make in sounds.SOUNDS.items():
                with self.subTest(name):
                    samples = make()
                    path = Path(folder) / f"{name}.wav"
                    sounds.write(path, samples)
                    self.assertLess(path.stat().st_size, 60_000 if name in ("bird", "stone") else 40_000)
                    self.assertTrue(0.5 < max(abs(s) for s in samples) < 0.8)
                    self.assertLess(abs(samples[0]), 0.01)
                    self.assertLess(abs(samples[-1]), 0.01)
                    self.assertEqual(samples, make())

    def test_the_shipped_files_are_what_the_script_makes(self):
        for name, make in sounds.SOUNDS.items():
            with self.subTest(name), wave.open(str(sounds.ROOT / f"{name}.wav")) as shipped:
                data = shipped.readframes(shipped.getnframes())
                kept = struct.unpack(f"<{len(data) // 2}h", data)
                made = [round(s * 32767) for s in make()]
                self.assertEqual(len(kept), len(made))
                self.assertLessEqual(max(abs(a - b) for a, b in zip(kept, made)), 1)

    def test_a_stone_thuds_as_before_and_then_alarms_the_hens_for_a_second(self):
        samples = sounds.stone()
        thud = sounds.thud(0.26, random.Random(4))
        top = max(abs(s) for s in thud)
        for made, alone in zip(samples[:int(0.2 * sounds.RATE)], thud):
            self.assertAlmostEqual(made, 0.7 * alone / top, places=6)
        tenth = sounds.RATE // 10
        alarm = samples[2 * tenth:]
        self.assertGreater(len(alarm), sounds.RATE)
        for start in range(0, sounds.RATE, tenth):
            loudness = sum(abs(s) for s in alarm[start:start + tenth]) / tenth
            self.assertGreater(loudness, 0.03, start / sounds.RATE)

    def test_a_press_is_a_knock_that_is_gone_at_once(self):
        samples = sounds.press()
        self.assertLess(len(samples) / sounds.RATE, 0.15)
        third = len(samples) // 3
        start, middle, end = (sum(abs(s) for s in samples[i * third:(i + 1) * third]) for i in range(3))
        self.assertGreater(start, 2 * middle)
        self.assertGreater(middle, 2 * end)

    def test_a_gust_swells_and_fades(self):
        samples = sounds.gust()
        fifth = len(samples) // 5
        start, _, middle, _, end = (sum(abs(s) for s in samples[i * fifth:(i + 1) * fifth]) for i in range(5))
        self.assertGreater(middle, 3 * start)
        self.assertGreater(middle, 3 * end)

    def test_a_bird_is_the_shrillest(self):
        heard = {name: shrillness(make()) for name, make in sounds.SOUNDS.items()}
        others = max(rate for name, rate in heard.items() if name != "bird")
        self.assertGreater(heard["bird"], 1.5 * others, heard)

    def test_a_bird_screams_down_and_then_beats_its_wings_once(self):
        samples = sounds.bird()
        at = lambda start, end: samples[int(start * sounds.RATE):int(end * sounds.RATE)]
        falling = [shrillness(at(start, start + 0.2)) for start in (0.05, 0.25, 0.45, 0.65)]
        self.assertEqual(falling, sorted(falling, reverse=True))
        self.assertGreater(falling[0], 1.4 * falling[-1])
        self.assertLess(shrillness(at(1.02, 1.3)), falling[-1] / 5)
        loudness = [sum(abs(s) for s in at(start, start + 0.05)) for start in (0.93, 1.1, 1.26)]
        self.assertGreater(loudness[1], 3 * loudness[0])
        self.assertGreater(loudness[1], 3 * loudness[2])


if __name__ == "__main__":
    unittest.main()
