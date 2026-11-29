# from django.urls import path

# from .conversations import (
#     conversation_detail,
#     conversation_documents,
#     conversation_stream,
#     conversations_list,
#     document_detail,
# )
# from .auth_views import face_verify, login_view
# from .views import speech_to_text, text_to_speech

# urlpatterns = [
#     path("api/auth/login/", login_view, name="login"),
#     path("api/face/verify/", face_verify, name="face_verify"),
#     path("api/speech-to-text/", speech_to_text, name="speech_to_text"),
#     path("api/text-to-speech/", text_to_speech, name="text_to_speech"),
#     path("api/conversations/", conversations_list, name="conversations"),
#     path("api/conversations/<uuid:pk>/", conversation_detail, name="conversation"),
#     path("api/conversations/<uuid:pk>/stream/", conversation_stream, name="conversation_stream"),
#     path("api/conversations/<uuid:pk>/documents/", conversation_documents, name="conversation_documents"),
#     path("api/documents/<uuid:pk>/", document_detail, name="document"),
# ]
from django.urls import path

from .conversations import (
    conversation_detail,
    conversation_documents,
    conversation_stream,
    conversations_list,
    document_detail,
)
from .auth_views import face_enroll, face_verify, login_view
from .views import speech_to_text, text_to_speech

urlpatterns = [
    path("api/auth/login/", login_view, name="login"),
    path("api/face/verify/", face_verify, name="face_verify"),
    path("api/face/enroll/", face_enroll, name="face_enroll"),
    path("api/speech-to-text/", speech_to_text, name="speech_to_text"),
    path("api/text-to-speech/", text_to_speech, name="text_to_speech"),
    path("api/conversations/", conversations_list, name="conversations"),
    path("api/conversations/<uuid:pk>/", conversation_detail, name="conversation"),
    path("api/conversations/<uuid:pk>/stream/", conversation_stream, name="conversation_stream"),
    path("api/conversations/<uuid:pk>/documents/", conversation_documents, name="conversation_documents"),
    path("api/documents/<uuid:pk>/", document_detail, name="document"),
]