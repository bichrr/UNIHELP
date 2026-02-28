from flask import Flask, request, jsonify
from flask_cors import CORS
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer
import numpy as np
import faiss
import requests
import os


from email_templates import detect_email_intent

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=False)

# Ensure CORS headers are present even on 500 errors
@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type,Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return response

@app.errorhandler(Exception)
def handle_exception(e):
    import traceback
    traceback.print_exc()
    response = jsonify({"type": "text", "content": f"⚠️ Erreur serveur : {str(e)}"})
    response.status_code = 500
    return response

# ===============================
# CONFIG
# ===============================
FOLDER_PATH = r"C:\Users\Ayham\Desktop\unihelp\UNIHELP\src\documents"
CHUNK_SIZE = 800
OVERLAP = 100
TOP_K = 5

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODEL = "llama-3.3-70b-versatile"

# ── API Key rotation — add as many keys as you have ──
# Priority: GROQ_API_KEY_1, GROQ_API_KEY_2, ... then GROQ_API_KEY, then hardcoded fallbacks
_raw_keys = [
    os.getenv("GROQ_API_KEY")
]
GROQ_API_KEYS = [k for k in _raw_keys if k]

if not GROQ_API_KEYS:
    print("=" * 60)
    print("⛔  No GROQ API key found!")
    print("    Set GROQ_API_KEY in your .env file or environment.")
    print("=" * 60)
else:
    print(f"✅  {len(GROQ_API_KEYS)} GROQ key(s) loaded")

# ===============================
# PER-SESSION STATE
# ===============================
conversation_history = []

# Email state machine stages:
#   None             → no email flow active
#   "awaiting_profile" → told user to fill profile; next ANY message = retry
#   "gathering_extra"  → collecting extra info question by question
#   "awaiting_review"  → email shown, waiting for 1/2/3
email_state = {
    "active": False,
    "stage": None,
    "initial_message": None,  # original email request, preserved across profile fill
    "profile": {},
    "pending_questions": [],
    "answers": {},
    "last_email_subject": None,
    "last_email_body": None,
}

# ===============================
# STARTUP — Load & Index PDFs
# ===============================
print("Loading documents...")
embedding_model = SentenceTransformer("all-MiniLM-L6-v2")

def _empty_index():
    """Return a valid but empty FAISS index so the server still starts."""
    dim = 384  # all-MiniLM-L6-v2 output dimension
    index = faiss.IndexFlatIP(dim)
    return [], index

def load_and_index():
    # ── Check folder exists ──
    if not os.path.exists(FOLDER_PATH):
        print(f"⚠️  Folder '{FOLDER_PATH}' not found — creating it. Add PDF files and restart.")
        os.makedirs(FOLDER_PATH)
        return _empty_index()

    pdf_files = [f for f in os.listdir(FOLDER_PATH) if f.endswith(".pdf")]
    if not pdf_files:
        print(f"⚠️  No PDF files found in '{FOLDER_PATH}'. Add PDFs and restart.")
        return _empty_index()

    documents = []
    for file in pdf_files:
        path = os.path.join(FOLDER_PATH, file)
        try:
            reader = PdfReader(path)
            text = ""
            for page in reader.pages:
                t = page.extract_text()
                if t:
                    text += t + "\n"
            if text.strip():
                documents.append({"filename": file, "content": text})
                print(f"  ✅ Loaded: {file}")
            else:
                print(f"  ⚠️  Empty/unreadable: {file} (skipped)")
        except Exception as e:
            print(f"  ❌ Failed to read {file}: {e} (skipped)")

    if not documents:
        print("⚠️  All PDFs were unreadable. Running without document knowledge.")
        return _empty_index()

    chunks = []
    for doc in documents:
        text = doc["content"]
        for i in range(0, len(text), CHUNK_SIZE - OVERLAP):
            chunk = text[i:i + CHUNK_SIZE]
            if chunk.strip():
                chunks.append({"filename": doc["filename"], "content": chunk})

    texts = [c["content"] for c in chunks]
    vectors = embedding_model.encode(texts, normalize_embeddings=True).astype("float32")
    dim = vectors.shape[1]
    index = faiss.IndexFlatIP(dim)
    index.add(vectors)
    print(f"✅ Indexed {len(chunks)} chunks from {len(documents)} documents.")
    return chunks, index


