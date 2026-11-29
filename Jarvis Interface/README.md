# J.A.R.V.I.S. — Voice AI Assistant

A personal voice assistant inspired by Iron Man's J.A.R.V.I.S. You talk (or type) to it, it understands
you, uses tools on your behalf (calendar, contacts, email, web search, your own documents) and answers
out loud. Access is protected by a password login **and** a face scan.

- **Voice in, voice out** — speak a command, hear the answer. You can interrupt it by pressing the mic.
- **Multilingual** — English, Arabic and French understanding; spoken replies in English and Arabic.
- **Tool use** — the assistant decides when to use a tool, and the interface shows each tool call live.
- **Your documents (RAG)** — upload PDF / Word / text files and ask questions about them.
- **Multiple conversations** — each one has its own saved history and its own documents.
- **Secure start-up** — boot animation → login → face recognition → "Access authorized".

---

## How it works

```
 Browser (React)                           Django REST backend
 ┌──────────────────────┐   HTTPS/JSON    ┌───────────────────────────────────────────┐
 │ Boot → Login → Face  │ ──────────────► │ /api/auth/login        token login        │
 │ Chat, voice, tools   │                 │ /api/face/*            face check         │
 │ Conversations, docs  │ ◄────────────── │ /api/conversations/*   chat (streamed)    │
 └──────────────────────┘   NDJSON stream │ /api/speech-to-text    Deepgram           │
                                          │ /api/text-to-speech    Deepgram / Groq    │
                                          └──────────────┬────────────────────────────┘
                                                         │
              ┌──────────────┬──────────────┬────────────┴──┬──────────────┬─────────────┐
              ▼              ▼              ▼               ▼              ▼             ▼
        Groq LLM       Google Calendar   Gmail SMTP     Web search     ChromaDB      OpenCV
   (via litellm,       + Contacts APIs   (send email)  (DuckDuckGo     (document     (YuNet +
    tool calling)                                       or Tavily)      vectors)      SFace)
```

**One chat turn:** microphone → `speech-to-text` → text → agent (LLM with tools) → streamed events
(`tool_start`, `tool_end`, `final`) → reply shown in the chat and spoken with `text-to-speech`.

The agent is **stateless**: the conversation history is stored in the database and passed to it on every
turn, which is what lets each conversation keep its own context.

---

## Features in detail

### Assistant and tools

| Tool                                  | What it does                                               |
| ------------------------------------- | ---------------------------------------------------------- |
| `CreateEventTool` / `ListEventsTool`  | Create and read Google Calendar events                     |
| `AddContactTool` / `FetchContactTool` | Add and look up Google Contacts                            |
| `SendEmailTool`                       | Send email through Gmail (asks for confirmation first)     |
| `SearchWebTool`                       | Web search through DuckDuckGo (no key) or Tavily (API key) |
| `KnowledgeSearchTool`                 | Search the documents you uploaded (not the chat history)   |

Actions with side effects (events, contacts, email) are confirmed with you before they run.

### Documents (RAG)

Upload a PDF, DOCX, TXT, MD, CSV or JSON file (up to 10 MB). The backend extracts the text, splits it into
chunks, embeds them with a multilingual model and stores them in ChromaDB. When you ask about your
documents, the assistant searches them and answers from the excerpts, naming the file. A document belongs
to the conversation it was uploaded in, or can be shared with all your conversations.

### Languages

- **Understanding and replies:** the LLM answers in the language you write in.
- **Speech recognition:** English, Arabic or French (switch EN / AR / FR in the header).
- **Speech output:** English (Deepgram Aura) and Arabic (Groq Orpheus, chosen automatically when the
  reply is Arabic).

### Security

1. **Password login** — Django user account, API token, rate-limited login endpoint.
2. **Face recognition** — OpenCV YuNet (detector) + SFace (recognizer). Only numeric face embeddings are
   stored, never photos. A successful scan marks the token as face-verified on the **server** for a limited
   time; every other endpoint refuses tokens that have not passed the face check.
3. Per-user data: conversations and documents are only visible to their owner.

---

## Tech stack

