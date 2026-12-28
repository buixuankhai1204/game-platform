import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "public" / "assets"
W, H, T = 20, 12, 16


def pixel(tile, x, y):
    if tile == 0:
        return (38, 40, 52, 255) if (x + y) % 8 else (46, 48, 62, 255)
    if tile == 1:
        return (86, 96, 128, 255) if x % 15 and y % 15 else (58, 64, 90, 255)
    if tile == 2:
        if (x - 7.5) ** 2 + (y - 7.5) ** 2 > 42:
            return (0, 0, 0, 0)
        return (20, 24, 30, 255) if y in (5, 6) and x in (5, 10) else (90, 220, 170, 255)
    return (250, 200, 60, 255) if (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 20 else (0, 0, 0, 0)


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def png(path):
    rows = b"".join(
        b"\0" + bytes(c for t in range(4) for x in range(T) for c in pixel(t, x, y))
        for y in range(T)
    )
    header = struct.pack(">IIBBBBB", T * 4, T, 8, 6, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9))
        + chunk(b"IEND", b"")
    )


def room(path):
    walls = [
        2 if x in (0, W - 1) or y in (0, H - 1) or (x == 10 and 3 <= y <= 8) else 0
        for y in range(H)
        for x in range(W)
    ]
    points = [("spawn", 2, 6), ("coin", 6, 2), ("coin", 15, 4), ("coin", 17, 9)]
    layer = dict(width=W, height=H, x=0, y=0, opacity=1, visible=True, type="tilelayer")
    data = {
        "type": "map", "version": "1.10", "orientation": "orthogonal", "renderorder": "right-down",
        "width": W, "height": H, "tilewidth": T, "tileheight": T, "infinite": False,
        "nextlayerid": 4, "nextobjectid": len(points) + 1,
        "tilesets": [dict(firstgid=1, name="basic", image="../tiles/basic.png", imagewidth=T * 4,
                          imageheight=T, tilewidth=T, tileheight=T, tilecount=4, columns=4,
                          margin=0, spacing=0)],
        "layers": [
            dict(layer, id=1, name="floor", data=[1] * (W * H)),
            dict(layer, id=2, name="walls", data=walls),
            dict(id=3, name="objects", type="objectgroup", x=0, y=0, opacity=1, visible=True,
                 draworder="topdown",
                 objects=[dict(id=i, name=n, type="", point=True, x=x * T + 8, y=y * T + 8,
                               width=0, height=0, rotation=0, visible=True)
                          for i, (n, x, y) in enumerate(points, 1)]),
        ],
    }
    path.write_text(json.dumps(data, indent=2) + "\n")


(ROOT / "tiles").mkdir(parents=True, exist_ok=True)
(ROOT / "maps").mkdir(parents=True, exist_ok=True)
png(ROOT / "tiles" / "basic.png")
room(ROOT / "maps" / "room.json")
