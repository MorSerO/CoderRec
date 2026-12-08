import struct
import zlib
import math
import os

def make_icon_rgba(size=256):
    """Render a crisp 256x256 Apple-squircle blue CoderRec </> icon in pure Python."""
    buf = bytearray(size * size * 4)
    cx = cy = (size - 1) / 2.0
    half = size * 0.42
    radius = size * 0.21

    def dist_to_seg(px, py, x1, y1, x2, y2):
        dx, dy = x2 - x1, y2 - y1
        l2 = dx * dx + dy * dy
        if l2 == 0:
            return math.hypot(px - x1, py - y1)
        t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / l2))
        return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))

    # Glyph segments normalized in 0..256 space
    s = size / 256.0
    left_chev = [(96*s, 88*s, 62*s, 128*s), (62*s, 128*s, 96*s, 168*s)]
    right_chev = [(160*s, 88*s, 194*s, 128*s), (194*s, 128*s, 160*s, 168*s)]
    slash_seg = [(140*s, 78*s, 116*s, 178*s)]
    stroke_r = 9.5 * s

    for y in range(size):
        for x in range(size):
            # Rounded rectangle SDF with 1px anti-aliasing
            qx = abs(x - cx) - (half - radius)
            qy = abs(y - cy) - (half - radius)
            sdf = math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - radius
            alpha_bg = max(0.0, min(1.0, 0.5 - sdf))
            if alpha_bg <= 0.0:
                continue

            # Subtle Apple vertical gradient (#188BFF -> #0066D6)
            ty = (y / float(size - 1))
            r = int(24 * (1 - ty) + 0 * ty)
            g = int(139 * (1 - ty) + 102 * ty)
            b = int(255 * (1 - ty) + 214 * ty)

            # Glyph anti-aliased overlay
            d_white = min(dist_to_seg(x, y, *seg) for seg in (left_chev + right_chev))
            w_cov = max(0.0, min(1.0, stroke_r + 0.7 - d_white))
            if w_cov > 0:
                r = int(r * (1 - w_cov) + 255 * w_cov)
                g = int(g * (1 - w_cov) + 255 * w_cov)
                b = int(b * (1 - w_cov) + 255 * w_cov)

            d_slash = dist_to_seg(x, y, *slash_seg[0])
            s_cov = max(0.0, min(1.0, (stroke_r * 0.88) + 0.7 - d_slash))
            if s_cov > 0:
                r = int(r * (1 - s_cov) + 175 * s_cov)
                g = int(g * (1 - s_cov) + 224 * s_cov)
                b = int(b * (1 - s_cov) + 255 * s_cov)

            idx = (y * size + x) * 4
            buf[idx] = r
            buf[idx + 1] = g
            buf[idx + 2] = b
            buf[idx + 3] = int(alpha_bg * 255)
    return bytes(buf)

def encode_png(width, height, rgba):
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba[y * stride:(y + 1) * stride])

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )

def encode_ico_from_png(png_bytes):
    # Modern Windows Vista/10/11 ICO supports embedded 256x256 PNG frame natively!
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png_bytes), 6 + 16)
    return header + entry + png_bytes

if __name__ == "__main__":
    out_dir = os.path.join(os.path.dirname(__file__), "..", "apps", "desktop", "build")
    os.makedirs(out_dir, exist_ok=True)
    rgba = make_icon_rgba(256)
    png = encode_png(256, 256, rgba)
    ico = encode_ico_from_png(png)
    with open(os.path.join(out_dir, "icon.png"), "wb") as f:
        f.write(png)
    with open(os.path.join(out_dir, "icon.ico"), "wb") as f:
        f.write(ico)
    print("Generated apps/desktop/build/icon.png and icon.ico")
