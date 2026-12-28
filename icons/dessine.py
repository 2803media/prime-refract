"""Dessine l'icône : un triangle de lecture qui envoie trois traits. Bibliothèque standard seule."""
import struct
import zlib
from pathlib import Path

BACK, WHITE = (32, 28, 64), (255, 255, 255)
RAYS = [(0.34, (255, 122, 89)), (0.50, (255, 205, 86)), (0.66, (88, 201, 190))]


def colour(x, y):
    """Couleur au point (x, y) d'un carré de côté 1, ou None hors du carré arrondi."""
    r = 0.22
    dx, dy = max(r - x, 0, x - (1 - r)), max(r - y, 0, y - (1 - r))
    if dx * dx + dy * dy > r * r:
        return None
    if 0.18 <= x <= 0.56 and abs(y - 0.5) <= 0.27 * (0.56 - x) / 0.38:
        return WHITE
    for centre, ray in RAYS:
        if 0.62 <= x <= 0.84 and abs(y - centre) <= 0.045:
            return ray
    return BACK


def png(size, samples=4):
    rows = b""
    for row in range(size):
        rows += b"\0"
        for column in range(size):
            points = [colour((column + (i + 0.5) / samples) / size, (row + (j + 0.5) / samples) / size)
                      for i in range(samples) for j in range(samples)]
            inside = [p for p in points if p]
            mean = [round(sum(c) / len(inside)) for c in zip(*inside)] if inside else [0, 0, 0]
            rows += bytes(mean + [round(255 * len(inside) / len(points))])

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")


for size in (16, 32, 48, 128):
    Path(__file__).with_name(f"{size}.png").write_bytes(png(size))
