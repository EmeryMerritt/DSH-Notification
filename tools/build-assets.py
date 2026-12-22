"""Rebuild distribution icon sizes and the original generic bell icon.

Development-only helper (requires Pillow). The plugin itself never needs this
at runtime. The source character artwork is never redrawn or cropped; only
LANCZOS-scaled RGBA copies are emitted for Windows toast and DSH icon limits.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parent.parent / "assets"


def build_fish_sizes() -> None:
    source = Image.open(ASSETS / "notification-fish.png").convert("RGBA")
    for size in (256, 128, 64):
        resized = source.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(ASSETS / f"notification-fish-{size}.png", optimize=True)


def build_generic_bell() -> None:
    # Draw at 4x for clean edges, then downsample. This is an original generic
    # notification glyph, not traced from any third-party icon set.
    scale = 4
    size = 256 * scale
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    def box(*xy: float) -> tuple[int, int, int, int]:
        return tuple(int(v * scale) for v in xy)

    draw.ellipse(box(18, 18, 238, 238), fill=(66, 103, 177, 255))
    draw.ellipse(box(27, 27, 229, 229), outline=(156, 194, 237, 255), width=3 * scale)
    white = (255, 255, 255, 255)
    # Handle, dome, body, flared lip, and clapper.
    draw.ellipse(box(108, 46, 148, 86), fill=white)
    draw.pieslice(box(72, 64, 184, 178), start=180, end=360, fill=white)
    draw.rounded_rectangle(box(80, 118, 176, 174), radius=14 * scale, fill=(255, 255, 255, 255))
    draw.pieslice(box(54, 150, 202, 194), start=0, end=180, fill=white)
    draw.rectangle(box(66, 166, 190, 178), fill=white)
    draw.ellipse(box(114, 182, 142, 210), fill=white)
    image = image.resize((256, 256), Image.Resampling.LANCZOS)
    image.save(ASSETS / "notification-bell-256.png", optimize=True)


if __name__ == "__main__":
    build_fish_sizes()
    build_generic_bell()
    print("Assets rebuilt.")
