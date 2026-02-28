import { useState, useRef, useEffect } from "react";
import React from "react";

const BACKEND_URL = "http://localhost:5000";

const LANGS = {
  fr: {
    keep: "✅ Garder",
    fix: "✏️ Corriger infos",
    regen: "🔄 Régénérer",
    skip: "⏭️ Passer",
    restart: "Nouvelle conversation",
    placeholder: "Posez votre question ou demandez un email...",
    greeting: (name) => `Bonjour, ${name} !`,
    greetingSub: "Comment puis-je vous aider aujourd'hui ?",
    online: "En ligne · IIT",
    hint: "Entrée pour envoyer · Shift+Entrée pour nouvelle ligne",
    reviewPrompt: "Que souhaitez-vous faire ?\n\n**1** — ✅ Garder cet email\n**2** — ✏️ Corriger mes informations\n**3** — 🔄 Régénérer sans modifier",
    restartConfirm: "Démarrer une nouvelle conversation ? L'historique sera effacé.",
    suggestions: [
      { label: "Comment s'inscrire à l'IIT ?", prompt: "Comment s'inscrire à l'IIT ?" },
      { label: "Quels documents pour une attestation ?", prompt: "Quels documents pour une attestation ?" },
      { label: "Comment demander une bourse ?", prompt: "Comment demander une bourse ?" },
      { label: "Règles d'absence et rattrapage", prompt: "Règles d'absence et rattrapage" },
      { label: "Procédure pour un stage PFE", prompt: "Procédure pour un stage PFE" },
    ],
  },
  en: {
    keep: "✅ Keep",
    fix: "✏️ Fix info",
    regen: "🔄 Regenerate",
    skip: "⏭️ Skip",
    restart: "New conversation",
    placeholder: "Ask a question or request an email...",
    greeting: (name) => `Hello, ${name}!`,
    greetingSub: "How can I help you today?",
    online: "Online · IIT",
    hint: "Enter to send · Shift+Enter for new line",
    reviewPrompt: "What would you like to do?\n\n**1** — ✅ Keep this email\n**2** — ✏️ Fix my information\n**3** — 🔄 Regenerate",
    restartConfirm: "Start a new conversation? History will be cleared.",
    suggestions: [
      { label: "How to register at IIT?", prompt: "How to register at IIT?" },
      { label: "Documents needed for a certificate?", prompt: "What documents are needed for an attestation?" },
      { label: "How to apply for a scholarship?", prompt: "How to apply for a scholarship?" },
      { label: "Absence & make-up exam rules", prompt: "What are the absence and make-up exam rules?" },
      { label: "Internship / PFE procedure", prompt: "What is the procedure for a PFE internship?" },
    ],
  },
};

function parseMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br/>");
}

function Orb({ size, x, y, color, delay }) {
  return (
    <div style={{
      position: "absolute", width: size, height: size, borderRadius: "50%",
      background: color, left: x, top: y, filter: "blur(80px)", opacity: 0.12,
      animation: `orbFloat 8s ease-in-out ${delay}s infinite alternate`,
      pointerEvents: "none",
    }} />
  );
}

function TypingIndicator() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 0" }}>
      <div style={{
        width: 32, height: 32, borderRadius: "50%",
        background: "linear-gradient(135deg, #f0a500, #c97d00)",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0,
      }}>🎓</div>
      <div style={{
        background: "#1e2d45", border: "1px solid #ffffff12",
        borderRadius: "16px 16px 16px 4px", padding: "12px 16px",
        display: "flex", gap: 5, alignItems: "center",
      }}>
        {[0, 1, 2].map(i => (
          <span key={i} style={{
            width: 7, height: 7, borderRadius: "50%", background: "#f0a500",
            animation: `dotBounce 1.2s ease-in-out ${i * 0.2}s infinite`, display: "block",
          }} />
        ))}
      </div>
    </div>
  );
}

