"""Conversation, document and chat-streaming endpoints."""
import json
import logging
import queue
import threading
from pathlib import Path

from django.db import connections
from django.db.models import Q
from django.http import StreamingHttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from . import kb
from .agent import MAX_HISTORY, ui_args
from .agent_setup import get_agent
from .models import Conversation, Document, Message

log = logging.getLogger(__name__)

DEFAULT_TITLE = "New conversation"
ALLOWED_EXT = {".pdf", ".txt", ".md", ".docx", ".csv", ".json"}
MAX_UPLOAD = 10 * 1024 * 1024  # 10 MB


# ---------------------------------------------------------------- serializers
def conv_json(c):
    return {"id": str(c.id), "title": c.title, "updated_at": c.updated_at.isoformat()}


def doc_json(d):
    return {
        "id": str(d.id),
        "filename": d.filename,
        "size": d.size,
        "chunks": d.chunks,
        "scope": "global" if d.conversation_id is None else "conversation",
    }


def visible_docs(user, conv):
    return (
        Document.objects.filter(user=user)
        .filter(Q(conversation=conv) | Q(conversation__isnull=True))
        .order_by("created_at")
    )


def to_ui(messages):
    """Turn stored LLM messages into the chat bubbles the frontend shows
    (a final assistant answer carries the tools that were used to produce it)."""
    out, tools = [], []
    for m in messages:
        base = {"id": f"m{m.id}", "timestamp": m.created_at.isoformat(), "tools": []}
        if m.role == "user":
            out.append({**base, "type": "user", "content": m.content})
            tools = []
        elif m.role == "assistant":
            if m.tool_calls:
                for c in m.tool_calls:
                    try:
                        args = json.loads(c["function"].get("arguments") or "{}")
                    except (json.JSONDecodeError, TypeError):
                        args = {}
                    tools.append({"id": c["id"], "name": c["function"]["name"],
                                  "args": ui_args(args), "status": "done"})
            else:
                out.append({**base, "type": "assistant", "content": m.content, "tools": tools})
                tools = []
        elif m.role == "tool" and m.content.startswith("Error:"):
            for t in tools:
                if t["id"] == m.tool_call_id:
                    t["status"] = "error"
    return out


# --------------------------------------------------------------- conversations
@api_view(["GET", "POST"])
def conversations_list(request):
    if request.method == "POST":
        title = str(request.data.get("title") or DEFAULT_TITLE)[:120]
        conv = Conversation.objects.create(user=request.user, title=title)
        return Response(conv_json(conv), status=201)
    return Response([conv_json(c) for c in Conversation.objects.filter(user=request.user)])


@api_view(["GET", "PATCH", "DELETE"])
def conversation_detail(request, pk):
    conv = get_object_or_404(Conversation, pk=pk, user=request.user)
    if request.method == "DELETE":
        conv.delete()  # also deletes its messages, documents and vector chunks
        return Response(status=204)
    if request.method == "PATCH":
        title = str(request.data.get("title", "")).strip()[:120]
        if not title:
            return Response({"error": "Title required"}, status=400)
        conv.title = title
        conv.save(update_fields=["title", "updated_at"])
    return Response({
        **conv_json(conv),
        "messages": to_ui(conv.messages.all()),
        "documents": [doc_json(d) for d in visible_docs(request.user, conv)],
    })


# ------------------------------------------------------------------- chatting
@api_view(["POST"])
def conversation_stream(request, pk):
    """Streams newline-delimited JSON: tool_start / tool_end / final / error."""
    conv = get_object_or_404(Conversation, pk=pk, user=request.user)
    text = request.data.get("text", "")
    if not isinstance(text, str) or not text.strip():
        return Response({"error": "No text provided"}, status=400)
    text = text.strip()
    user = request.user

    recent = list(conv.messages.order_by("-id")[:MAX_HISTORY])[::-1]
    history = [m.to_llm() for m in recent]
    names = ", ".join(d.filename for d in visible_docs(user, conv)) or "none"

    events: queue.Queue = queue.Queue()

    def worker():
        try:
            reply, new = get_agent().run(
                history,
                text,
                on_event=events.put,
                context={"user_id": user.id, "conversation_id": str(conv.id)},
                prompt_vars={"documents": names},
            )
            Message.objects.bulk_create([
                Message(
                    conversation=conv,
                    role=m["role"],
                    content=m.get("content") or "",
                    tool_calls=m.get("tool_calls"),
                    tool_call_id=m.get("tool_call_id", ""),
                    name=m.get("name", ""),
                )
                for m in new
            ])
            if conv.title == DEFAULT_TITLE:
                conv.title = text[:50]
            conv.save(update_fields=["title", "updated_at"])
            events.put({"type": "final", "text": reply})
        except Exception:
            log.exception("Assistant failed")
            events.put({"type": "error", "message": "The assistant hit an error"})
        finally:
            connections.close_all()  # this thread opened its own DB connection
            events.put(None)

    threading.Thread(target=worker, daemon=True).start()

    def generate():
        while True:
            item = events.get()
            if item is None:
                break
            yield json.dumps(item, ensure_ascii=False) + "\n"

    response = StreamingHttpResponse(generate(), content_type="application/x-ndjson")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


# ------------------------------------------------------------------ documents
@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def conversation_documents(request, pk):
    conv = get_object_or_404(Conversation, pk=pk, user=request.user)
    f = request.FILES.get("file")
    if f is None:
        return Response({"error": "No file provided"}, status=400)
    if Path(f.name).suffix.lower() not in ALLOWED_EXT:
        return Response({"error": f"Allowed types: {', '.join(sorted(ALLOWED_EXT))}"}, status=400)
    if f.size > MAX_UPLOAD:
        return Response({"error": "File is larger than 10 MB"}, status=400)

    try:
        text = kb.extract_text(f.name, f.read())
    except ValueError as e:
        return Response({"error": str(e)}, status=400)
    if not text.strip():
        return Response({"error": "No readable text found (is it a scanned document?)"}, status=400)

    shared = request.data.get("scope") == "global"
    doc = Document.objects.create(
        user=request.user,
        conversation=None if shared else conv,
        filename=f.name[:255],
        size=f.size,
    )
    try:
        doc.chunks = kb.add_document(doc, text)
        doc.save(update_fields=["chunks"])
    except Exception:
        log.exception("Indexing failed for %s", f.name)
        doc.delete()
        return Response({"error": "Indexing failed"}, status=500)
    return Response(doc_json(doc), status=201)


@api_view(["DELETE"])
def document_detail(request, pk):
    get_object_or_404(Document, pk=pk, user=request.user).delete()
    return Response(status=204)