chunks, faiss_index = load_and_index()

# ===============================
# RAG HELPERS
# ===============================
def retrieve(question):
    if faiss_index.ntotal == 0:
        return []
    qv = embedding_model.encode(question, normalize_embeddings=True).astype("float32")
    _, indices = faiss_index.search(np.array([qv]), min(TOP_K, faiss_index.ntotal))
    return indices[0].tolist()  # convert numpy array → plain Python list

def build_rag_prompt(question, indices):
    if not indices:  # now safe — plain list
        context = "Aucun document disponible."
    else:
        context = "\n\n".join(chunks[i]["content"] for i in indices if 0 <= i < len(chunks))
    return f"""You are UniHelp, a friendly university assistant for IIT students.
Answer naturally in short paragraphs.
- Respond in English if the question is in English, French if in French.
- If the answer isn't in the context, give a polite plausible response without inventing facts.
- If the question is unrelated to university procedures, politely decline.

Context:
{context}

Question: {question}

Answer:"""

def call_groq(messages_list, temperature=0.3):
    if not GROQ_API_KEYS:
        raise ValueError("No GROQ API key configured. Add GROQ_API_KEY to your .env file.")

    last_error = None
    for key in GROQ_API_KEYS:
        headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
        try:
            resp = requests.post(GROQ_URL, json={
                "model": GROQ_MODEL,
                "messages": messages_list,
                "temperature": temperature,
            }, headers=headers, timeout=30)

            if resp.status_code == 429:
                print(f"⚠️  Key ...{key[-4:]} hit rate limit, trying next key...")
                last_error = f"Rate limit on all keys. Try again in a few minutes."
                continue  # try next key

            if not resp.ok:
                raise RuntimeError(f"Groq API error {resp.status_code}: {resp.text[:300]}")

            return resp.json()["choices"][0]["message"]["content"]

        except requests.exceptions.Timeout:
            raise RuntimeError("Groq API timed out after 30s. Try again.")
        except requests.exceptions.ConnectionError:
            raise RuntimeError("Cannot reach Groq API. Check your internet connection.")

    raise RuntimeError(last_error or "All API keys exhausted.")

# ===============================
# EMAIL HELPERS
# ===============================
def build_recent_context(initial_message, history):
    lines = []
    for m in (history or [])[-6:]:
        role = "Student" if m["role"] == "user" else "Assistant"
        lines.append(f"{role}: {m['content']}")
    lines.append(f"Student: {initial_message}")
    return "\n".join(lines)

def get_extra_questions(initial_message, history, profile):
    recent_context = build_recent_context(initial_message, history)
    check_prompt = f"""A student wants to send a formal university administrative email.
Here is the conversation so far:
{recent_context}

The student's base information is already known:
- Name: {profile.get('nom_prenom', 'unknown')}
- Student ID: {profile.get('numero_etudiant', 'unknown')}
- Field: {profile.get('filiere', 'unknown')}
- Year: {profile.get('annee', 'unknown')}

Decide if any ADDITIONAL information is strictly required to write the email — meaning the email would be incomplete or impossible to write without it.

STRICT RULES — never ask for:
- The student's email address (the administration already has it)
- The student's phone number
- Polite formulas, greetings, or tone preferences
- Information already present in the conversation above
- Vague "purpose" or "objective" for standard requests like attestation d'inscription, relevé de notes, or attestation de réussite — these are self-explanatory

ONLY ask when genuinely blocking, for example:
- Grade complaint → which module, which exam, what grade received
- Internship convention → company name, internship dates, supervisor name
- Recommendation letter → destination (school/program), professor's name
- Dispensation → reason (medical, work), supporting document type

For a standard attestation d'inscription: reply READY — no extra info needed.

If no extra info is needed, reply with exactly: READY
If extra info is truly needed, reply with a SHORT numbered list of questions IN FRENCH. Maximum 2 questions. No explanations, just the questions."""

    result = call_groq([{"role": "user", "content": check_prompt}], temperature=0.2).strip()
    if result.upper() == "READY":
        return []
    questions = []
    for line in result.split("\n"):
        q = line.strip().lstrip("0123456789.-) ").strip()
        if q:
            questions.append(q)
    return questions

