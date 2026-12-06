import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import ComparePanel from "@/components/ComparePanel";
import CoverLetterPanel from "@/components/CoverLetterPanel";
import DiffView from "@/components/DiffView";
import InsightsPanel from "@/components/InsightsPanel";
import ResultView from "@/components/ResultView";
import ResumePreview from "@/components/ResumePreview";
import ScoreCard from "@/components/ScoreCard";
import { API_URL } from "@/lib/api";
import type { Version } from "@/lib/types";
import { JD, customizeResult, resume } from "../fixtures";
import { server } from "../server";

const version = (id: string, style: Version["style"], match = 75): Version => ({
  id,
  n: id.charCodeAt(0) - 96, // "a" -> 1, "b" -> 2
  createdAt: "2026-01-01T00:00:00Z",
  style,
  sections: ["summary"],
  jd: JD,
  resumeName: "cv.pdf",
  result: { ...customizeResult, match_after: match },
});

describe("ResumePreview", () => {
  it("renders every section", () => {
    render(<ResumePreview resume={resume} />);
    expect(screen.getByRole("heading", { name: "Riya Sharma" })).toBeInTheDocument();
    for (const heading of ["Summary", "Skills", "Experience", "Projects", "Education"]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    expect(screen.getByText("Reduced API latency by 35% using Redis caching")).toBeInTheDocument();
  });

  it("shows extra sections such as Achievements", () => {
    const withExtra = { ...resume, other_sections: [{ title: "Achievements", items: ["Top 10 at CodeSprint 2023"] }] };
    render(<ResumePreview resume={withExtra} />);
    expect(screen.getByRole("heading", { name: "Achievements" })).toBeInTheDocument();
    expect(screen.getByText("Top 10 at CodeSprint 2023")).toBeInTheDocument();
  });

  it("still renders resumes saved before extra sections existed", () => {
    render(<ResumePreview resume={resume} />);
    expect(screen.getByRole("heading", { name: "Riya Sharma" })).toBeInTheDocument();
  });

  it("skips empty sections", () => {
    render(<ResumePreview resume={{ ...resume, projects: [], summary: "" }} />);
    expect(screen.queryByRole("heading", { name: "Projects" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Summary" })).not.toBeInTheDocument();
  });

  it("highlights skills that match the job, ignoring case", () => {
    render(<ResumePreview resume={resume} matchedKeywords={["python", "FastAPI"]} />);
    expect(screen.getByText("Python")).toHaveClass("font-semibold");
    expect(screen.getByText("FastAPI")).toHaveClass("font-semibold");
    expect(screen.getByText("Docker")).not.toHaveClass("font-semibold");
  });
});

describe("ScoreCard", () => {
  it("shows the value and improvement over the previous score", () => {
    render(<ScoreCard label="Job match" value={75} before={50} />);
    expect(screen.getByRole("img", { name: "Job match: 75%" })).toBeInTheDocument();
    expect(screen.getByText(/was 50%/)).toBeInTheDocument();
    expect(screen.getByText("(+25)")).toBeInTheDocument();
  });

  it("shows a drop in red and nothing when unchanged", () => {
    const { rerender } = render(<ScoreCard label="Job match" value={40} before={60} />);
    expect(screen.getByText("(-20)")).toHaveClass("text-red-600");
    rerender(<ScoreCard label="Job match" value={60} before={60} />);
    expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
  });

  it("has no 'was' line without a previous score", () => {
    render(<ScoreCard label="ATS score" value={82} />);
    expect(screen.queryByText(/was/)).not.toBeInTheDocument();
  });
});

describe("InsightsPanel", () => {
  it("lists changes, keywords and the ATS breakdown", () => {
    render(<InsightsPanel result={customizeResult} />);
    expect(screen.getByText("Reworded the summary around REST APIs")).toBeInTheDocument();
    expect(screen.getByText("Kubernetes")).toBeInTheDocument();
    expect(screen.getByText("30/40")).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("shows verification warnings when present", () => {
    render(<InsightsPanel result={{ ...customizeResult, warnings: ["Numbers not in your resume: 10,000"] }} />);
    expect(within(screen.getByRole("note")).getByText(/10,000/)).toBeInTheDocument();
  });

  it("handles having no missing keywords", () => {
    render(<InsightsPanel result={{ ...customizeResult, missing_keywords: [] }} />);
    expect(screen.getByText("None")).toBeInTheDocument();
  });
});

describe("DiffView", () => {
  it("marks added and removed words", () => {
    render(<DiffView original="Built backend APIs" customized="Built REST APIs" />);
    const diff = screen.getByTestId("diff");
    expect(diff.querySelector("ins")).toHaveTextContent("REST");
    expect(diff.querySelector("del")).toHaveTextContent("backend");
    expect(screen.getByText("+1 words added")).toBeInTheDocument();
    expect(screen.getByText("-1 words removed")).toBeInTheDocument();
  });
});

describe("CoverLetterPanel", () => {
  it("generates a letter and lets the user edit it", async () => {
    render(<CoverLetterPanel jd={JD} resume={resume} />);
    await userEvent.click(screen.getByRole("button", { name: "Generate cover letter" }));

    const box = await screen.findByLabelText("Cover letter text");
    expect(box).toHaveValue("Dear Hiring Manager, hello.");
    expect(screen.getByRole("button", { name: "Regenerate" })).toBeInTheDocument();
  });

  it("sends the chosen tone", async () => {
    let tone = "";
    server.use(
      http.post(`${API_URL}/api/cover-letter`, async ({ request }) => {
        tone = ((await request.json()) as { tone: string }).tone;
        return HttpResponse.json({ cover_letter: "Hi!" });
      }),
    );
    render(<CoverLetterPanel jd={JD} resume={resume} />);
    await userEvent.selectOptions(screen.getByLabelText("Tone"), "friendly");
    await userEvent.click(screen.getByRole("button", { name: "Generate cover letter" }));
    await screen.findByLabelText("Cover letter text");
    expect(tone).toBe("friendly");
  });

  it("shows the error when generation fails", async () => {
    server.use(
      http.post(`${API_URL}/api/cover-letter`, () =>
        HttpResponse.json({ detail: "The AI service is busy right now (rate limit). Please retry in a minute." }, { status: 429 }),
      ),
    );
    render(<CoverLetterPanel jd={JD} resume={resume} />);
    await userEvent.click(screen.getByRole("button", { name: "Generate cover letter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/rate limit/);
    expect(screen.queryByLabelText("Cover letter text")).not.toBeInTheDocument();
  });

  it("copies the letter to the clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<CoverLetterPanel jd={JD} resume={resume} />);
    await user.click(screen.getByRole("button", { name: "Generate cover letter" }));
    await screen.findByLabelText("Cover letter text");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("Dear Hiring Manager, hello.");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});

describe("ComparePanel", () => {
  it("asks for another version when there is only one", () => {
    const only = version("a", "balanced");
    render(<ComparePanel current={only} versions={[only]} />);
    expect(screen.getByText(/generate another version/i)).toBeInTheDocument();
  });

  it("shows two versions side by side with their scores", () => {
    const newer = version("b", "concise", 90);
    const older = version("a", "balanced", 70);
    render(<ComparePanel current={newer} versions={[newer, older]} />);
    const columns = screen.getAllByTestId("compare-column");
    expect(columns).toHaveLength(2);
    expect(columns[0]).toHaveTextContent("V2 · Concise");
    expect(columns[0]).toHaveTextContent("Match 90%");
    expect(columns[1]).toHaveTextContent("V1 · Balanced");
    expect(columns[1]).toHaveTextContent("Match 70%");
  });
});

describe("ResultView", () => {
  it("switches between tabs", async () => {
    const v = version("a", "balanced");
    render(<ResultView versions={[v]} activeId="a" onSelect={() => {}} />);

    expect(screen.getByRole("tab", { name: "Resume" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Changes" }));
    expect(screen.getByTestId("diff")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Scores & keywords" }));
    expect(screen.getByText("ATS breakdown")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Cover letter" }));
    expect(screen.getByRole("button", { name: "Generate cover letter" })).toBeInTheDocument();
  });

  it("hides the version picker for a single version", () => {
    const v = version("a", "balanced");
    render(<ResultView versions={[v]} activeId="a" onSelect={() => {}} />);
    expect(screen.queryByRole("group", { name: "Versions" })).not.toBeInTheDocument();
  });

  it("lets the user pick between versions", async () => {
    const onSelect = vi.fn();
    const list = [version("b", "concise"), version("a", "balanced")];
    render(<ResultView versions={list} activeId="b" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "V2 · Concise" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "V1 · Balanced" }));
    expect(onSelect).toHaveBeenCalledWith("a");
  });

  it("offers all three download formats", () => {
    render(<ResultView versions={[version("a", "balanced")]} activeId="a" onSelect={() => {}} />);
    for (const name of ["DOCX", "PDF", "TXT"]) {
      expect(screen.getByRole("button", { name })).toBeEnabled();
    }
  });

  it("shows an error when a download fails", async () => {
    server.use(http.post(`${API_URL}/api/download`, () => HttpResponse.json({ detail: "Export failed" }, { status: 500 })));
    render(<ResultView versions={[version("a", "balanced")]} activeId="a" onSelect={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "PDF" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Export failed");
  });
});

describe("ResultView: tabs and state", () => {
  it("wires tabs to their panel for assistive tech", () => {
    render(<ResultView versions={[version("a", "balanced")]} activeId="a" onSelect={() => {}} />);
    const tab = screen.getByRole("tab", { name: "Resume" });
    const panel = screen.getByRole("tabpanel");
    expect(tab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", tab.id);
    expect(screen.getByRole("tablist")).toHaveAccessibleName("Result sections");
  });

  it("only the selected tab is a tab stop and arrow keys move between tabs", async () => {
    const user = userEvent.setup();
    render(<ResultView versions={[version("a", "balanced")]} activeId="a" onSelect={() => {}} />);
    expect(screen.getByRole("tab", { name: "Resume" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("tabindex", "-1");

    screen.getByRole("tab", { name: "Resume" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Changes" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Changes" })).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Compare" })).toHaveFocus();
    await user.keyboard("{ArrowRight}"); // wraps around
    expect(screen.getByRole("tab", { name: "Resume" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Compare" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Resume" })).toHaveFocus();
  });

  it("keeps a generated cover letter when switching tabs and back", async () => {
    const user = userEvent.setup();
    render(<ResultView versions={[version("a", "balanced")]} activeId="a" onSelect={() => {}} />);
    await user.click(screen.getByRole("tab", { name: "Cover letter" }));
    await user.click(screen.getByRole("button", { name: "Generate cover letter" }));
    await screen.findByLabelText("Cover letter text");

    await user.click(screen.getByRole("tab", { name: "Resume" }));
    expect(screen.queryByLabelText("Cover letter text")).not.toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Cover letter" }));
    expect(screen.getByLabelText("Cover letter text")).toBeVisible();
    expect(screen.getByLabelText("Cover letter text")).toHaveValue("Dear Hiring Manager, hello.");
  });

  it("does not show one version's cover letter on another version", async () => {
    const user = userEvent.setup();
    const list = [version("b", "concise"), version("a", "balanced")];
    function Harness() {
      const [id, setId] = useState("b");
      return <ResultView versions={list} activeId={id} onSelect={setId} />;
    }
    render(<Harness />);
    await user.click(screen.getByRole("tab", { name: "Cover letter" }));
    await user.click(screen.getByRole("button", { name: "Generate cover letter" }));
    await screen.findByLabelText("Cover letter text");

    await user.click(screen.getByRole("button", { name: "V1 · Balanced" }));
    expect(screen.queryByLabelText("Cover letter text")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate cover letter" })).toBeInTheDocument();
  });
});

describe("CoverLetterPanel: clipboard", () => {
  it("tells the user when copying is not possible", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    render(<CoverLetterPanel jd={JD} resume={resume} />);
    await user.click(screen.getByRole("button", { name: "Generate cover letter" }));
    await screen.findByLabelText("Cover letter text");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/copy it manually/i);
  });
});

describe("ScoreCard: bad values", () => {
  it.each([
    [150, 100],
    [-5, 0],
    [Number.NaN, 0],
    [74.6, 75],
  ])("shows %s as %s", (input, shown) => {
    render(<ScoreCard label="Job match" value={input} />);
    expect(screen.getByRole("img", { name: `Job match: ${shown}%` })).toBeInTheDocument();
  });
});
