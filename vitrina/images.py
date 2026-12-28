import base64
import io

from PIL import Image, ImageOps, UnidentifiedImageError


def to_data_uri(path, max_side=900, quality=80):
    """Ужимает фото и отдаёт как data:image/jpeg;base64,... чтобы всё жило в одном файле."""
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im)  # фото с телефона бывают повёрнуты через exif
        im.thumbnail((max_side, max_side))
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGB", im.size, "white")
            bg.paste(im, mask=im.getchannel("A"))
            im = bg
        elif im.mode != "RGB":
            im = im.convert("RGB")
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=quality, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


class ImageCache:
    def __init__(self, max_side=900):
        self.max_side = max_side
        self.cache = {}
        self.broken = []

    def get(self, path):
        if path not in self.cache:
            try:
                self.cache[path] = to_data_uri(path, self.max_side)
            except (OSError, UnidentifiedImageError, ValueError):
                self.cache[path] = None
                self.broken.append(path)
        return self.cache[path]
