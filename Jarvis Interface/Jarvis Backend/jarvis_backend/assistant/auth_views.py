# import logging

# from django.contrib.auth import authenticate
# from rest_framework.authtoken.models import Token
# from rest_framework.decorators import (
#     api_view,
#     authentication_classes,
#     parser_classes,
#     permission_classes,
#     throttle_classes,
# )
# from rest_framework.parsers import FormParser, MultiPartParser
# from rest_framework.permissions import AllowAny
# from rest_framework.response import Response
# from rest_framework.throttling import AnonRateThrottle

# from .face_auth import verify_face

# log = logging.getLogger(__name__)
# MAX_IMAGE = 5 * 1024 * 1024  # 5 MB


# @api_view(["POST"])
# @authentication_classes([])  # a stale token in the request must not break logging in
# @permission_classes([AllowAny])
# @throttle_classes([AnonRateThrottle])  # slows down password guessing
# def login_view(request):
#     username = str(request.data.get("username", "")).strip()
#     password = request.data.get("password", "")
#     user = authenticate(request, username=username, password=password)
#     if user is None or not user.is_active:
#         return Response({"error": "Invalid username or password"}, status=400)
#     token, _ = Token.objects.get_or_create(user=user)
#     return Response({"token": token.key, "username": user.get_username()})


# @api_view(["POST"])
# @parser_classes([MultiPartParser, FormParser])
# def face_verify(request):
#     """Receives one camera frame (JPEG, field 'image') and asks verify_face() if it is the user."""
#     image = request.FILES.get("image")
#     if image is None:
#         return Response({"error": "No image provided"}, status=400)
#     if image.size > MAX_IMAGE:
#         return Response({"error": "Image is too large"}, status=400)
#     data = image.read()
#     if not data.startswith(b"\xff\xd8\xff"):
#         return Response({"error": "A JPEG image is expected"}, status=400)

#     try:
#         result = verify_face(request.user, data)
#     except Exception:
#         log.exception("Face verification failed")
#         return Response({"error": "Face verification failed"}, status=500)
#     return Response(result)

import logging

from django.contrib.auth import authenticate
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    parser_classes,
    permission_classes,
    throttle_classes,
)
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .face_auth import FaceModelsMissing, enroll_face, verify_face
from .models import FaceSession

log = logging.getLogger(__name__)
MAX_IMAGE = 5 * 1024 * 1024  # 5 MB per frame


def _jpeg(upload):
    if upload.size > MAX_IMAGE:
        return None, "Image is too large"
    data = upload.read()
    if not data.startswith(b"\xff\xd8\xff"):
        return None, "A JPEG image is expected"
    return data, None


@api_view(["POST"])
@authentication_classes([])  # a stale token in the request must not break logging in
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle])  # slows down password guessing
def login_view(request):
    username = str(request.data.get("username", "")).strip()
    password = request.data.get("password", "")
    user = authenticate(request, username=username, password=password)
    if user is None or not user.is_active:
        return Response({"error": "Invalid username or password"}, status=400)
    token, _ = Token.objects.get_or_create(user=user)
    FaceSession.objects.filter(token=token).delete()  # every new login needs a fresh face check
    return Response({"token": token.key, "username": user.get_username()})


# These two only need a valid token (not a face check): they are how you get the face check.
@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
@permission_classes([IsAuthenticated])
def face_verify(request):
    """One camera frame (JPEG, field 'image'). On success the token is marked as face-verified."""
    upload = request.FILES.get("image")
    if upload is None:
        return Response({"error": "No image provided"}, status=400)
    data, error = _jpeg(upload)
    if error:
        return Response({"error": error}, status=400)

    try:
        result = verify_face(request.user, data)
    except FaceModelsMissing as e:
        return Response({"error": str(e)}, status=503)
    except Exception:
        log.exception("Face verification failed")
        return Response({"error": "Face verification failed"}, status=500)

    if result.get("authorized"):
        FaceSession.objects.update_or_create(token=request.auth, defaults={"verified_at": timezone.now()})
    return Response(result)


@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
@permission_classes([IsAuthenticated])
def face_enroll(request):
    """3-10 JPEG frames (field 'images') to register the user's face. Replacing an existing face
    requires the account password."""
    from .models import FaceProfile

    uploads = request.FILES.getlist("images")
    if not 3 <= len(uploads) <= 10:
        return Response({"error": "Send between 3 and 10 images"}, status=400)

    if FaceProfile.objects.filter(user=request.user).exists():
        if not request.user.check_password(str(request.data.get("password", ""))):
            return Response({"error": "Password required to replace the registered face"}, status=403)

    images = []
    for up in uploads:
        data, error = _jpeg(up)
        if error:
            return Response({"error": error}, status=400)
        images.append(data)

    try:
        result = enroll_face(request.user, images)
    except FaceModelsMissing as e:
        return Response({"error": str(e)}, status=503)
    except Exception:
        log.exception("Face enrollment failed")
        return Response({"error": "Face enrollment failed"}, status=500)

    if not result["ok"]:
        return Response({"error": result["error"]}, status=400)
    return Response({"ok": True}, status=201)