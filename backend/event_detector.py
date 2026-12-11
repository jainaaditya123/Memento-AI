
from pathlib import Path
from datetime import datetime, timedelta
from collections import defaultdict

from fastapi import APIRouter, Query
from PIL import Image, ExifTags

router = APIRouter(tags=["Smart Events"])

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"

MEDIA_URL = "/api/media/"


def get_photo_datetime(image_path: Path) -> datetime:
    """
    Read photo capture date from EXIF.
    If unavailable, use file creation/modification time.
    """

    try:
        with Image.open(image_path) as img:
            exif = img.getexif()

            if exif:
                exif_data = {
                    ExifTags.TAGS.get(tag_id, tag_id): value
                    for tag_id, value in exif.items()
                }

                capture_date = (
                    exif_data.get("DateTimeOriginal")
                    or exif_data.get("DateTimeDigitized")
                    or exif_data.get("DateTime")
                )

                if capture_date:
                    return datetime.strptime(
                        str(capture_date),
                        "%Y:%m:%d %H:%M:%S"
                    )

    except Exception:
        pass

    return datetime.fromtimestamp(image_path.stat().st_mtime)


def get_event_title(start_time: datetime) -> str:
    return start_time.strftime("%d %B %Y")


@router.get("/api/events")
def detect_events(
    gap_hours: int = Query(default=6, ge=1, le=48)
):
    """
    Automatically group uploaded photos into events
    using their capture timestamps.
    """

    if not UPLOAD_DIR.exists():
        return {
            "message": "Upload folder not found",
            "total_photos": 0,
            "total_events": 0,
            "events": []
        }

    supported_extensions = {
        ".jpg", ".jpeg", ".png", ".webp"
    }

    photos = []

    for image_path in UPLOAD_DIR.iterdir():

        if image_path.suffix.lower() not in supported_extensions:
            continue

        try:
            photo_time = get_photo_datetime(image_path)

            photos.append({
                "filename": image_path.name,
                "url": MEDIA_URL + image_path.name,
                "captured_at": photo_time
            })

        except Exception:
            continue

    photos.sort(key=lambda photo: photo["captured_at"])

    if not photos:
        return {
            "message": "No photos available for event detection",
            "total_photos": 0,
            "total_events": 0,
            "events": []
        }

    events = []
    current_event = []
    time_gap = timedelta(hours=gap_hours)

    for photo in photos:

        if not current_event:
            current_event.append(photo)
            continue

        previous_time = current_event[-1]["captured_at"]
        current_time = photo["captured_at"]

        if current_time - previous_time <= time_gap:
            current_event.append(photo)
        else:
            events.append(current_event)
            current_event = [photo]

    if current_event:
        events.append(current_event)

    formatted_events = []

    for index, event_photos in enumerate(events, start=1):

        start_time = event_photos[0]["captured_at"]
        end_time = event_photos[-1]["captured_at"]

        formatted_photos = [
            {
                "filename": photo["filename"],
                "url": photo["url"],
                "captured_at": photo["captured_at"].isoformat()
            }
            for photo in event_photos
        ]

        formatted_events.append({
            "event_id": index,
            "title": get_event_title(start_time),
            "photo_count": len(event_photos),
            "start_time": start_time.isoformat(),
            "end_time": end_time.isoformat(),
            "cover_photo": formatted_photos[0]["url"],
            "photos": formatted_photos
        })

    return {
        "message": "Smart event detection completed",
        "total_photos": len(photos),
        "total_events": len(formatted_events),
        "gap_hours": gap_hours,
        "events": formatted_events
    }
