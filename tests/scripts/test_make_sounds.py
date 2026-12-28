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


if __name__ == "__main__":
    unittest.main()
