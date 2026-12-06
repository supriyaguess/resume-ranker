import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import * as api from "@/lib/api";
import { ApiError } from "@/lib/api";
import { loadVersions } from "@/lib/versions";
import { JD, customizeResult, pdfFile } from "../fixtures";
import { server } from "../server";

// multipart upload is covered in unit/api.test.ts (node env); jsdom's FormData can't be sent by node's fetch
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  customizeResume: vi.fn(),
}));
const customizeResume = vi.mocked(api.customizeResume);

async function fillForm(user: ReturnType<typeof userEvent.setup>, file = pdfFile("riya_cv.pdf")) {
  await user.click(screen.getByLabelText("Job description"));
  await user.paste(JD);
  await user.upload(screen.getByLabelText("Upload resume"), file);
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: /tailor my resume|generate another version/i }));

beforeEach(() => {
  customizeResume.mockReset();
  customizeResume.mockResolvedValue(customizeResult);
});

describe("Home page", () => {
  it("starts with an empty state and no result", () => {
    render(<Home />);
    expect(screen.getByText(/your tailored resume will show up here/i)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Result" })).not.toBeInTheDocument();
  });

  describe("validation", () => {
    it("blocks an empty submit and shows both errors without calling the API", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await submit(user);

      expect(screen.getByText("Please paste the job description.")).toBeInTheDocument();
      expect(screen.getByText("Please upload your resume.")).toBeInTheDocument();
      expect(customizeResume).not.toHaveBeenCalled();
    });

    it("rejects a JD that is too short", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await user.click(screen.getByLabelText("Job description"));
      await user.paste("Need a developer");
      await user.upload(screen.getByLabelText("Upload resume"), pdfFile());
      await submit(user);

      expect(screen.getByText(/too short/i)).toBeInTheDocument();
      expect(customizeResume).not.toHaveBeenCalled();
    });

    it("rejects the wrong file type immediately", async () => {
      const user = userEvent.setup({ applyAccept: false });
      render(<Home />);
      await user.upload(screen.getByLabelText("Upload resume"), pdfFile("notes.txt"));
      expect(screen.getByText("Only PDF and DOCX files are supported.")).toBeInTheDocument();
    });

    it("rejects an oversized file immediately", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await user.upload(screen.getByLabelText("Upload resume"), pdfFile("big.pdf", 6 * 1024 * 1024));
      expect(screen.getByText(/too large/i)).toBeInTheDocument();
    });

    it("clears the file error once the file is removed", async () => {
      const user = userEvent.setup({ applyAccept: false });
      render(<Home />);
      await user.upload(screen.getByLabelText("Upload resume"), pdfFile("notes.txt"));
      await user.click(screen.getByRole("button", { name: "Remove" }));
      expect(screen.queryByText("Only PDF and DOCX files are supported.")).not.toBeInTheDocument();
    });

    it("disables the submit button when no section is selected", async () => {
      const user = userEvent.setup();
      render(<Home />);
      for (const name of ["Summary", "Skills", "Experience", "Projects"]) await user.click(screen.getByLabelText(name));
      expect(screen.getByRole("button", { name: /tailor my resume/i })).toBeDisabled();
    });
  });

  describe("generating", () => {
    it("shows the tailored resume, scores and file info after a successful run", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      expect(screen.getByText("riya_cv.pdf")).toBeInTheDocument();
      await submit(user);

      const result = await screen.findByRole("region", { name: "Result" });
      expect(within(result).getByRole("heading", { name: "Riya Sharma" })).toBeInTheDocument();

      await user.click(within(result).getByRole("tab", { name: "Scores & keywords" }));
      expect(screen.getByRole("img", { name: "Job match: 75%" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "ATS score: 82%" })).toBeInTheDocument();
    });

    it("sends the trimmed JD, the file and the default options", async () => {
      const user = userEvent.setup();
      render(<Home />);
      const file = pdfFile("riya_cv.pdf");
      await user.click(screen.getByLabelText("Job description"));
      await user.paste(`   ${JD}  \n\n`);
      await user.upload(screen.getByLabelText("Upload resume"), file);
      await submit(user);
      await screen.findByRole("region", { name: "Result" });

      expect(customizeResume).toHaveBeenCalledWith({
        jd: JD,
        file,
        sections: ["summary", "skills", "experience", "projects"],
        style: "balanced",
      });
    });

    it("sends only the chosen sections and style", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await user.click(screen.getByLabelText("Experience"));
      await user.click(screen.getByLabelText("Projects"));
      await user.selectOptions(screen.getByLabelText("Style"), "keyword_focused");
      await submit(user);
      await screen.findByRole("region", { name: "Result" });

      expect(customizeResume).toHaveBeenCalledWith(
        expect.objectContaining({ sections: ["summary", "skills"], style: "keyword_focused" }),
      );
    });

    it("disables the form and shows progress while waiting", async () => {
      let finish!: (value: typeof customizeResult) => void;
      customizeResume.mockReturnValue(new Promise((resolve) => (finish = resolve)));

      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);

      expect(screen.getByRole("button", { name: /tailoring your resume/i })).toBeDisabled();
      expect(screen.getByRole("status")).toHaveTextContent(/usually takes/i);
      expect(screen.getByLabelText("Job description")).toBeDisabled();

      finish(customizeResult);
      await screen.findByRole("region", { name: "Result" });
      expect(screen.getByLabelText("Job description")).toBeEnabled();
    });
  });

  describe("errors", () => {
    it("shows the backend message when the request fails and lets the user retry", async () => {
      customizeResume.mockRejectedValueOnce(new ApiError("The AI service is busy right now (rate limit). Please retry in a minute.", 429));
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);

      expect(await screen.findByRole("alert")).toHaveTextContent(/rate limit/);
      expect(screen.queryByRole("region", { name: "Result" })).not.toBeInTheDocument();
      // inputs are kept so the user doesn't have to start over
      expect(screen.getByText("riya_cv.pdf")).toBeInTheDocument();
      expect(screen.getByLabelText("Job description")).toHaveValue(JD);

      await submit(user);
      expect(await screen.findByRole("region", { name: "Result" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("falls back to a generic message for unexpected errors", async () => {
      customizeResume.mockRejectedValueOnce("boom");
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
    });

    it("dismisses the error banner", async () => {
      customizeResume.mockRejectedValueOnce(new ApiError("Server down", 502));
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await user.click(await screen.findByRole("button", { name: "Dismiss error" }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  describe("multiple versions", () => {
    it("adds a version for each run and compares them", async () => {
      customizeResume
        .mockResolvedValueOnce({ ...customizeResult, match_after: 70 })
        .mockResolvedValueOnce({ ...customizeResult, match_after: 90 });
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await screen.findByRole("region", { name: "Result" });
      expect(screen.queryByRole("group", { name: "Versions" })).not.toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText("Style"), "concise");
      await submit(user);

      const versions = await screen.findByRole("group", { name: "Versions" });
      expect(within(versions).getAllByRole("button")).toHaveLength(2);
      expect(within(versions).getByRole("button", { name: "V2 · Concise" })).toHaveAttribute("aria-pressed", "true");

      await user.click(screen.getByRole("tab", { name: "Compare" }));
      const columns = screen.getAllByTestId("compare-column");
      expect(columns[0]).toHaveTextContent("Match 90%");
      expect(columns[1]).toHaveTextContent("Match 70%");
    });
  });

  describe("history", () => {
    it("ignores broken data in localStorage instead of crashing", () => {
      localStorage.setItem("resume-tailor:versions", JSON.stringify([{ id: "a" }, null]));
      render(<Home />);
      expect(screen.getByText(/your tailored resume will show up here/i)).toBeInTheDocument();
    });

    it("cannot clear history while a request is running", async () => {
      let finish!: (value: typeof customizeResult) => void;
      customizeResume
        .mockResolvedValueOnce(customizeResult)
        .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await screen.findByRole("region", { name: "Result" });

      await submit(user); // second run stays pending
      expect(screen.getByRole("button", { name: "Clear saved versions" })).toBeDisabled();

      finish(customizeResult);
      await waitFor(() => expect(loadVersions()).toHaveLength(2));
    });

    it("saves versions and restores them after a reload", async () => {
      const user = userEvent.setup();
      const first = render(<Home />);
      await fillForm(user);
      await submit(user);
      await screen.findByRole("region", { name: "Result" });
      expect(loadVersions()).toHaveLength(1);
      expect(loadVersions()[0].resumeName).toBe("riya_cv.pdf");

      first.unmount();
      render(<Home />);
      expect(await screen.findByRole("region", { name: "Result" })).toBeInTheDocument();
    });

    it("clears saved versions", async () => {
      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await screen.findByRole("region", { name: "Result" });

      await user.click(screen.getByRole("button", { name: "Clear saved versions" }));
      expect(screen.queryByRole("region", { name: "Result" })).not.toBeInTheDocument();
      expect(loadVersions()).toEqual([]);
    });
  });

  describe("download and cover letter from the result", () => {
    it("downloads the chosen format through the API", async () => {
      URL.createObjectURL = vi.fn(() => "blob:fake");
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      let requested = "";
      server.use(
        http.post(`${api.API_URL}/api/download`, async ({ request }) => {
          requested = ((await request.json()) as { format: string }).format;
          return new HttpResponse("bytes");
        }),
      );

      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await user.click(await screen.findByRole("button", { name: "DOCX" }));

      await waitFor(() => expect(requested).toBe("docx"));
      expect(URL.createObjectURL).toHaveBeenCalled();
    });

    it("generates a cover letter for the job that was submitted", async () => {
      let sentJd = "";
      server.use(
        http.post(`${api.API_URL}/api/cover-letter`, async ({ request }) => {
          sentJd = ((await request.json()) as { jd: string }).jd;
          return HttpResponse.json({ cover_letter: "Dear team, I'd love to join." });
        }),
      );

      const user = userEvent.setup();
      render(<Home />);
      await fillForm(user);
      await submit(user);
      await user.click(await screen.findByRole("tab", { name: "Cover letter" }));
      await user.click(screen.getByRole("button", { name: "Generate cover letter" }));

      expect(await screen.findByLabelText("Cover letter text")).toHaveValue("Dear team, I'd love to join.");
      expect(sentJd).toBe(JD);
    });
  });
});
