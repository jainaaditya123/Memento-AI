
from pathlib import Path
from uuid import uuid4
from datetime import datetime
import mimetypes

from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from PIL import Image, ExifTags

from sqlalchemy import func

from database import Base, engine, SessionLocal
from models import Photo

from face_engine import search_gallery, DEFAULT_THRESHOLD
from best_shots import router as best_shots_router
from duplicate_detector import router as duplicate_router
from event_detector import router as event_router
from smart_albums import router as smart_albums_router


# --------------------------------------------------
# APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="Memento AI",
    description="AI-powered Visual Memory and Photo Discovery Platform",
    version="1.0.0"
)

app.include_router(best_shots_router)
app.include_router(duplicate_router)
app.include_router(event_router)
app.include_router(smart_albums_router)


@app.on_event("startup")
async def initialize_database():
    Base.metadata.create_all(bind=engine)


# --------------------------------------------------
# CORS
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# STORAGE CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

STORAGE_DIR = BASE_DIR / "storage"
UPLOAD_DIR = STORAGE_DIR / "uploads"

STORAGE_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

MAX_FILE_SIZE = 20 * 1024 * 1024


# --------------------------------------------------
# IMAGE METADATA EXTRACTION
# --------------------------------------------------

def extract_photo_metadata(image_path: Path):
    captured_at = None
    width = None
    height = None
    image_format = None
    image_mode = None

    try:
        with Image.open(image_path) as image:
            image_format = image.format
            image_mode = image.mode
            width, height = image.size

            exif = image.getexif()

            if exif:
                exif_data = {
                    ExifTags.TAGS.get(tag_id, str(tag_id)): value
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
                        captured_at = None

    except Exception as error:
        raise ValueError(f"Invalid or unreadable image: {error}")

    if captured_at is None:
        captured_at = datetime.fromtimestamp(image_path.stat().st_mtime)

    metadata = {
        "format": image_format,
        "mode": image_mode
    }

    return width, height, captured_at, metadata


# --------------------------------------------------
# DATABASE PHOTO RECORD
# --------------------------------------------------

def save_photo_to_database(
    filename: str,
    original_name: str,
    file_path: Path,
    mime_type: str,
    size_bytes: int
):
    width, height, captured_at, metadata = extract_photo_metadata(
        file_path
    )

    relative_path = file_path.relative_to(BASE_DIR).as_posix()

    db = SessionLocal()

    try:
        photo = Photo(
            filename=filename,
            original_name=original_name,
            file_path=relative_path,
            mime_type=mime_type,
            size_bytes=size_bytes,
            width=width,
            height=height,
            captured_at=captured_at,
            metadata_json=metadata
        )

        db.add(photo)
        db.commit()
        db.refresh(photo)

        return photo.id

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


# --------------------------------------------------
# HOME
# --------------------------------------------------

@app.get("/")
async def home():
    return {
        "app": "Memento AI",
        "message": "Welcome to Memento AI API",
        "status": "running"
    }


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "backend": "online",
        "application": "Memento AI"
    }


# --------------------------------------------------
# DASHBOARD STATISTICS
# --------------------------------------------------

@app.get("/api/dashboard")
async def dashboard():

    db = SessionLocal()

    try:
        total_photos = db.query(func.count(Photo.id)).scalar() or 0

        total_size = sum(
            file.stat().st_size
            for file in UPLOAD_DIR.iterdir()
            if file.is_file()
            and file.suffix.lower() in ALLOWED_EXTENSIONS
        )

        return {
            "total_photos": total_photos,
            "people_indexed": 0,
            "total_events": 0,
            "storage_used": f"{total_size / (1024 ** 3):.2f} GB"
        }

    finally:
        db.close()


# --------------------------------------------------
# UPLOAD PHOTOS
# --------------------------------------------------