function EmailCard({ subject, body }) {
  const [copied, setCopied] = useState(false);
  const full = `Objet : ${subject}\n\n${body}`;
  return (
    <div style={{
      background: "linear-gradient(160deg, #0f1e35 0%, #0c1829 100%)",
      border: "1px solid #f0a50035", borderRadius: 14, overflow: "hidden",
      boxShadow: "0 4px 24px #f0a50015",
    }}>
      <div style={{
        background: "linear-gradient(90deg, #f0a50018, transparent)",
        borderBottom: "1px solid #f0a50025", padding: "10px 16px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 16 }}>📧</span>
          <span style={{ color: "#f0a500", fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>Email Généré</span>
        </div>
        <button
          onClick={() => { navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          style={{
            background: copied ? "#16a34a20" : "#f0a50015",
            border: `1px solid ${copied ? "#16a34a80" : "#f0a50060"}`,
            color: copied ? "#4ade80" : "#f0a500",
            borderRadius: 8, padding: "4px 12px", fontSize: 11, cursor: "pointer",
            fontFamily: "'DM Mono', monospace", transition: "all 0.2s", fontWeight: 600,
          }}
        >{copied ? "✓ Copié !" : "Copier"}</button>
      </div>
      <div style={{ padding: "14px 16px" }}>
        <div style={{
          color: "#94a3b8", fontSize: 12, marginBottom: 10,
          paddingBottom: 10, borderBottom: "1px solid #ffffff0a", fontFamily: "'DM Mono', monospace",
        }}>
          <span style={{ color: "#64748b" }}>Objet : </span>
          <span style={{ color: "#e2e8f0" }}>{subject}</span>
        </div>
        <pre style={{
          color: "#cbd5e1", fontSize: 12.5, lineHeight: 1.75, whiteSpace: "pre-wrap",
          margin: 0, fontFamily: "'DM Mono', monospace", maxHeight: 240, overflowY: "auto",
        }}>{body}</pre>
      </div>
    </div>
  );
}

function EmailWithReview({ subject, body, reviewPrompt, onReviewChoice, lang }) {
  const t = LANGS[lang];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <EmailCard subject={subject} body={body} />
      <div style={{
        background: "linear-gradient(160deg, #1e2d45 0%, #192438 100%)",
        color: "#dde6f0", borderRadius: "18px 18px 18px 4px", padding: "12px 16px",
        fontSize: 14, lineHeight: 1.65, border: "1px solid #ffffff0d",
        boxShadow: "0 2px 12px #00000025",
      }} dangerouslySetInnerHTML={{ __html: parseMarkdown(reviewPrompt) }} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          { label: t.keep, value: "1", color: "#16a34a" },
          { label: t.fix, value: "2", color: "#f0a500" },
          { label: t.regen, value: "3", color: "#3b82f6" },
        ].map(btn => (
          <button key={btn.value} onClick={() => onReviewChoice(btn.value)} style={{
            background: `${btn.color}18`, border: `1px solid ${btn.color}60`,
            color: btn.color, borderRadius: 10, padding: "8px 16px",
            fontSize: 13, cursor: "pointer", fontWeight: 600,
            transition: "all 0.2s", fontFamily: "'Lato', sans-serif",
          }}>{btn.label}</button>
        ))}
      </div>
    </div>
  );
}

// Shown below a bot question during extra-info gathering — lets user skip
function QuestionActions({ onSkip, lang }) {
  const t = LANGS[lang];
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 4, marginLeft: 42 }}>
      <button onClick={onSkip} style={{
        background: "#ffffff08", border: "1px solid #ffffff18",
        color: "#64748b", borderRadius: 8, padding: "5px 12px",
        fontSize: 12, cursor: "pointer", transition: "all 0.2s",
        fontFamily: "'Lato', sans-serif",
      }}>{t.skip}</button>
    </div>
  );
}

