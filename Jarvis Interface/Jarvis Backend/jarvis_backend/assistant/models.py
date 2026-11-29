# import uuid

# from django.conf import settings
# from django.db import models
# from django.db.models.signals import post_delete
# from django.dispatch import receiver


# class Conversation(models.Model):
#     id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
#     user = models.ForeignKey(
#         settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="conversations"
#     )
#     title = models.CharField(max_length=120, default="New conversation")
#     created_at = models.DateTimeField(auto_now_add=True)
#     updated_at = models.DateTimeField(auto_now=True)

#     class Meta:
#         ordering = ["-updated_at"]

#     def __str__(self):
#         return self.title


# class Message(models.Model):
#     """One LLM-format message (user / assistant / tool), stored as-is."""

#     conversation = models.ForeignKey(
#         Conversation, on_delete=models.CASCADE, related_name="messages"
#     )
#     role = models.CharField(max_length=12)
#     content = models.TextField(blank=True, default="")
#     tool_calls = models.JSONField(null=True, blank=True)  # assistant -> tools
#     tool_call_id = models.CharField(max_length=100, blank=True, default="")
#     name = models.CharField(max_length=100, blank=True, default="")
#     created_at = models.DateTimeField(auto_now_add=True)

#     class Meta:
#         ordering = ["id"]

#     def to_llm(self) -> dict:
#         d = {"role": self.role, "content": self.content}
#         if self.role == "assistant" and self.tool_calls:
#             d["tool_calls"] = self.tool_calls
#         if self.role == "tool":
#             d["tool_call_id"] = self.tool_call_id
#             d["name"] = self.name
#         return d


# class Document(models.Model):
#     """An uploaded file. conversation=None means it is shared with all of the user's conversations."""

#     id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
#     user = models.ForeignKey(
#         settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents"
#     )
#     conversation = models.ForeignKey(
#         Conversation, null=True, blank=True, on_delete=models.CASCADE, related_name="documents"
#     )
#     filename = models.CharField(max_length=255)
#     size = models.PositiveIntegerField(default=0)
#     chunks = models.PositiveIntegerField(default=0)
#     created_at = models.DateTimeField(auto_now_add=True)

#     def __str__(self):
#         return self.filename


# @receiver(post_delete, sender=Document)
# def remove_document_chunks(sender, instance, **kwargs):
#     """Keep the vector store in sync (also fires when a conversation is deleted)."""
#     import logging

#     from . import kb

#     try:
#         kb.delete_document(instance.id)
#     except Exception:
#         logging.getLogger(__name__).exception("Could not delete chunks of %s", instance.id)

import uuid

from django.conf import settings
from django.db import models
from django.db.models.signals import post_delete
from django.utils import timezone
from django.dispatch import receiver


class Conversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="conversations"
    )
    title = models.CharField(max_length=120, default="New conversation")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.title


class Message(models.Model):
    """One LLM-format message (user / assistant / tool), stored as-is."""

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField(max_length=12)
    content = models.TextField(blank=True, default="")
    tool_calls = models.JSONField(null=True, blank=True)  # assistant -> tools
    tool_call_id = models.CharField(max_length=100, blank=True, default="")
    name = models.CharField(max_length=100, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def to_llm(self) -> dict:
        d = {"role": self.role, "content": self.content}
        if self.role == "assistant" and self.tool_calls:
            d["tool_calls"] = self.tool_calls
        if self.role == "tool":
            d["tool_call_id"] = self.tool_call_id
            d["name"] = self.name
        return d


class Document(models.Model):
    """An uploaded file. conversation=None means it is shared with all of the user's conversations."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="documents"
    )
    conversation = models.ForeignKey(
        Conversation, null=True, blank=True, on_delete=models.CASCADE, related_name="documents"
    )
    filename = models.CharField(max_length=255)
    size = models.PositiveIntegerField(default=0)
    chunks = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.filename


@receiver(post_delete, sender=Document)
def remove_document_chunks(sender, instance, **kwargs):
    """Keep the vector store in sync (also fires when a conversation is deleted)."""
    import logging

    from . import kb

    try:
        kb.delete_document(instance.id)
    except Exception:
        logging.getLogger(__name__).exception("Could not delete chunks of %s", instance.id)


class FaceProfile(models.Model):
    """Face embeddings (numbers, not photos) of a user, created at enrollment."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="face_profile"
    )
    embeddings = models.JSONField(default=list)  # list of 128-number vectors
    updated_at = models.DateTimeField(auto_now=True)


class FaceSession(models.Model):
    """Marks an API token as having passed the face check (checked by permissions.FaceVerified)."""

    token = models.OneToOneField(
        "authtoken.Token", on_delete=models.CASCADE, related_name="face_session"
    )
    verified_at = models.DateTimeField(default=timezone.now)