@app.post("/api/media/upload")
async def upload_photos(files: list[UploadFile] = File(...)):

    if not files:
        raise HTTPException(
            status_code=400,
            detail="No files selected"
        )

    uploaded = []

    for file in files:

        original_name = file.filename or "unnamed_image"
        extension = Path(original_name).suffix.lower()

        if extension not in ALLOWED_EXTENSIONS:
            await file.close()
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported image format: {original_name}"
            )

        if file.content_type not in ALLOWED_CONTENT_TYPES:
            await file.close()
            raise HTTPException(
                status_code=400,
                detail=f"Invalid image content type: {original_name}"
            )

        unique_name = f"{uuid4().hex}{extension}"
        destination = UPLOAD_DIR / unique_name
        size = 0

        try:
            with destination.open("wb") as output:

                while True:
                    chunk = await file.read(1024 * 1024)

                    if not chunk:
                        break

                    size += len(chunk)

                    if size > MAX_FILE_SIZE:
                        raise HTTPException(
                            status_code=413,
                            detail=f"{original_name} exceeds 20 MB"
                        )

                    output.write(chunk)

            if size == 0:
                raise HTTPException(
                    status_code=400,
                    detail=f"{original_name} is empty"
                )

            # Validate image and save its metadata in SQLite.
            photo_id = save_photo_to_database(
                filename=unique_name,
                original_name=original_name,
                file_path=destination,
                mime_type=file.content_type,
                size_bytes=size
            )

            uploaded.append({
                "id": photo_id,
                "original_name": original_name,
                "saved_name": unique_name,
                "size_bytes": size,
                "status": "uploaded"
            })

        except HTTPException:
            if destination.exists():
                destination.unlink()
            raise

        except ValueError as error:
            if destination.exists():
                destination.unlink()

            raise HTTPException(
                status_code=400,
                detail=str(error)
            )

        except Exception:
            if destination.exists():
                destination.unlink()

            raise HTTPException(
                status_code=500,
                detail="Photo upload or database save failed."
            )

        finally:
            await file.close()

    return {
        "message": "Photos uploaded successfully",
        "uploaded_count": len(uploaded),
        "files": uploaded
    }


# --------------------------------------------------
# GET ALL PHOTOS
# --------------------------------------------------

@app.get("/api/media")
async def get_all_photos():

    photos = [
        file for file in UPLOAD_DIR.iterdir()
        if file.is_file()
        and file.suffix.lower() in ALLOWED_EXTENSIONS
    ]

    photos.sort(
        key=lambda file: file.stat().st_mtime,
        reverse=True
    )

    result = []

    for photo in photos:
        result.append({
            "id": photo.stem,
            "filename": photo.name,
            "url": f"/api/media/{photo.name}",
            "size_bytes": photo.stat().st_size,
            "created_at": photo.stat().st_mtime
        })

    return {
        "total": len(result),
        "photos": result
    }


# --------------------------------------------------
# DISPLAY INDIVIDUAL PHOTO
# --------------------------------------------------

@app.get("/api/media/{filename}")
async def get_photo(filename: str):

    if Path(filename).name != filename:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename"
        )

    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format"
        )

    photo_path = UPLOAD_DIR / filename

    if not photo_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Photo not found"
        )

    return FileResponse(
        path=photo_path,
        media_type={
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp"
        }[extension],
        filename=filename
    )


# --------------------------------------------------
# AI FACE SEARCH
# --------------------------------------------------

@app.post("/api/face-search")
async def face_search(
    reference: UploadFile = File(...),
    threshold: float = Form(DEFAULT_THRESHOLD)
):

    extension = Path(reference.filename or "").suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Reference photo must be JPG, JPEG, PNG or WEBP"
        )

    if reference.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid reference image content type"
        )

    if not -1.0 <= threshold <= 1.0:
        raise HTTPException(
            status_code=400,
            detail="Threshold must be between -1 and 1"
        )

    temp_path = STORAGE_DIR / f"reference_{uuid4().hex}{extension}"

    size = 0

    try:
        with temp_path.open("wb") as output:

            while True:
                chunk = await reference.read(1024 * 1024)

                if not chunk:
                    break

                size += len(chunk)

                if size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Reference photo exceeds 20 MB"
                    )

                output.write(chunk)

        if size == 0:
            raise HTTPException(
                status_code=400,
                detail="Reference photo is empty"
            )

        result = await run_in_threadpool(
            search_gallery,
            temp_path,
            UPLOAD_DIR,
            threshold
        )

        for match in result["matches"]:
            match["url"] = f"/api/media/{match['filename']}"

        return {
            "message": "Face search completed successfully",
            "total_matches": result["total_matches"],
            "threshold": result["threshold"],
            "matches": result["matches"]
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Face search failed. Check backend logs."
        )

    finally:
        if temp_path.exists():
            temp_path.unlink()

        await reference.close()