function Message({ msg, isLast, onReviewChoice, onSkip, lang, isActiveQuestion }) {
  const isUser = msg.role === "user";
  return (
    <div style={{
      display: "flex", flexDirection: "column",
      alignItems: isUser ? "flex-end" : "flex-start",
      marginBottom: 16,
      animation: isLast ? "msgIn 0.3s cubic-bezier(0.34,1.56,0.64,1)" : "none",
    }}>
      <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", width: "100%" }}>
        {!isUser && (
          <div style={{
            width: 32, height: 32, borderRadius: "50%",
            background: "linear-gradient(135deg, #f0a500, #c97d00)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 15, marginRight: 10, flexShrink: 0, marginTop: 2,
            boxShadow: "0 2px 10px #f0a50040",
          }}>🎓</div>
        )}
        <div style={{ maxWidth: "78%" }}>
          {msg.type === "email" ? (
            <EmailCard subject={msg.subject} body={msg.body} />
          ) : msg.type === "email_with_review" ? (
            <EmailWithReview subject={msg.subject} body={msg.body} reviewPrompt={msg.reviewPrompt} onReviewChoice={onReviewChoice} lang={lang} />
          ) : (
            <div style={{
              background: isUser
                ? "linear-gradient(135deg, #f0a500 0%, #d4890a 100%)"
                : "linear-gradient(160deg, #1e2d45 0%, #192438 100%)",
              color: isUser ? "#0c1425" : "#dde6f0",
              borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
              padding: "11px 16px", fontSize: 14, lineHeight: 1.65,
              border: isUser ? "none" : "1px solid #ffffff0d",
              boxShadow: isUser ? "0 3px 16px #f0a50030" : "0 2px 12px #00000025",
              fontWeight: isUser ? 500 : 400,
            }} dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.content) }} />
          )}
        </div>
        {isUser && (
          <div style={{
            width: 32, height: 32, borderRadius: "50%", background: "#1e2d45",
            border: "2px solid #f0a50050", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 15, marginLeft: 10, flexShrink: 0, marginTop: 2,
          }}>👤</div>
        )}
      </div>
      {/* Skip button shown below the last active bot question */}
      {isActiveQuestion && !isUser && (
        <QuestionActions onSkip={onSkip} lang={lang} />
      )}
    </div>
  );
}

// ── Profile Panel ──────────────────────────────────────
function ProfilePanel({ profile, onSave, onClose, isRequired }) {
  const [local, setLocal] = useState({ ...profile });
  const fields = [
    { key: "nom_prenom", label: "Nom & Prénom", icon: "👤", placeholder: "ex: Ahmed Ben Ali" },
    { key: "numero_etudiant", label: "N° Étudiant", icon: "🎫", placeholder: "ex: 2024IIT001" },
    { key: "filiere", label: "Filière", icon: "📚", placeholder: "ex: Génie Logiciel" },
    { key: "annee", label: "Année", icon: "🎓", placeholder: "ex: L2, M1..." },
  ];

  const allFilled = fields.every(f => local[f.key]?.trim());

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      background: "#000000a0", display: "flex", alignItems: "center", justifyContent: "center",
      backdropFilter: "blur(6px)",
    }}>
      <div style={{
        background: "linear-gradient(180deg, #0e1a2e 0%, #091220 100%)",
        border: "1px solid #f0a50030", borderRadius: 20,
        padding: "32px 28px", width: 360, maxWidth: "90vw",
        boxShadow: "0 20px 60px #000000a0",
        animation: "fadeUp 0.3s ease both",
      }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{
            width: 56, height: 56, borderRadius: "50%",
            background: "linear-gradient(135deg, #f0a500, #c97d00)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 24, margin: "0 auto 12px",
            boxShadow: "0 4px 20px #f0a50040",
          }}>🎓</div>
          <div style={{ color: "#f0a500", fontWeight: 700, fontSize: 16 }}>
            {isRequired ? "Complétez votre profil" : "Mon Profil"}
          </div>
          {isRequired && (
            <div style={{ color: "#64748b", fontSize: 12, marginTop: 6, lineHeight: 1.5 }}>
              Ces informations sont nécessaires pour utiliser UniHelp
            </div>
          )}
        </div>

        {/* Fields */}
        {fields.map(({ key, label, icon, placeholder }) => (
          <div key={key} style={{ marginBottom: 14 }}>
            <div style={{ color: "#64748b", fontSize: 11, marginBottom: 5, fontFamily: "'DM Mono', monospace" }}>
              {icon} {label}
            </div>
            <input
              value={local[key] || ""}
              onChange={e => setLocal({ ...local, [key]: e.target.value })}
              placeholder={placeholder}
              style={{
                width: "100%", background: "#1e2d45",
                border: `1px solid ${local[key]?.trim() ? "#f0a50060" : "#ffffff20"}`,
                borderRadius: 10, color: "#e2e8f0", padding: "10px 12px",
                fontSize: 13, outline: "none", boxSizing: "border-box",
                fontFamily: "'Lato', sans-serif", transition: "border-color 0.2s",
              }}
            />
          </div>
        ))}

        {/* Buttons */}
        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          {!isRequired && (
            <button onClick={onClose} style={{
              flex: 1, background: "#1e2d45", border: "1px solid #ffffff15",
              borderRadius: 10, color: "#94a3b8", padding: "11px",
              fontSize: 13, cursor: "pointer", fontFamily: "'Lato', sans-serif",
            }}>Annuler</button>
          )}
          <button
            onClick={() => { if (allFilled) onSave(local); }}
            disabled={!allFilled}
            style={{
              flex: 2, borderRadius: 10, padding: "11px",
              fontSize: 13, fontWeight: 700, cursor: allFilled ? "pointer" : "default",
              border: "none", fontFamily: "'Lato', sans-serif",
              background: allFilled
                ? "linear-gradient(135deg, #f0a500, #c97d00)"
                : "#1e2d45",
              color: allFilled ? "#0c1425" : "#334155",
              transition: "all 0.2s",
            }}
          >{allFilled ? "Commencer →" : "Remplissez tous les champs"}</button>
        </div>
      </div>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────
