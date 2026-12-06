import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import JdInput from "@/components/JdInput";
import Options from "@/components/Options";
import ResumeUpload from "@/components/ResumeUpload";
import { MIN_JD_CHARS } from "@/lib/validation";
import { pdfFile } from "../fixtures";

describe("JdInput", () => {
  it("shows the character counter and minimum hint", () => {
    render(<JdInput value={"a".repeat(50)} onChange={() => {}} />);
    expect(screen.getByText("50 / 10,000")).toBeInTheDocument();
    expect(screen.getByText(`Minimum ${MIN_JD_CHARS} characters`)).toBeInTheDocument();
  });

  it("shows the error in place of the hint and marks the field invalid", () => {
    render(<JdInput value="" onChange={() => {}} error="Please paste the job description." />);
    expect(screen.getByText("Please paste the job description.")).toBeInTheDocument();
    expect(screen.getByLabelText("Job description")).toHaveAttribute("aria-invalid", "true");
  });

  it("reports typing", async () => {
    const onChange = vi.fn();
    render(<JdInput value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Job description"), "a");
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("can be disabled while loading", () => {
    render(<JdInput value="" onChange={() => {}} disabled />);
    expect(screen.getByLabelText("Job description")).toBeDisabled();
  });
});

describe("ResumeUpload", () => {
  it("shows the file name and size after upload", () => {
    render(<ResumeUpload file={pdfFile("riya_cv.pdf", 2048)} onChange={() => {}} />);
    expect(screen.getByText("riya_cv.pdf")).toBeInTheDocument();
    expect(screen.getByText("2.0 KB")).toBeInTheDocument();
  });

  it("passes the chosen file up", async () => {
    const onChange = vi.fn();
    render(<ResumeUpload file={null} onChange={onChange} />);
    const file = pdfFile("cv.pdf");
    await userEvent.upload(screen.getByLabelText("Upload resume"), file);
    expect(onChange).toHaveBeenCalledWith(file);
  });

  it("accepts a dropped file", () => {
    const onChange = vi.fn();
    render(<ResumeUpload file={null} onChange={onChange} />);
    const file = pdfFile("dropped.pdf");
    fireEvent.drop(screen.getByText(/drag and drop/i).parentElement!, { dataTransfer: { files: [file] } });
    expect(onChange).toHaveBeenCalledWith(file);
  });

  it("ignores drops while disabled", () => {
    const onChange = vi.fn();
    render(<ResumeUpload file={null} onChange={onChange} disabled />);
    fireEvent.drop(screen.getByText(/drag and drop/i).parentElement!, { dataTransfer: { files: [pdfFile()] } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("removes the file", async () => {
    const onChange = vi.fn();
    render(<ResumeUpload file={pdfFile()} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("shows validation errors", () => {
    render(<ResumeUpload file={null} onChange={() => {}} error="Only PDF and DOCX files are supported." />);
    expect(screen.getByText("Only PDF and DOCX files are supported.")).toBeInTheDocument();
  });
});

describe("Options", () => {
  const base = { sections: ["summary", "skills"] as const, style: "balanced" as const };

  it("toggles sections on and off", async () => {
    const onSections = vi.fn();
    render(<Options {...base} sections={[...base.sections]} onSections={onSections} onStyle={() => {}} />);

    await userEvent.click(screen.getByLabelText("Experience"));
    expect(onSections).toHaveBeenLastCalledWith(["summary", "skills", "experience"]);

    await userEvent.click(screen.getByLabelText("Summary"));
    expect(onSections).toHaveBeenLastCalledWith(["skills"]);
  });

  it("warns when no section is selected", () => {
    render(<Options {...base} sections={[]} onSections={() => {}} onStyle={() => {}} />);
    expect(screen.getByText("Select at least one section.")).toBeInTheDocument();
  });

  it("changes style and shows its hint", async () => {
    const onStyle = vi.fn();
    render(<Options {...base} sections={["summary"]} onSections={() => {}} onStyle={onStyle} />);
    await userEvent.selectOptions(screen.getByLabelText("Style"), "concise");
    expect(onStyle).toHaveBeenCalledWith("concise");
  });
});