| Layer        | Technology                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| Frontend     | React, Vite, Tailwind CSS v4, Framer Motion, Lucide icons, react-markdown                            |
| Backend      | Python 3.12, Django 5.2, Django REST Framework (token auth), SQLite                                  |
| LLM          | Groq through `litellm` (default model `openai/gpt-oss-120b`)                                         |
| Speech       | Deepgram (speech-to-text `nova-3`, text-to-speech Aura), Groq Orpheus (Arabic voice)                 |
| Documents    | ChromaDB + `sentence-transformers` (`paraphrase-multilingual-MiniLM-L12-v2`), `pypdf`, `python-docx` |
| Face         | OpenCV (`opencv-python-headless`) with YuNet and SFace ONNX models                                   |
| Integrations | Google Calendar & People APIs, Gmail SMTP, DuckDuckGo (`ddgs`) / Tavily                              |

---

## Project structure

```
backend (jarvis_backend/)
├── manage.py
├── requirements.txt
├── .env                         # secrets (never commit)
├── secrets/                     # Google credentials.json + token.json (never commit)
├── face_models/                 # downloaded ONNX models (see setup)
├── kb_db/                       # ChromaDB vector store (created automatically)
├── jarvis_backend/              # Django project (settings.py, urls.py)
└── assistant/                   # the app
    ├── models.py                # Conversation, Message, Document, FaceProfile, FaceSession
    ├── agent.py                 # stateless LLM agent with tool loop
    ├── agent_setup.py           # system prompt + tool list
    ├── conversations.py         # conversation / document / streaming chat endpoints
    ├── views.py                 # speech-to-text and text-to-speech
    ├── arabic_tts.py            # Arabic text-to-speech (Groq Orpheus)
    ├── auth_views.py            # login, face verify, face enroll
    ├── face_auth.py             # face recognition logic
    ├── permissions.py           # requires a recent face check
    ├── kb.py                    # document extraction, chunking, vector search
    ├── urls.py
    ├── management/commands/     # google_login, download_face_models
    └── tools/                   # calendar, contacts, email, search, knowledge base

frontend (src/)
├── App.jsx                      # AuthGate → JarvisInterface
├── apis.jsx                     # API client (token, streaming, face)
├── index.css                    # Tailwind + theme
├── hooks/useJarvis.js           # voice, conversations, documents, tool events
└── components/
    ├── auth/                    # BootSequence, LoginPanel, FaceScan, AccessGranted, AuthGate
    ├── JarvisInterface.jsx      # main screen
    └── jarvis/                  # ChatInterface, ConversationList, DocumentsPanel,
                                 # ToolsPanel, VoiceVisualizer, tools.js
```

---

## Setup

### 1. Accounts and keys

| What                              | Where                                                           | Used for                                                                       |
| --------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Groq API key                      | console.groq.com                                                | LLM and Arabic voice (accept the Orpheus Arabic model terms in the playground) |
| Deepgram API key                  | console.deepgram.com                                            | Speech-to-text and English voice                                               |
| Gmail app password                | Google Account → Security → 2-Step Verification → App passwords | Sending email                                                                  |
| Google OAuth client (Desktop app) | Google Cloud Console; enable _Calendar API_ and _People API_    | Calendar and contacts                                                          |
| Tavily key _(optional)_           | tavily.com                                                      | More reliable web search                                                       |

### 2. Backend (PowerShell)

```powershell
cd "path\to\jarvis_backend"
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# create .env (see the table below), then:
python manage.py makemigrations assistant
python manage.py migrate
python manage.py createsuperuser          # your login username and password
python manage.py download_face_models     # face recognition models
python manage.py google_login             # opens a browser; needs secrets\credentials.json
python manage.py runserver
```

### 3. Frontend

```powershell
cd path\to\frontend
npm install
npm run dev                                # http://localhost:5173
```

Add `http://localhost:5173` to `CORS_ALLOWED_ORIGINS` in the backend `.env` if you change the port.

### 4. First run

Open the frontend, watch the boot sequence, log in with your `createsuperuser` account, then register
your face when the camera asks. After that, each login requires a face scan.

---

## Configuration (`.env`)