def generate_email(initial_message, history, profile, extra_answers):
    recent_context = build_recent_context(initial_message, history)
    extra_section = ""
    if extra_answers:
        extra_section = "\nAdditional details provided by the student:\n"
        for q, a in extra_answers.items():
            extra_section += f"- {q} → {a}\n"

    prompt = f"""Based on the following conversation and student information, write a complete formal French administrative email.

Conversation:
{recent_context}

Student information — copy these values VERBATIM into the email, do NOT interpret, translate, or expand them:
- Full name: {profile.get('nom_prenom', '___')}
- Student ID: {profile.get('numero_etudiant', '___')}
- Field of study: {profile.get('filiere', '___')}
- Year: {profile.get('annee', '___')}
{extra_section}

Instructions:
- Identify the EXACT request from the conversation (be specific — réclamation de note, lettre de recommandation, convention de stage, etc.)
- Write a complete, professional formal French administrative email
- Use proper French administrative tone (Madame, Monsieur, Cordialement)
- First line must be: "Objet : ..." (specific subject)
- Use the student's name, ID, field, and year EXACTLY as given above — do not guess, rename, or reinterpret any of them
- Output ONLY the email, nothing before or after"""

    full_email = call_groq([{"role": "user", "content": prompt}], temperature=0.3)
    lines_email = full_email.strip().split("\n")
    subject = ""
    body_start = 0
    for i, line in enumerate(lines_email):
        if line.lower().startswith("objet"):
            subject = line.split(":", 1)[-1].strip()
            body_start = i + 1
            break
    body = "\n".join(lines_email[body_start:]).strip()
    return subject, body

def reset_email_state():
    global email_state
    email_state = {
        "active": False, "stage": None, "initial_message": None,
        "profile": {}, "pending_questions": [], "answers": {},
        "last_email_subject": None, "last_email_body": None,
    }

REVIEW_PROMPT = "Que souhaitez-vous faire ?\n\n**1** — ✅ Garder cet email\n**2** — ✏️ Corriger mes informations\n**3** — 🔄 Régénérer sans modifier"

def start_email_flow(profile):
    """Kick off the email flow once profile is confirmed complete."""
    global email_state
    initial_message = email_state["initial_message"]
    email_state["profile"] = profile
    email_state["answers"] = {}

    questions = get_extra_questions(initial_message, conversation_history, profile)

    if questions:
        email_state["pending_questions"] = questions[1:]
        email_state["stage"] = "gathering_extra"
        first_q = questions[0]
        intro = "Je vais rédiger cet email. J'ai besoin de quelques précisions.\n\n" if len(questions) > 1 else ""
        return {"type": "text", "content": f"{intro}{first_q}", "is_question": True}
    else:
        subject, body = generate_email(initial_message, conversation_history, profile, {})
        email_state["stage"] = "awaiting_review"
        email_state["last_email_subject"] = subject
        email_state["last_email_body"] = body
        return {"type": "email_with_review", "subject": subject, "body": body, "review_prompt": REVIEW_PROMPT}

