import importlib.util
import struct
import tempfile
import unittest
import wave
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "make-sounds.py"
spec = importlib.util.spec_from_file_location("make_sounds", SCRIPT)
sounds = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sounds)


class MakeSounds(unittest.TestCase):
    def test_each_sound_is_short_small_audible_and_does_not_click(self):
        with tempfile.TemporaryDirectory() as folder:
            for name, make in sounds.SOUNDS.items():
                with self.subTest(name):
                    samples = make()
                    path = Path(folder) / f"{name}.wav"
                    sounds.write(path, samples)
                    self.assertLess(path.stat().st_size, 40_000)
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

    def test_a_gust_swells_and_fades(self):
        samples = sounds.gust()
        fifth = len(samples) // 5
        start, _, middle, _, end = (sum(abs(s) for s in samples[i * fifth:(i + 1) * fifth]) for i in range(5))
        self.assertGreater(middle, 3 * start)
        self.assertGreater(middle, 3 * end)

    def test_a_bird_is_the_shrillest(self):
        def crossings(samples):
            return sum(a * b < 0 for a, b in zip(samples, samples[1:])) / len(samples)

        heard = {name: crossings(make()) for name, make in sounds.SOUNDS.items()}
        others = max(rate for name, rate in heard.items() if name != "bird")
        self.assertGreater(heard["bird"], 1.5 * others, heard)


if __name__ == "__main__":
    unittest.main()
