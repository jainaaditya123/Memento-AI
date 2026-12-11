
from pathlib import Path

import cv2
import numpy as np


# --------------------------------------------------
# PATHS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

YUNET_MODEL = MODEL_DIR / "face_detection_yunet_2026may.onnx"
SFACE_MODEL = MODEL_DIR / "face_recognition_sface_2021dec.onnx"

SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Starting threshold for SFace cosine similarity.
# This is a similarity score, NOT a probability.
DEFAULT_THRESHOLD = 0.363


# --------------------------------------------------
# LOAD AI MODELS
# --------------------------------------------------

def load_models():
    if not YUNET_MODEL.exists():
        raise FileNotFoundError(f"YuNet model not found: {YUNET_MODEL}")

    if not SFACE_MODEL.exists():
        raise FileNotFoundError(f"SFace model not found: {SFACE_MODEL}")

    detector = cv2.FaceDetectorYN_create(
        str(YUNET_MODEL),
        "",
        (320, 320),
        0.9,
        0.3,
        5000
    )

    recognizer = cv2.FaceRecognizerSF_create(
        str(SFACE_MODEL),
        ""
    )

    return detector, recognizer


# Load models once when this module is imported.
face_detector, face_recognizer = load_models()


# --------------------------------------------------
# READ IMAGE
# --------------------------------------------------

def read_image(image_path):
    image_path = Path(image_path)

    if not image_path.exists():
        raise FileNotFoundError(f"Image not found: {image_path}")

    image = cv2.imread(str(image_path))

    if image is None:
        raise ValueError(f"Could not read image: {image_path}")

    return image


# --------------------------------------------------
# DETECT FACES
# --------------------------------------------------

def detect_faces(image):
    height, width = image.shape[:2]

    face_detector.setInputSize((width, height))

    _, faces = face_detector.detect(image)

    if faces is None:
        return []

    return list(faces)


# --------------------------------------------------
# GENERATE FACE EMBEDDING
# --------------------------------------------------

def get_face_embedding(image, face):
    aligned_face = face_recognizer.alignCrop(image, face)

    feature = face_recognizer.feature(aligned_face)

    feature = np.asarray(feature, dtype=np.float32).flatten()

    norm = np.linalg.norm(feature)

    if norm == 0:
        raise ValueError("Invalid face embedding generated")

    return feature / norm


# --------------------------------------------------
# EXTRACT REFERENCE FACE
# --------------------------------------------------

def extract_reference_embedding(reference_path):
    image = read_image(reference_path)

    faces = detect_faces(image)

    if len(faces) == 0:
        raise ValueError(
            "No face detected in reference photo. "
            "Please upload a clear face photo."
        )

    # If multiple faces exist, use the largest detected face.
    largest_face = max(
        faces,
        key=lambda face: face[2] * face[3]
    )

    embedding = get_face_embedding(image, largest_face)

    return embedding


# --------------------------------------------------
# COMPARE TWO FACE EMBEDDINGS
# --------------------------------------------------

def calculate_similarity(embedding1, embedding2):
    score = float(np.dot(embedding1, embedding2))

    return max(-1.0, min(1.0, score))


# --------------------------------------------------
# SEARCH GALLERY
# --------------------------------------------------

def search_gallery(
    reference_path,
    gallery_dir,
    threshold=DEFAULT_THRESHOLD
):
    reference_embedding = extract_reference_embedding(
        reference_path
    )

    gallery_dir = Path(gallery_dir)

    if not gallery_dir.exists():
        raise FileNotFoundError(
            f"Gallery folder not found: {gallery_dir}"
        )

    results = []

    for image_path in gallery_dir.iterdir():

        if image_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
            continue

        try:
            image = read_image(image_path)

            faces = detect_faces(image)

            if not faces:
                continue

            best_similarity = -1.0

            # Compare reference against every detected face.
            for face in faces:
                embedding = get_face_embedding(image, face)

                similarity = calculate_similarity(
                    reference_embedding,
                    embedding
                )

                best_similarity = max(
                    best_similarity,
                    similarity
                )

            if best_similarity >= threshold:
                results.append({
                    "filename": image_path.name,
                    "similarity": round(best_similarity, 4),
                    "similarity_percent": round(
                        best_similarity * 100, 2
                    ),
                    "faces_found": len(faces)
                })

        except Exception as error:
            print(
                f"Skipping {image_path.name}: {error}"
            )

    results.sort(
        key=lambda item: item["similarity"],
        reverse=True
    )

    return {
        "total_matches": len(results),
        "threshold": threshold,
        "matches": results
    }