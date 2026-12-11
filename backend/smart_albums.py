
from pathlib import Path
from datetime import datetime
from collections import defaultdict

from fastapi import APIRouter
from PIL import Image, ExifTags

router = APIRouter()

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"


def get_photo_datetime(path: Path) -> datetime:
    try:
        with Image.open(path) as img:
            exif = img.getexif()

            if exif:
                exif_data = {
                    ExifTags.TAGS.get(key, key): value
                    for key, value in exif.items()
                }

                date_value = (
                    exif_data.get("DateTimeOriginal")
                    or exif_data.get("DateTimeDigitized")
                    or exif_data.get("DateTime")
                )

                if date_value:
                    return datetime.strptime(
                        str(date_value), "%Y:%m:%d %H:%M:%S"
                    )

    except Exception:
        pass

    return datetime.fromtimestamp(path.stat().st_mtime)


@router.get("/api/smart-albums")
def get_smart_albums():
    if not UPLOAD_DIR.exists():
        return {
            "message": "Upload folder not found",
            "total_photos": 0,
            "total_albums": 0,
            "albums": []
        }

    grouped_photos = defaultdict(list)
    total_photos = 0

    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp"}

    for path in UPLOAD_DIR.iterdir():
        if not path.is_file() or path.suffix.lower() not in allowed_extensions:
            continue

        try:
            captured_at = get_photo_datetime(path)
            album_key = captured_at.strftime("%Y-%m")

            photo = {
                "filename": path.name,
                "url": f"/api/media/{path.name}",
                "captured_at": captured_at.isoformat()
            }

            grouped_photos[album_key].append(photo)
            total_photos += 1

        except Exception:
            continue

    albums = []

    for album_key, photos in grouped_photos.items():
        photos.sort(key=lambda p: p["captured_at"], reverse=True)

        month_date = datetime.strptime(album_key, "%Y-%m")

        albums.append({
            "album_id": album_key,
            "title": month_date.strftime("%B %Y"),
            "photo_count": len(photos),
            "cover_photo": photos[0]["url"],
            "photos": photos
        })

    albums.sort(key=lambda album: album["album_id"], reverse=True)

    return {
        "message": "Smart albums generated successfully",
        "total_photos": total_photos,
        "total_albums": len(albums),
        "albums": albums
    }
