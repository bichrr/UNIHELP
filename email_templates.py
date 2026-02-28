EMAIL_TRIGGER_KEYWORDS = [
    "email", "mail", "e-mail", "envoyer", "rédiger", "écrire",
    "draft", "générer", "lettre", "courrier", "demande par email",
    "send email", "write email", "contact"
]

# Fields we always need for any email
REQUIRED_FIELDS = ["nom_prenom", "numero_etudiant", "filiere", "annee"]

FIELD_QUESTIONS = {
    "nom_prenom":      "Quel est votre nom et prénom ?",
    "numero_etudiant": "Quel est votre numéro étudiant ?",
    "filiere":         "Quelle est votre filière / spécialité ?",
    "annee":           "Quelle est votre année d'études ? (ex: L1, L2, L3, M1, M2)",
}

FIELD_LABELS = {
    "nom_prenom":      "Nom & Prénom",
    "numero_etudiant": "N° Étudiant",
    "filiere":         "Filière",
    "annee":           "Année",
}


def detect_email_intent(text):
    t = text.lower()
    return any(kw in t for kw in EMAIL_TRIGGER_KEYWORDS)