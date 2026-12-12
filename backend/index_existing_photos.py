
from pathlib import Path
from datetime import datetime
import mimetypes

from PIL import Image, ExifTags
from sqlalchemy import select

from database import SessionLocal
from models import Photo


# --------------------------------------------------
# PATHS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


# --------------------------------------------------
# PHOTO METADATA
# --------------------------------------------------

def extract_photo_metadata(path: Path):

    with Image.open(path) as image:

        width, height = image.size
        image_format = image.format
        image_mode = image.mode

        captured_at = None

        exif = image.getexif()

        if exif:
            exif_data = {
                ExifTags.TAGS.get(tag_id, tag_id): value
                for tag_id, value in exif.items()
            }

            date_value = (
                exif_data.get("DateTimeOriginal")
                or exif_data.get("DateTimeDigitized")
                or exif_data.get("DateTime")
            )

            if date_value:
                try:
                    captured_at = datetime.strptime(
                        str(date_value),
                        "%Y:%m:%d %H:%M:%S"
                    )
                except (ValueError, TypeError):
                    pass

        if captured_at is None:
            captured_at = datetime.fromtimestamp(
                path.stat().st_mtime
            )

        return {
            "width": width,
            "height": height,
            "captured_at": captured_at,
            "metadata_json": {
                "format": image_format,
                "mode": image_mode
            }
        }


# --------------------------------------------------
# INDEX EXISTING PHOTOS
# --------------------------------------------------

def index_existing_photos():

    if not UPLOAD_DIR.exists():
        print("Upload directory does not exist.")
        return

    files = [
        path for path in UPLOAD_DIR.iterdir()
        if path.is_file()
        and path.suffix.lower() in ALLOWED_EXTENSIONS
    ]

    inserted = 0
    skipped = 0
    failed = 0

    with SessionLocal() as db:

        try:
            for path in files:

                existing = db.scalar(
                    select(Photo).where(
                        Photo.filename == path.name
                    )
                )

                if existing:
                    print(f"Already indexed: {path.name}")
                    skipped += 1
                    continue

                try:
                    metadata = extract_photo_metadata(path)

                    relative_path = path.relative_to(
                        BASE_DIR
                    ).as_posix()

                    mime_type = mimetypes.guess_type(
                        path.name
                    )[0]

                    photo = Photo(
                        filename=path.name,
                        original_name=None,
                        file_path=relative_path,
                        mime_type=mime_type,
                        size_bytes=path.stat().st_size,
                        width=metadata["width"],
                        height=metadata["height"],
                        captured_at=metadata["captured_at"],
                        metadata_json=metadata["metadata_json"]
                    )

                    db.add(photo)
                    inserted += 1

                    print(f"Indexed: {path.name}")

                except Exception as error:
                    failed += 1
                    print(f"Skipped invalid photo {path.name}: {error}")

            db.commit()

        except Exception:
            db.rollback()
            raise

    print("\n---------- INDEXING SUMMARY ----------")
    print(f"Total photos found: {len(files)}")
    print(f"New photos indexed: {inserted}")
    print(f"Already indexed: {skipped}")
    print(f"Failed: {failed}")
    print("--------------------------------------")


if __name__ == "__main__":
    index_existing_photos()
