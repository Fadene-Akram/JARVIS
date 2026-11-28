"""Face verification hook.

TODO: implement the real recognition in verify_face() later. The frontend already captures a camera
frame (JPEG) and posts it to /api/face/verify/, which calls this function.

Return a dict:
    {"authorized": bool, "name": str | None, "confidence": float | None, "error": str | None}
"""
from django.conf import settings


def verify_face(user, image_bytes: bytes) -> dict:
    # --- PLACEHOLDER: remove this block when real recognition exists ---------------------------
    if getattr(settings, "FACE_AUTH_STUB", True):
        return {"authorized": True, "name": user.get_username(), "confidence": None, "stub": True}
    # -------------------------------------------------------------------------------------------

    # e.g. compare image_bytes with the user's enrolled face and return the result:
    # return {"authorized": matched, "name": user.get_username(), "confidence": score}
    return {
        "authorized": False,
        "name": None,
        "confidence": None,
        "error": "Face recognition is not implemented yet.",
    }