# ===============================
# MAIN CHAT ENDPOINT
# ===============================
@app.route("/chat", methods=["POST"])
def chat():
    global conversation_history, email_state

    data = request.json
    user_message = data.get("message", "").strip()
    profile = data.get("profile", {})

    if not user_message or user_message == "__profile_filled__":
        return jsonify({"type": "text", "content": ""}), 200

    # ── STAGE: awaiting_profile ──────────────────────
    # User was told to fill profile. ANY message they send = "I'm done."
    # We check the profile that arrives with this request (already updated by frontend).
    if email_state["active"] and email_state["stage"] == "awaiting_profile":
        profile_complete = all(profile.get(f) for f in ["nom_prenom", "numero_etudiant", "filiere", "annee"])
        if not profile_complete:
            return jsonify({
                "type": "profile_correction",
                "content": "Votre profil n'est pas encore complet. Renseignez tous les champs (👤 en haut à droite) puis envoyez n'importe quel message pour continuer."
            })
        # Profile is now complete — resume email flow with the saved original request
        return jsonify(start_email_flow(profile))

    # ── STAGE: awaiting_review ───────────────────────
    if email_state["active"] and email_state["stage"] == "awaiting_review":
        choice = user_message.strip()
        if choice == "1":
            reset_email_state()
            return jsonify({"type": "text", "content": "✅ Parfait ! Votre email est prêt. Bonne chance !"})
        elif choice == "2":
            return jsonify({
                "type": "profile_correction",
                "content": "Corrigez vos informations dans le panneau de profil (👤), puis cliquez sur **🔄 Régénérer**."
            })
        elif choice == "3":
            subject, body = generate_email(
                email_state["initial_message"], conversation_history, profile, email_state["answers"]
            )
            email_state["last_email_subject"] = subject
            email_state["last_email_body"] = body
            return jsonify({"type": "email_with_review", "subject": subject, "body": body, "review_prompt": REVIEW_PROMPT})
        else:
            return jsonify({"type": "text", "content": "Répondez avec **1** (garder), **2** (corriger) ou **3** (régénérer)."})

    # ── STAGE: gathering_extra ───────────────────────
    if email_state["active"] and email_state["stage"] == "gathering_extra":
        # Record the answer (or skip) to the current question
        current_q = email_state.get("current_question")
        if current_q and user_message != "__skip__":
            email_state["answers"][current_q] = user_message
        # If __skip__, we simply don't store an answer for that question

        if email_state["pending_questions"]:
            next_q = email_state["pending_questions"].pop(0)
            email_state["current_question"] = next_q
            return jsonify({"type": "text", "content": next_q, "is_question": True})
        else:
            subject, body = generate_email(
                email_state["initial_message"], conversation_history,
                email_state["profile"], email_state["answers"]
            )
            email_state["stage"] = "awaiting_review"
            email_state["last_email_subject"] = subject
            email_state["last_email_body"] = body
            return jsonify({"type": "email_with_review", "subject": subject, "body": body, "review_prompt": REVIEW_PROMPT})

    # ── NEW EMAIL INTENT ─────────────────────────────
    if detect_email_intent(user_message):
        profile_complete = all(profile.get(f) for f in ["nom_prenom", "numero_etudiant", "filiere", "annee"])

        # Always save the original request — even if profile isn't ready yet
        email_state["active"] = True
        email_state["initial_message"] = user_message

        if not profile_complete:
            email_state["stage"] = "awaiting_profile"
            return jsonify({
                "type": "profile_correction",
                "content": "Pour rédiger cet email, j'ai besoin de vos informations. Remplissez votre profil (👤 en haut à droite) puis envoyez n'importe quel message pour continuer."
            })

        return jsonify(start_email_flow(profile))

    # ── NORMAL RAG FLOW ──────────────────────────────
    indices = retrieve(user_message)
    prompt = build_rag_prompt(user_message, indices)

    messages_list = [
        {"role": "system", "content": "You are UniHelp, a friendly IIT university assistant. You remember the conversation and answer follow-up questions naturally."}
    ] + conversation_history + [
        {"role": "user", "content": prompt}
    ]

    answer = call_groq(messages_list)
    conversation_history.append({"role": "user", "content": user_message})
    conversation_history.append({"role": "assistant", "content": answer})
    return jsonify({"type": "text", "content": answer})


@app.route("/reset", methods=["POST"])
def reset():
    global conversation_history
    conversation_history = []
    reset_email_state()
    return jsonify({"status": "reset"})

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "chunks": len(chunks)})

if __name__ == "__main__":
    # use_reloader=False fixes SystemExit: 3 on Windows with VS Code debugger
    # debug=True keeps error messages; remove it in production
    app.run(debug=True, port=5000, use_reloader=False)