| Variable                                                                                | Purpose                                                                |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `ALLOWED_HOSTS`                                    | Django basics (generate a fresh secret key)                            |
| `CORS_ALLOWED_ORIGINS`                                                                  | Frontend origins allowed to call the API                               |
| `TIME_ZONE`                                                                             | IANA zone name, used by the calendar and the assistant's clock         |
| `GROQ_API_KEY`, `GROQ_MODEL`                                                            | LLM key and model (default `openai/gpt-oss-120b`)                      |
| `GROQ_TTS_ARABIC_MODEL`, `GROQ_TTS_ARABIC_VOICE`                                        | Arabic voice (default Orpheus Saudi, voice `lulwa`)                    |
| `DEEPGRAM_API_KEY`, `DEEPGRAM_STT_MODEL`, `DEEPGRAM_STT_LANGUAGE`, `DEEPGRAM_TTS_MODEL` | Speech settings (`nova-3` for Arabic support)                          |
| `GMAIL_MAIL`, `GMAIL_APP_PASSWORD`                                                      | Email sending                                                          |
| `TAVILY_API_KEY`                                                                        | Optional; switches web search from DuckDuckGo to Tavily                |
| `FACE_AUTH_STUB`                                                                        | `True` approves every scan (development only); keep `False`            |
| `FACE_MATCH_THRESHOLD`                                                                  | Cosine similarity needed to match (default `0.40`, higher is stricter) |
| `FACE_SESSION_HOURS`                                                                    | How long a face check stays valid (default `12`)                       |

Frontend: optional `VITE_API_BASE` (default `http://localhost:8000`).

---

## API overview

All endpoints except login require `Authorization: Token <key>`; everything except login and the two
`/api/face/` endpoints also requires a recent face check.

| Method & path                                 | Purpose                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `POST /api/auth/login/`                       | Username + password → token                                             |
| `POST /api/face/verify/`                      | One JPEG frame (`image`) → `{authorized, name, confidence}`             |
| `POST /api/face/enroll/`                      | 3–10 JPEG frames (`images`) to register a face                          |
| `GET, POST /api/conversations/`               | List / create conversations                                             |
| `GET, PATCH, DELETE /api/conversations/<id>/` | Open (messages + documents) / rename / delete                           |
| `POST /api/conversations/<id>/stream/`        | Send a message; streams `tool_start`, `tool_end`, `final` as JSON lines |
| `POST /api/conversations/<id>/documents/`     | Upload a document (`file`, `scope=conversation\|global`)                |
| `DELETE /api/documents/<id>/`                 | Remove a document                                                       |
| `POST /api/speech-to-text/`                   | Audio (`audio`, `language`) → text                                      |
| `POST /api/text-to-speech/`                   | `{text}` → WAV audio                                                    |

---

## Notes and limitations

- **Face recognition has no liveness check.** A photo or video of you may be accepted. Treat it as a
  convenience layer on top of the password, not as strong biometric security. Tune
  `FACE_MATCH_THRESHOLD` using the scores printed in the server log.
- **Face data is biometric.** Embeddings are stored in `db.sqlite3`; keep it out of git and shared backups.
- **Scanned PDFs** contain no text and cannot be indexed; Arabic PDFs sometimes extract with broken word
  order (DOCX and TXT are more reliable).
- **The Arabic voice** is a Saudi-dialect model and is billed per character.
- The cameras and microphone only work on `localhost` or `https`.
- Google OAuth tokens expire after about 7 days while the consent screen is in "Testing" mode; run
  `python manage.py google_login` again.
- The Django development server is for local use. For deployment use a production server, HTTPS, and
  `DJANGO_DEBUG=False`.

---

## Troubleshooting

| Symptom                           | Check                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `No module named 'django'`        | The virtual environment is not active (`(.venv)` missing in the prompt)                           |
| `401 Unauthorized`                | Not logged in, or the token was deleted; log in again                                             |
| `403 face_required`               | The token has no recent face check; the UI returns to the camera step                             |
| `model_not_found` from Groq       | The model was retired; pick one from `https://api.groq.com/openai/v1/models` and set `GROQ_MODEL` |
| Arabic voice fails with 400       | Accept the Orpheus Arabic model terms in the Groq playground                                      |
| Face scan says models are missing | Run `python manage.py download_face_models`                                                       |
| Web search errors                 | DuckDuckGo may be rate-limiting; set `TAVILY_API_KEY`                                             |
| "Google not linked"               | Run `python manage.py google_login`                                                               |

---

## Roadmap ideas

- Liveness / anti-spoofing for the face check
- Hard confirmation step in code for tools with side effects
- Summarising very long conversations
- Speaking replies as they stream in
- Docker setup and production deployment