export default function UniHelp() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showLanding, setShowLanding] = useState(true);
  const [lang, setLang] = useState("fr");
  // true while backend is in gathering_extra stage (show skip button)
  const [isGatheringExtra, setIsGatheringExtra] = useState(false);

  // Profile state — null = never filled, shows modal
  const [profile, setProfile] = useState({ nom_prenom: null, numero_etudiant: null, filiere: null, annee: null });
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileRequired, setProfileRequired] = useState(false); // true = mandatory gate, false = optional edit

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // When entering chat, if profile not filled, show mandatory modal
  useEffect(() => {
    if (!showLanding) {
      const filled = Object.values(profile).every(v => v);
      if (!filled) {
        setProfileRequired(true);
        setShowProfileModal(true);
      }
    }
  }, [showLanding]);

  // Reset backend state on every new chat session (page refresh or re-entry from landing)
  useEffect(() => {
    if (!showLanding) {
      fetch(`${BACKEND_URL}/reset`, { method: "POST" }).catch(() => {});
    }
  }, [showLanding]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const profileFilled = Object.values(profile).every(v => v);

  const addMessage = (msg) => setMessages(prev => [...prev, { id: Date.now() + Math.random(), ...msg }]);

  const sendToBackend = async (userMessage, currentProfile) => {
    try {
      const res = await fetch(`${BACKEND_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage, profile: currentProfile }),
      });
      return await res.json();
    } catch {
      return { type: "text", content: "⚠️ Impossible de contacter le serveur. Vérifiez que le backend est lancé." };
    }
  };

  const handleResponse = (response, currentProfile) => {
    // Detect if backend is asking an extra question (gathering_extra stage)
    // We infer this from response type being "text" while not being a review/profile msg
    if (response.type === "email") {
      setIsGatheringExtra(false);
      addMessage({ role: "assistant", type: "email", subject: response.subject, body: response.body });
    } else if (response.type === "email_with_review") {
      setIsGatheringExtra(false);
      addMessage({ role: "assistant", type: "email_with_review", subject: response.subject, body: response.body, reviewPrompt: response.review_prompt });
    } else if (response.type === "profile_correction") {
      setIsGatheringExtra(false);
      addMessage({ role: "assistant", type: "text", content: response.content });
      setProfileRequired(false);
      setShowProfileModal(true);
    } else {
      // Plain text — could be an extra question or normal RAG answer
      // We mark as gathering if there's an active email flow question
      setIsGatheringExtra(!!response.is_question);
      addMessage({ role: "assistant", type: "text", content: response.content, isQuestion: !!response.is_question });
    }
  };

  const handleSend = async (text) => {
    if (!profileFilled) return;
    const msg = (text || input).trim();
    if (!msg) return;
    setInput("");
    addMessage({ role: "user", type: "text", content: msg });
    setLoading(true);
    const response = await sendToBackend(msg, profile);
    setLoading(false);
    handleResponse(response, profile);
  };

  const handleSkip = async () => {
    addMessage({ role: "user", type: "text", content: LANGS[lang].skip });
    setIsGatheringExtra(false);
    setLoading(true);
    const response = await sendToBackend("__skip__", profile);
    setLoading(false);
    handleResponse(response, profile);
  };

  const handleRestart = async () => {
    const t = LANGS[lang];
    if (!window.confirm(t.restartConfirm)) return;
    try { await fetch(`${BACKEND_URL}/reset`, { method: "POST" }); } catch {}
    setMessages([]);
    setIsGatheringExtra(false);
  };

  const handleReviewChoice = async (choice) => {
    const labels = { "1": "✅ Garder", "2": "✏️ Corriger mes informations", "3": "🔄 Régénérer" };
    addMessage({ role: "user", type: "text", content: labels[choice] });
    setLoading(true);
    const response = await sendToBackend(choice, profile);
    setLoading(false);
    handleResponse(response, profile);
  };

  const handleProfileSave = async (newProfile) => {
    setProfile(newProfile);
    setShowProfileModal(false);
    setProfileRequired(false);

    // Only resume backend email flow if we were blocked mid-email (messages exist + was profile-required)
    // Don't call backend on first-time profile fill (no messages yet)
    if (profileRequired && messages.length > 0) {
      setLoading(true);
      const response = await sendToBackend("__profile_filled__", newProfile);
      setLoading(false);
      handleResponse(response, newProfile);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // ── LANDING ───────────────────────────────────────
  if (showLanding) {
    return (
      <>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Mono:wght@400;500&family=Lato:wght@300;400;700&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; } body { background: #070e1a; }
          @keyframes orbFloat { from { transform: translateY(0) scale(1); } to { transform: translateY(-30px) scale(1.05); } }
          @keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes pulse { 0%,100% { box-shadow: 0 0 0 0 #f0a50040; } 50% { box-shadow: 0 0 0 16px #f0a50000; } }
          .landing-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 32px #f0a50050 !important; }
          .chip:hover { background: #f0a50025 !important; border-color: #f0a50080 !important; color: #f0a500 !important; }
        `}</style>
        <div style={{
          minHeight: "100vh", background: "#070e1a", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden",
          fontFamily: "'Lato', sans-serif",
        }}>
          <Orb size={500} x="60%" y="-10%" color="#f0a500" delay={0} />
          <Orb size={400} x="-10%" y="50%" color="#3b82f6" delay={2} />
          <Orb size={300} x="70%" y="60%" color="#f0a500" delay={4} />
          <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(#ffffff04 1px, transparent 1px), linear-gradient(90deg, #ffffff04 1px, transparent 1px)", backgroundSize: "60px 60px", pointerEvents: "none" }} />

          <div style={{ textAlign: "center", zIndex: 1, padding: "0 24px", maxWidth: 680 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#f0a50012", border: "1px solid #f0a50035", borderRadius: 100, padding: "6px 16px", marginBottom: 32, animation: "fadeUp 0.5s ease both" }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#f0a500", animation: "pulse 2s infinite", display: "block" }} />
              <span style={{ color: "#f0a500", fontSize: 12, fontFamily: "'DM Mono', monospace", letterSpacing: 1 }}>IIT × NAU — Hackathon 2025</span>
            </div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "clamp(48px, 8vw, 80px)", fontWeight: 900, color: "#f8fafc", lineHeight: 1.05, marginBottom: 8, animation: "fadeUp 0.5s 0.1s ease both" }}>
              Uni<span style={{ color: "#f0a500" }}>Help</span>
            </h1>
            <p style={{ color: "#64748b", fontSize: 13, fontFamily: "'DM Mono', monospace", letterSpacing: 2, marginBottom: 20, animation: "fadeUp 0.5s 0.15s ease both" }}>INSTITUT INTERNATIONAL DE TECHNOLOGIE</p>
            <p style={{ color: "#94a3b8", fontSize: 17, lineHeight: 1.7, marginBottom: 40, fontWeight: 300, animation: "fadeUp 0.5s 0.2s ease both" }}>
              Votre assistant universitaire intelligent — réponses instantanées sur les procédures IIT et génération automatique d'emails administratifs.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginBottom: 44, animation: "fadeUp 0.5s 0.25s ease both" }}>
              {["📋 Inscriptions", "📄 Attestations", "💰 Bourses", "🏢 Stages", "📧 Emails auto", "📅 Règlement"].map(f => (
                <span key={f} className="chip" style={{ background: "#ffffff06", border: "1px solid #ffffff12", borderRadius: 100, padding: "6px 14px", color: "#94a3b8", fontSize: 13, cursor: "default", transition: "all 0.2s" }}>{f}</span>
              ))}
            </div>
            <button className="landing-btn" onClick={() => setShowLanding(false)} style={{
              background: "linear-gradient(135deg, #f0a500 0%, #c97d00 100%)", border: "none", borderRadius: 14,
              color: "#0c1425", padding: "16px 48px", fontSize: 16, fontWeight: 700, cursor: "pointer",
              transition: "all 0.25s", boxShadow: "0 4px 24px #f0a50040", animation: "fadeUp 0.5s 0.3s ease both", letterSpacing: 0.3,
            }}>Démarrer la conversation →</button>
          </div>
          <div style={{ position: "absolute", bottom: 24, color: "#1e3050", fontSize: 12, fontFamily: "'DM Mono', monospace" }}>Propulsé par Llama 3.3 · RAG · FAISS</div>
        </div>
      </>
    );
  }

  // ── CHAT ──────────────────────────────────────────
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Mono:wght@400;500&family=Lato:wght@300;400;700&display=swap');
        * { margin: 0; padding: 0; box-sizing: border-box; } body { background: #070e1a; }
        @keyframes orbFloat { from { transform: translateY(0) scale(1); } to { transform: translateY(-30px) scale(1.05); } }
        @keyframes msgIn { from { opacity: 0; transform: translateY(10px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes dotBounce { 0%,80%,100% { transform: scale(0.7); opacity: 0.4; } 40% { transform: scale(1.1); opacity: 1; } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #1e3050; border-radius: 4px; }
        .send-btn:hover { background: linear-gradient(135deg, #fbbf24, #f0a500) !important; transform: scale(1.05); }
        .suggestion:hover { background: #f0a50015 !important; border-color: #f0a50060 !important; color: #f0a500 !important; transform: translateY(-1px); }
        textarea:focus { outline: none; }
      `}</style>

      <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#07111e", fontFamily: "'Lato', sans-serif", position: "relative", overflow: "hidden" }}>
        <Orb size={400} x="50%" y="-20%" color="#f0a500" delay={0} />
        <Orb size={350} x="-15%" y="40%" color="#1d4ed8" delay={3} />

        {/* Profile gate modal */}
        {showProfileModal && (
          <ProfilePanel
            profile={profile}
            onSave={handleProfileSave}
            onClose={() => { if (!profileRequired) setShowProfileModal(false); }}
            isRequired={profileRequired}
          />
        )}

        {/* ── HEADER ── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px", background: "#07111eee", backdropFilter: "blur(20px)", borderBottom: "1px solid #ffffff0a", zIndex: 10, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setShowLanding(true)} style={{ background: "none", border: "none", color: "#334155", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: "2px 6px" }}>←</button>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #f0a500, #c97d00)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, boxShadow: "0 2px 12px #f0a50050" }}>🎓</div>
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 700, fontSize: 18, color: "#f8fafc", lineHeight: 1 }}>
                Uni<span style={{ color: "#f0a500" }}>Help</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 2 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", animation: "pulse 2s infinite", display: "block" }} />
                <span style={{ color: "#4ade80", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>En ligne · IIT</span>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ background: "#f0a50012", border: "1px solid #f0a50030", color: "#f0a500", borderRadius: 8, padding: "4px 10px", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>RAG · Llama 3.3</span>
            {/* Restart */}
            <button onClick={handleRestart} title={LANGS[lang].restart} style={{
              width: 36, height: 36, borderRadius: "50%", background: "#1e2d45",
              border: "1px solid #ffffff15", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 16, transition: "all 0.2s", color: "#64748b",
            }}>🗑️</button>
            {/* Lang toggle */}
            <button onClick={() => setLang(l => l === "fr" ? "en" : "fr")} style={{
              background: "#f0a50012", border: "1px solid #f0a50030",
              color: "#f0a500", borderRadius: 8, padding: "4px 10px",
              fontSize: 11, cursor: "pointer", fontFamily: "'DM Mono', monospace",
              fontWeight: 700, transition: "all 0.2s",
            }}>{lang === "fr" ? "EN" : "FR"}</button>
            {/* Profile */}
            <button onClick={() => { setProfileRequired(false); setShowProfileModal(true); }} style={{
              width: 36, height: 36, borderRadius: "50%",
              background: profileFilled ? "linear-gradient(135deg, #1e3a5f, #162d4a)" : "#1e2d45",
              border: `2px solid ${profileFilled ? "#f0a50060" : "#ffffff15"}`,
              cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, transition: "all 0.2s",
            }}>👤</button>
          </div>
        </div>

        {/* ── MESSAGES ── */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px", display: "flex", flexDirection: "column", maxWidth: 760, width: "100%", margin: "0 auto", alignSelf: "stretch" }}>
          {messages.length === 0 && !loading && (
            <div style={{ textAlign: "center", margin: "auto", animation: "fadeUp 0.5s ease both" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>👋</div>
              <div style={{ color: "#e2e8f0", fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
                {LANGS[lang].greeting(profile.nom_prenom?.split(" ")[0] || "étudiant")}
              </div>
              <div style={{ color: "#64748b", fontSize: 14 }}>{LANGS[lang].greetingSub}</div>
            </div>
          )}
          {messages.map((msg, i) => {
            const isLast = i === messages.length - 1;
            // Show skip only on the last bot text message while in gathering mode
            const isActiveQuestion = isLast && !loading && isGatheringExtra && msg.role === "assistant" && msg.type === "text";
            return (
              <Message
                key={msg.id} msg={msg} isLast={isLast}
                onReviewChoice={handleReviewChoice}
                onSkip={handleSkip}
                lang={lang}
                isActiveQuestion={isActiveQuestion}
              />
            );
          })}
          {loading && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        {/* ── SUGGESTIONS ── */}
        {messages.length === 0 && !loading && profileFilled && (
          <div style={{ padding: "0 16px 12px", maxWidth: 760, width: "100%", margin: "0 auto", display: "flex", flexWrap: "wrap", gap: 8, animation: "fadeUp 0.4s 0.3s ease both" }}>
            {LANGS[lang].suggestions.map(s => (
              <button key={s.label} className="suggestion" onClick={() => handleSend(s.prompt)} style={{
                background: "#ffffff05", border: "1px solid #ffffff10", borderRadius: 100,
                padding: "7px 14px", color: "#94a3b8", fontSize: 12.5, cursor: "pointer",
                transition: "all 0.2s", fontFamily: "'Lato', sans-serif",
              }}>{s.label}</button>
            ))}
          </div>
        )}

        {/* ── INPUT ── */}
        <div style={{ padding: "12px 16px 16px", background: "#07111ef0", backdropFilter: "blur(20px)", borderTop: "1px solid #ffffff08", flexShrink: 0 }}>
          <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", gap: 10, alignItems: "flex-end" }}>
            <div style={{ flex: 1, background: "#111f35", border: "1px solid #ffffff12", borderRadius: 14, padding: "10px 14px", transition: "border-color 0.2s" }}>
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={!profileFilled}
                placeholder={profileFilled ? LANGS[lang].placeholder : "Complétez votre profil pour commencer..."}
                rows={1}
                style={{
                  width: "100%", background: "none", border: "none", outline: "none",
                  color: "#e2e8f0", fontSize: 14, resize: "none", lineHeight: 1.5,
                  fontFamily: "'Lato', sans-serif", maxHeight: 100, overflowY: "auto",
                  opacity: profileFilled ? 1 : 0.4,
                }}
                onInput={e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 100) + "px"; }}
              />
            </div>
            <button className="send-btn" onClick={() => handleSend()} disabled={!input.trim() || loading || !profileFilled} style={{
              width: 44, height: 44, borderRadius: 12, flexShrink: 0,
              background: input.trim() && !loading && profileFilled ? "linear-gradient(135deg, #f0a500, #c97d00)" : "#1e2d45",
              border: "none", cursor: input.trim() && !loading && profileFilled ? "pointer" : "default",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
              transition: "all 0.2s",
              boxShadow: input.trim() && !loading && profileFilled ? "0 2px 12px #f0a50040" : "none",
            }}>
              {loading
                ? <span style={{ width: 18, height: 18, border: "2px solid #f0a50060", borderTopColor: "#f0a500", borderRadius: "50%", animation: "spin 0.7s linear infinite", display: "block" }} />
                : "→"}
            </button>
          </div>
          <div style={{ textAlign: "center", marginTop: 8, color: "#1e3050", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>
            {LANGS[lang].hint}
          </div>
        </div>
      </div>
    </>
  );
}