# """Face verification hook.

# TODO: implement the real recognition in verify_face() later. The frontend already captures a camera
# frame (JPEG) and posts it to /api/face/verify/, which calls this function.

# Return a dict:
#     {"authorized": bool, "name": str | None, "confidence": float | None, "error": str | None}
# """
# from django.conf import settings


# def verify_face(user, image_bytes: bytes) -> dict:
#     # --- PLACEHOLDER: remove this block when real recognition exists ---------------------------
#     if getattr(settings, "FACE_AUTH_STUB", True):
#         return {"authorized": True, "name": user.get_username(), "confidence": None, "stub": True}
#     # -------------------------------------------------------------------------------------------

#     # e.g. compare image_bytes with the user's enrolled face and return the result:
#     # return {"authorized": matched, "name": user.get_username(), "confidence": score}
#     return {
#         "authorized": False,
#         "name": None,
#         "confidence": None,
#         "error": "Face recognition is not implemented yet.",
#     }
"""Face recognition with OpenCV's YuNet (detector) + SFace (recognizer), both small ONNX models.

Enrollment stores a few 128-number "embeddings" of the user's face (never the photos).
Verification embeds the new camera frame and compares it with the stored ones (cosine similarity).
Download the model files once with:  python manage.py download_face_models
"""
import logging
import threading
from functools import lru_cache
from pathlib import Path

import numpy as np
from django.conf import settings

from .models import FaceProfile

log = logging.getLogger(__name__)

MODEL_DIR = Path(settings.BASE_DIR) / "face_models"
DETECTOR_MODEL = MODEL_DIR / "face_detection_yunet_2023mar.onnx"
RECOGNIZER_MODEL = MODEL_DIR / "face_recognition_sface_2021dec.onnx"

MIN_FACE_WIDTH = 0.15  # face must be at least 15% of the image width (not too far away)
MIN_ENROLL_FRAMES = 3
SAME_PERSON_MIN = 0.5  # enrollment frames must resemble each other
_lock = threading.Lock()  # the OpenCV detector keeps state (input size), so use it one at a time


class FaceModelsMissing(RuntimeError):
    pass


@lru_cache(maxsize=1)
def _models():
    import cv2

    for path in (DETECTOR_MODEL, RECOGNIZER_MODEL):
        if not path.exists():
            raise FaceModelsMissing(f"{path.name} not found. Run: python manage.py download_face_models")
    detector = cv2.FaceDetectorYN.create(str(DETECTOR_MODEL), "", (320, 320), 0.9, 0.3, 5000)
    recognizer = cv2.FaceRecognizerSF.create(str(RECOGNIZER_MODEL), "")
    return detector, recognizer


def embed(image_bytes: bytes):
    """Returns (unit-length 128-d vector, None) or (None, reason)."""
    import cv2

    img = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return None, "Could not read the image."
    height, width = img.shape[:2]
    detector, recognizer = _models()

    with _lock:
        detector.setInputSize((width, height))
        _, faces = detector.detect(img)
        if faces is None or len(faces) == 0:
            return None, "No face detected."

        areas = faces[:, 2] * faces[:, 3]
        order = np.argsort(-areas)
        if len(faces) > 1 and areas[order[1]] > 0.4 * areas[order[0]]:
            return None, "More than one face in view."
        face = faces[order[0]]
        if face[2] < MIN_FACE_WIDTH * width:
            return None, "Move closer to the camera."

        aligned = recognizer.alignCrop(img, face)
        feature = recognizer.feature(aligned)

    vec = np.asarray(feature, dtype=np.float32).flatten()
    return vec / np.linalg.norm(vec), None


def enroll_face(user, images: list[bytes]) -> dict:
    """Stores the user's face. Returns {"ok": bool, "error": str | None}."""
    if getattr(settings, "FACE_AUTH_STUB", False):
        return {"ok": True, "stub": True}

    vectors, reasons = [], []
    for data in images:
        vec, reason = embed(data)
        if vec is not None:
            vectors.append(vec)
        else:
            reasons.append(reason)

    if len(vectors) < MIN_ENROLL_FRAMES:
        why = max(set(reasons), key=reasons.count) if reasons else "Not enough frames."
        return {"ok": False, "error": f"Only {len(vectors)} usable frames. {why}"}

    mean = np.mean(vectors, axis=0)
    mean /= np.linalg.norm(mean)
    if min(float(v @ mean) for v in vectors) < SAME_PERSON_MIN:
        return {"ok": False, "error": "The frames do not look like the same person. Try again alone."}

    FaceProfile.objects.update_or_create(
        user=user, defaults={"embeddings": [v.tolist() for v in vectors]}
    )
    log.info("Enrolled face for %s with %d frames", user, len(vectors))
    return {"ok": True}


def verify_face(user, image_bytes: bytes) -> dict:
    """Returns {"authorized", "name", "confidence", "error", "enroll_required"?}."""
    if getattr(settings, "FACE_AUTH_STUB", False):  # development shortcut: approves everything
        return {"authorized": True, "name": user.get_username(), "confidence": None, "stub": True}

    profile = FaceProfile.objects.filter(user=user).first()
    if profile is None:
        return {
            "authorized": False,
            "enroll_required": True,
            "error": "No face is registered for this account yet.",
        }

    vec, reason = embed(image_bytes)
    if vec is None:
        return {"authorized": False, "error": reason}

    reference = np.array(profile.embeddings, dtype=np.float32)  # (n, 128), unit vectors
    score = float((reference @ vec).max())  # cosine similarity with the closest stored frame
    ok = score >= settings.FACE_MATCH_THRESHOLD
    log.info("Face check for %s: score=%.3f threshold=%.2f -> %s",
             user, score, settings.FACE_MATCH_THRESHOLD, "MATCH" if ok else "NO MATCH")
    return {
        "authorized": ok,
        "name": user.get_username() if ok else None,
        "confidence": round(score, 3),
        "error": None if ok else "Face not recognized.",
    }