# """RAG service: extract text -> chunk -> embed into Chroma -> search."""
# import io
# import logging
# import re
# from functools import lru_cache
# from pathlib import Path

# from django.conf import settings

# log = logging.getLogger(__name__)

# EMBED_MODEL = "paraphrase-multilingual-MiniLM-L12-v2"  # English / Arabic / French ...


# @lru_cache(maxsize=1)
# def collection():
#     import chromadb
#     from chromadb.utils.embedding_functions import SentenceTransformerEmbeddingFunction

#     client = chromadb.PersistentClient(path=str(settings.BASE_DIR / "kb_db"))
#     ef = SentenceTransformerEmbeddingFunction(model_name=EMBED_MODEL)
#     return client.get_or_create_collection("documents", embedding_function=ef)


# # ------------------------------------------------------------------ extraction
# def extract_text(filename: str, data: bytes) -> str:
#     ext = Path(filename).suffix.lower()
#     try:
#         if ext == ".pdf":
#             from pypdf import PdfReader

#             reader = PdfReader(io.BytesIO(data))
#             return "\n\n".join((page.extract_text() or "") for page in reader.pages)
#         if ext == ".docx":
#             import docx

#             d = docx.Document(io.BytesIO(data))
#             parts = [p.text for p in d.paragraphs]
#             for table in d.tables:
#                 for row in table.rows:
#                     parts.append(" | ".join(c.text for c in row.cells))
#             return "\n\n".join(parts)
#     except Exception as e:
#         raise ValueError(f"Could not read this {ext} file") from e
#     if ext in {".txt", ".md", ".csv", ".json"}:
#         return data.decode("utf-8", errors="replace")
#     raise ValueError(f"Unsupported file type: {ext or 'unknown'}")


# def chunk_text(text: str, size: int = 900, overlap: int = 150) -> list[str]:
#     text = re.sub(r"[ \t]+", " ", text).strip()
#     paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
#     chunks, buf = [], ""
#     for p in paragraphs:
#         while len(p) > size:  # very long paragraph: hard split with overlap
#             if buf:
#                 chunks.append(buf)
#                 buf = ""
#             chunks.append(p[:size])
#             p = p[size - overlap:]
#         if len(buf) + len(p) + 2 <= size:
#             buf = f"{buf}\n\n{p}" if buf else p
#         else:
#             if buf:
#                 chunks.append(buf)
#             buf = p
#     if buf:
#         chunks.append(buf)
#     return chunks


# # ---------------------------------------------------------------------- store
# def add_document(doc, text: str) -> int:
#     chunks = chunk_text(text)
#     scope_id = "global" if doc.conversation_id is None else str(doc.conversation_id)
#     col = collection()
#     for start in range(0, len(chunks), 64):
#         batch = chunks[start:start + 64]
#         col.add(
#             ids=[f"{doc.id}:{start + i}" for i in range(len(batch))],
#             documents=batch,
#             metadatas=[
#                 {
#                     "user_id": doc.user_id,
#                     "scope_id": scope_id,
#                     "doc_id": str(doc.id),
#                     "filename": doc.filename,
#                     "chunk": start + i,
#                 }
#                 for i in range(len(batch))
#             ],
#         )
#     return len(chunks)


# def delete_document(doc_id) -> None:
#     collection().delete(where={"doc_id": str(doc_id)})


# def search(user_id: int, conversation_id: str, query: str, n: int = 5) -> list[dict]:
#     res = collection().query(
#         query_texts=[query],
#         n_results=n,
#         where={
#             "$and": [
#                 {"user_id": user_id},
#                 {"scope_id": {"$in": [str(conversation_id), "global"]}},
#             ]
#         },
#     )
#     return [
#         {"text": doc, "filename": meta["filename"], "chunk": meta["chunk"]}
#         for doc, meta in zip(res["documents"][0], res["metadatas"][0])
#     ]

"""RAG service: extract text -> chunk -> embed into Chroma -> search."""
import io
import logging
import re
from functools import lru_cache
from pathlib import Path

from django.conf import settings

log = logging.getLogger(__name__)

EMBED_MODEL = "paraphrase-multilingual-MiniLM-L12-v2"  # English / Arabic / French ...


@lru_cache(maxsize=1)
def collection():
    import chromadb
    from chromadb.utils.embedding_functions import SentenceTransformerEmbeddingFunction

    client = chromadb.PersistentClient(path=str(settings.BASE_DIR / "kb_db"))
    ef = SentenceTransformerEmbeddingFunction(model_name=EMBED_MODEL)
    return client.get_or_create_collection("documents", embedding_function=ef)


# ------------------------------------------------------------------ extraction
def extract_text(filename: str, data: bytes) -> str:
    ext = Path(filename).suffix.lower()
    try:
        if ext == ".pdf":
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            return "\n\n".join((page.extract_text() or "") for page in reader.pages)
        if ext == ".docx":
            import docx

            d = docx.Document(io.BytesIO(data))
            parts = [p.text for p in d.paragraphs]
            for table in d.tables:
                for row in table.rows:
                    parts.append(" | ".join(c.text for c in row.cells))
            return "\n\n".join(parts)
    except Exception as e:
        raise ValueError(f"Could not read this {ext} file") from e
    if ext in {".txt", ".md", ".csv", ".json"}:
        return data.decode("utf-8", errors="replace")
    raise ValueError(f"Unsupported file type: {ext or 'unknown'}")


def chunk_text(text: str, size: int = 900, overlap: int = 150) -> list[str]:
    text = re.sub(r"[ \t]+", " ", text).strip()
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks, buf = [], ""
    for p in paragraphs:
        while len(p) > size:  # very long paragraph: hard split with overlap
            if buf:
                chunks.append(buf)
                buf = ""
            chunks.append(p[:size])
            p = p[size - overlap:]
        if len(buf) + len(p) + 2 <= size:
            buf = f"{buf}\n\n{p}" if buf else p
        else:
            if buf:
                chunks.append(buf)
            buf = p
    if buf:
        chunks.append(buf)
    return chunks


# ---------------------------------------------------------------------- store
def add_document(doc, text: str) -> int:
    chunks = chunk_text(text)
    scope_id = "global" if doc.conversation_id is None else str(doc.conversation_id)
    col = collection()
    for start in range(0, len(chunks), 64):
        batch = chunks[start:start + 64]
        col.add(
            ids=[f"{doc.id}:{start + i}" for i in range(len(batch))],
            documents=batch,
            metadatas=[
                {
                    "user_id": doc.user_id,
                    "scope_id": scope_id,
                    "doc_id": str(doc.id),
                    "filename": doc.filename,
                    "chunk": start + i,
                }
                for i in range(len(batch))
            ],
        )
    return len(chunks)


def delete_document(doc_id) -> None:
    collection().delete(where={"doc_id": str(doc_id)})


def search(user_id: int, conversation_id: str, query: str, n: int = 5) -> list[dict]:
    res = collection().query(
        query_texts=[query],
        n_results=n,
        where={
            "$and": [
                {"user_id": user_id},
                {"scope_id": {"$in": [str(conversation_id), "global"]}},
            ]
        },
    )
    return [
        {"text": doc, "filename": meta["filename"], "chunk": meta["chunk"]}
        for doc, meta in zip(res["documents"][0], res["metadatas"][0])
    ]