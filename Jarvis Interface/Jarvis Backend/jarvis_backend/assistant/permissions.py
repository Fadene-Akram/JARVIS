# from datetime import timedelta

# from django.conf import settings
# from django.utils import timezone
# from rest_framework.permissions import BasePermission

# from .models import FaceSession


# class FaceVerified(BasePermission):
#     """The token must have passed a face check recently (set by /api/face/verify/)."""

#     message = {"code": "face_required", "error": "Face verification required"}

#     def has_permission(self, request, view):
#         token = request.auth
#         if token is None:  # anonymous: IsAuthenticated rejects it
#             return True
#         cutoff = timezone.now() - timedelta(hours=settings.FACE_SESSION_HOURS)
#         return FaceSession.objects.filter(token=token, verified_at__gte=cutoff).exists()
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework.permissions import BasePermission

from .models import FaceSession


class FaceVerified(BasePermission):
    """The token must have passed a face check recently (set by /api/face/verify/)."""

    message = {"code": "face_required", "error": "Face verification required"}

    def has_permission(self, request, view):
        token = request.auth
        if token is None:  # anonymous: IsAuthenticated rejects it
            return True
        cutoff = timezone.now() - timedelta(hours=settings.FACE_SESSION_HOURS)
        return FaceSession.objects.filter(token=token, verified_at__gte=cutoff).exists()