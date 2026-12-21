import hashlib
import io
import threading
from concurrent.futures import ThreadPoolExecutor

import pytest
from PIL import Image

from app.services import images


def picture(size=(50, 40), fmt="PNG", **options):
    output = io.BytesIO()
    image = Image.new("RGB", size, "blue")
    image.save(output, format=fmt, **options)
    return output.getvalue()


class ShortStream(io.BytesIO):
    content_type = "image/gif"
    content_length = 3

    def read(self, size=-1):
        return super().read(min(size, 491))


@pytest.mark.parametrize("fmt", ["PNG", "WEBP", "JPEG"])
def test_real_content_and_byte_limits(fmt):
    data = picture(fmt=fmt).ljust(5_000_000, b" ")
    prepared = images.prepare(ShortStream(data))
    assert prepared.digest == hashlib.sha256(data).digest()
    assert Image.open(io.BytesIO(prepared.data)).format == "WEBP"
    for stream in (ShortStream, io.BytesIO):
        with pytest.raises(images.TooLarge):
            images.prepare(stream(data + b" "))


@pytest.mark.parametrize(
    "size,expected",
    [
        ((5000, 5000), (1600, 1600)),
        ((10000, 1000), (1600, 160)),
        ((10000, 1), (1600, 1)),
        ((1, 10000), (1, 1600)),
        ((3200, 803), (1600, 402)),
        ((3200, 801), (1600, 400)),
        ((5001, 5000), None),
        ((10001, 1000), None),
    ],
)
def test_dimensions(size, expected):
    source = io.BytesIO(picture(size))
    if expected is None:
        with pytest.raises(images.InvalidImage):
            images.prepare(source)
    else:
        assert Image.open(io.BytesIO(images.prepare(source).data)).size == expected


def test_invalid_input_and_privacy(caplog):
    extra = Image.new("RGB", (50, 40), "red")
    for raw in (
        b"private-gps",
        picture(fmt="BMP"),
        picture()[:39],
        picture()[:-12],
        picture(save_all=True, append_images=[extra]),
        picture(fmt="WEBP", save_all=True, append_images=[extra]),
        picture(fmt="MPO", save_all=True, append_images=[extra]),
    ):
        with pytest.raises(images.InvalidImage) as exc:
            images.prepare(io.BytesIO(raw))
        for marker in ("private-gps", raw.hex(), hashlib.sha256(raw).hexdigest()):
            assert marker not in str(exc.value)
            assert marker not in caplog.text


def test_metadata_alpha_orientation_and_quality(monkeypatch):
    exif = Image.Exif()
    exif[274] = 6
    exif[34853] = {1: "N", 2: (41, 1, 2)}
    exif[270] = "private-gps"
    source = Image.new("RGBA", (80, 40), (0, 0, 255, 120))
    source.paste("red", (0, 0, 20, 20))
    buf = io.BytesIO()
    source.save(buf, "PNG", exif=exif)
    buf.seek(0)
    original = Image.Image.save
    qualities = []

    def capture(self, fp, format=None, **kwargs):
        qualities.append(kwargs.get("quality"))
        return original(self, fp, format, **kwargs)

    monkeypatch.setattr(Image.Image, "save", capture)
    result = images.prepare(buf)
    assert result.digest == hashlib.sha256(buf.getvalue()).digest()
    assert b"private-gps" not in result.data
    out = Image.open(io.BytesIO(result.data))
    assert out.size == (40, 80) and not out.getexif()
    assert qualities == [85]
    red = out.getchannel("R").getpixel((30, 10))
    assert isinstance(red, int) and red > 200
    assert out.getchannel("A").getpixel((10, 70)) == 120


def test_capacity(monkeypatch):
    real = Image.open
    barrier = threading.Barrier(3, timeout=10)
    release = threading.Event()

    def hold(*args, **kwargs):
        if not release.is_set():
            barrier.wait()
            assert release.wait(10)
        return real(*args, **kwargs)

    raw = picture()
    monkeypatch.setattr(Image, "open", hold)
    with ThreadPoolExecutor(2) as pool:
        jobs = [pool.submit(images.prepare, io.BytesIO(data)) for data in (raw, b"bad")]
        barrier.wait()
        try:
            with pytest.raises(images.Busy):
                images.prepare(io.BytesIO(raw))
        finally:
            release.set()
        assert jobs[0].result()
        with pytest.raises(images.InvalidImage):
            jobs[1].result()
    monkeypatch.setattr(Image, "open", real)
    assert images.prepare(io.BytesIO(raw))
