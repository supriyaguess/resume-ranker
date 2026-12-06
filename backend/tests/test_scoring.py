from app.services.exporter import render_text
from app.services.scoring import (
    ats_report, drop_ungrounded_skills, find_new_terms, find_unverified_facts, keyword_hits, match_score,
)


def test_keyword_match_is_case_insensitive():
    assert keyword_hits("Worked with PYTHON daily", ["python"]) == ["python"]


def test_keyword_matches_whole_terms_only():
    assert keyword_hits("Used Cloud services", ["C"]) == []
    assert keyword_hits("Wrote C, C++ and Go", ["C"]) == ["C"]


def test_special_character_keywords():
    text = "Built with Node.js, C++ and CI/CD pipelines"
    assert keyword_hits(text, ["Node.js", "C++", "CI/CD"]) == ["Node.js", "C++", "CI/CD"]
    # "C" must not match inside "C++"
    assert keyword_hits("Wrote C++ only", ["C"]) == []


def test_match_score_percentage():
    assert match_score("python and docker", ["python", "docker", "kubernetes", "redis"]) == 50


def test_match_score_with_no_keywords_is_zero():
    assert match_score("anything", []) == 0


def test_ats_score_for_good_resume(sample_resume):
    text = render_text(sample_resume)
    report = ats_report(sample_resume, text, ["Python", "FastAPI", "Redis"])
    checks = {c.label: c for c in report.checks}
    assert checks["Contact info"].points == 10
    assert checks["Standard sections"].points == 20
    assert checks["Keyword coverage"].points == 40
    assert report.score == sum(c.points for c in report.checks)
    assert 0 <= report.score <= 100


def test_ats_flags_missing_contact_and_sections(sample_resume):
    sample_resume.contact.email = ""
    sample_resume.contact.phone = ""
    sample_resume.summary = ""
    report = ats_report(sample_resume, render_text(sample_resume), ["Python"])
    checks = {c.label: c for c in report.checks}
    assert checks["Contact info"].points == 0
    assert checks["Standard sections"].points == 15
    assert "Summary" in checks["Standard sections"].note


def test_unverified_numbers_are_flagged(sample_resume):
    original = "Riya Sharma. Acme Corp, Pune University. Reduced latency by 35%."
    sample_resume.experience[0].bullets.append("Served 10,000 users")
    warnings = find_unverified_facts(original, sample_resume, render_text(sample_resume))
    assert any("10,000" in w for w in warnings)
    assert not any("35%" in w for w in warnings)


def test_invented_company_is_flagged(sample_resume):
    original = "Riya Sharma. Pune University. Backend developer."
    warnings = find_unverified_facts(original, sample_resume, render_text(sample_resume))
    assert any("Acme Corp" in w for w in warnings)


def test_no_warnings_when_everything_is_grounded(sample_resume):
    original = (
        "Acme Corp Pune University 2021 2024 2017 35% FastAPI PostgreSQL Redis Docker Python "
        "Built REST APIs ... Reduced API latency by 35% Redis caching Backend developer"
    )
    assert find_unverified_facts(original, sample_resume, render_text(sample_resume)) == []


def test_keywords_differing_only_by_case_count_once():
    assert match_score("I know Python", ["Python", "python", "PYTHON"]) == 100
    assert keyword_hits("I know Python", ["Python", "python"]) == ["Python"]


def test_ats_keyword_points_never_exceed_the_maximum(sample_resume):
    report = ats_report(sample_resume, render_text(sample_resume), ["Python", "python"])
    assert {c.label: c for c in report.checks}["Keyword coverage"].points == 40


def test_skills_the_resume_never_mentioned_are_removed(sample_resume):
    sample_resume.skills += ["TypeScript", "REST APIs"]
    original = "Python FastAPI PostgreSQL Redis Docker. Built REST API services."
    removed = drop_ungrounded_skills(sample_resume, original)
    assert removed == ["TypeScript"]
    assert "REST APIs" in sample_resume.skills  # plural of something the resume does say


def test_multi_word_skills_need_every_word(sample_resume):
    sample_resume.skills = ["Machine Learning", "Docker"]
    assert drop_ungrounded_skills(sample_resume, "Docker and machine vision") == ["Machine Learning"]


def test_a_scope_change_like_ci_to_cicd_is_flagged(sample_resume):
    sample_resume.experience[0].bullets = ["Set up CI/CD pipelines using GitHub Actions"]
    original = "Set up GitHub Actions CI that runs tests on every PR"
    assert "CI/CD" in find_new_terms(original, sample_resume)


def test_plain_words_and_known_terms_are_not_flagged(sample_resume):
    original = "Python FastAPI PostgreSQL Redis Docker REST APIs backend developer built latency"
    sample_resume.summary = "Backend developer building REST APIs in Python."
    assert find_new_terms(original, sample_resume) == []
