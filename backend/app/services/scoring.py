import re

from app.schemas import AtsCheck, AtsReport, Resume

NUMBER_RE = re.compile(r"\d+(?:[.,]\d+)*%?")
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE_RE = re.compile(r"\+?\d[\d\s().-]{8,}\d")


def keyword_hits(text: str, keywords: list[str]) -> list[str]:
    """Keywords that appear in text as whole terms (so 'C' doesn't match 'Cloud')."""
    hits = []
    unique = {}  # "Python" and "python" count once
    for k in keywords:
        if k.strip():
            unique.setdefault(k.strip().lower(), k.strip())
    for kw in unique.values():
        pattern = r"(?<![\w+#])" + re.escape(kw) + r"(?![\w+#])"
        if re.search(pattern, text, flags=re.IGNORECASE):
            hits.append(kw)
    return hits


def match_score(text: str, keywords: list[str]) -> int:
    total = len(set(k.lower() for k in keywords if k.strip()))
    if total == 0:
        return 0
    return round(100 * len(keyword_hits(text, keywords)) / total)


def _stem(word: str) -> str:
    return word.lower().rstrip("s")


def skill_is_grounded(skill: str, original: str) -> bool:
    """A skill is grounded if the resume contains it, or every word of it (so 'REST APIs' ~ 'REST API')."""
    low = original.lower()
    if skill.lower() in low:
        return True
    words = [w for w in re.split(r"[\s/,()&-]+", skill) if len(w) > 1]
    return bool(words) and all(_stem(w) in low for w in words)


def drop_ungrounded_skills(resume: Resume, original: str) -> list[str]:
    """Removes skills the model added that the candidate never mentioned. Returns what was removed."""
    kept, removed = [], []
    for skill in resume.skills:
        (kept if skill_is_grounded(skill, original) else removed).append(skill)
    resume.skills = kept
    return removed


TOKEN_RE = re.compile(r"[A-Za-z](?:[A-Za-z0-9.+#/-]*[A-Za-z0-9+#])?")


def _looks_like_a_term(token: str) -> bool:
    """Tool or acronym-ish words (TypeScript, CI/CD, Node.js, AWS). Plain words are ignored."""
    if len(token) >= 2 and token.isupper():
        return True
    if any(c.isupper() for c in token[1:]):
        return True
    return token[0].isupper() and any(c in token for c in "+#/.")


def find_new_terms(original: str, resume: Resume) -> list[str]:
    """Tools and acronyms in the customized text that the original never mentions (e.g. CI -> CI/CD)."""
    parts = [resume.summary, *resume.skills, *resume.certifications]
    parts += [b for e in resume.experience for b in e.bullets]
    parts += [f"{p.name} {p.tech} {' '.join(p.bullets)}" for p in resume.projects]
    parts += [ed.details for ed in resume.education]
    parts += [i for o in resume.other_sections for i in o.items]

    low = original.lower()
    found = []
    for token in TOKEN_RE.findall(" ".join(parts)):
        if token in found or not _looks_like_a_term(token):
            continue
        if token.lower() in low or _stem(token) in low:
            continue
        found.append(token)
    return found


def _bullets(resume: Resume) -> list[str]:
    out = [b for e in resume.experience for b in e.bullets]
    out += [b for p in resume.projects for b in p.bullets]
    return out


def ats_report(resume: Resume, text: str, keywords: list[str]) -> AtsReport:
    checks = []

    def add(label, points, max_points, note):
        checks.append(AtsCheck(label=label, points=points, max_points=max_points, note=note))

    # contact details
    c = resume.contact
    has_email = bool(EMAIL_RE.search(c.email))
    has_phone = bool(PHONE_RE.search(c.phone))
    add(
        "Contact info", 5 * has_email + 5 * has_phone, 10,
        "Email and phone found" if has_email and has_phone else "Add a valid email and phone number",
    )

    # standard headings that parsers look for
    present = {
        "Summary": bool(resume.summary.strip()),
        "Skills": bool(resume.skills),
        "Experience": bool(resume.experience),
        "Education": bool(resume.education),
    }
    missing = [name for name, ok in present.items() if not ok]
    add(
        "Standard sections", 5 * (4 - len(missing)), 20,
        "All core sections present" if not missing else "Missing: " + ", ".join(missing),
    )

    # keyword coverage is the biggest factor
    found = len(keyword_hits(text, keywords))
    total = len(set(k.lower() for k in keywords if k.strip()))
    coverage = found / total if total else 0
    add("Keyword coverage", round(40 * coverage), 40, f"{found} of {total} JD keywords found")

    bullets = _bullets(resume)
    if bullets:
        avg_len = sum(len(b.split()) for b in bullets) / len(bullets)
        if 8 <= avg_len <= 28:
            add("Bullet length", 15, 15, f"Average {avg_len:.0f} words per bullet")
        else:
            add("Bullet length", 8, 15, f"Average {avg_len:.0f} words, aim for 8-28")
    else:
        add("Bullet length", 0, 15, "No bullet points found")

    words = len(text.split())
    if 180 <= words <= 900:
        add("Length", 10, 10, f"{words} words")
    elif 150 <= words <= 1200:
        add("Length", 5, 10, f"{words} words, ideal is 180-900")
    else:
        add("Length", 0, 10, f"{words} words is too short or too long")

    with_numbers = sum(1 for b in bullets if re.search(r"\d", b))
    add(
        "Measurable impact", min(5, with_numbers), 5,
        f"{with_numbers} bullets contain numbers",
    )

    return AtsReport(score=sum(c.points for c in checks), checks=checks)


def find_unverified_facts(original: str, resume: Resume, customized_text: str) -> list[str]:
    """Cheap guard against the model inventing numbers or employers."""
    warnings = []

    # phone numbers and links get reformatted often, so they are not checked
    c = resume.contact
    contact_numbers = set(NUMBER_RE.findall(" ".join([c.phone, c.email, c.location, *c.links])))

    original_numbers = set(NUMBER_RE.findall(original))
    new_numbers = sorted(set(NUMBER_RE.findall(customized_text)) - original_numbers - contact_numbers)
    if new_numbers:
        warnings.append(
            "These numbers are not in your original resume, please verify: "
            + ", ".join(new_numbers)
        )

    new_terms = find_new_terms(original, resume)
    if new_terms:
        warnings.append(
            "These terms are not in your original resume, keep them only if they are true: "
            + ", ".join(new_terms[:8])
        )

    original_lower = original.lower()
    names = [e.company for e in resume.experience] + [e.institution for e in resume.education]
    for name in names:
        if name.strip() and name.lower() not in original_lower:
            warnings.append(f'"{name}" was not found in your original resume.')

    return warnings
