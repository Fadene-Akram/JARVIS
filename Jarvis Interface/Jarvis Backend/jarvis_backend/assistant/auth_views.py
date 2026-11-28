import logging

from django.contrib.auth import authenticate
from rest_framework.authtoken.models import Token
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    parser_classes,
    permission_classes,
    throttle_classes,
)
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .face_auth import verify_face

log = logging.getLogger(__name__)
MAX_IMAGE = 5 * 1024 * 1024  # 5 MB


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
    return Response({"token": token.key, "username": user.get_username()})


@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def face_verify(request):
    """Receives one camera frame (JPEG, field 'image') and asks verify_face() if it is the user."""
    image = request.FILES.get("image")
    if image is None:
        return Response({"error": "No image provided"}, status=400)
    if image.size > MAX_IMAGE:
        return Response({"error": "Image is too large"}, status=400)
    data = image.read()
    if not data.startswith(b"\xff\xd8\xff"):
        return Response({"error": "A JPEG image is expected"}, status=400)

    try:
        result = verify_face(request.user, data)
    except Exception:
        log.exception("Face verification failed")
        return Response({"error": "Face verification failed"}, status=500)
    return Response(result)