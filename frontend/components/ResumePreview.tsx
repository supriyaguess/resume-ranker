import type { Resume } from "@/lib/types";

interface Props {
  resume: Resume;
  matchedKeywords?: string[];
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-6 border-b border-stone-300 pb-1 text-xs font-bold uppercase tracking-[0.14em] text-accent-800">
      {children}
    </h3>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-stone-800">
      {items.map((b, i) => (
        <li key={i}>{b}</li>
      ))}
    </ul>
  );
}

export default function ResumePreview({ resume, matchedKeywords = [] }: Props) {
  const { contact } = resume;
  const matched = new Set(matchedKeywords.map((k) => k.toLowerCase()));
  const contactLine = [contact.email, contact.phone, contact.location, ...contact.links].filter(Boolean).join("  |  ");

  return (
    <div className="rounded-lg bg-stone-200/70 p-3 sm:p-6">
    <article className="mx-auto max-w-3xl rounded-sm bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.08),0_10px_30px_rgba(0,0,0,0.07)] sm:p-10">
      <h2 className="text-center font-display text-3xl font-semibold tracking-tight text-stone-900">{contact.name}</h2>
      <p className="mt-1 break-words text-center text-sm text-stone-600">{contactLine}</p>

      {resume.summary && (
        <>
          <Heading>Summary</Heading>
          <p className="mt-1 text-sm text-stone-800">{resume.summary}</p>
        </>
      )}

      {resume.skills.length > 0 && (
        <>
          <Heading>Skills</Heading>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {resume.skills.map((skill) => (
              <li
                key={skill}
                title={matched.has(skill.toLowerCase()) ? "Matches the job description" : undefined}
                className={`rounded-md px-2 py-0.5 text-xs ${
                  matched.has(skill.toLowerCase())
                    ? "bg-accent-100 font-semibold text-accent-800"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                {skill}
              </li>
            ))}
          </ul>
        </>
      )}

      {resume.experience.length > 0 && (
        <>
          <Heading>Experience</Heading>
          {resume.experience.map((job, i) => (
            <div key={i} className="mt-3">
              <p className="text-sm font-semibold text-stone-900">
                {job.role}, {job.company}
                <span className="ml-2 font-normal text-stone-500">
                  {[job.dates, job.location].filter(Boolean).join(" | ")}
                </span>
              </p>
              <Bullets items={job.bullets} />
            </div>
          ))}
        </>
      )}

      {resume.projects.length > 0 && (
        <>
          <Heading>Projects</Heading>
          {resume.projects.map((project, i) => (
            <div key={i} className="mt-3">
              <p className="text-sm font-semibold text-stone-900">
                {project.name}
                {project.tech && <span className="ml-2 font-normal text-stone-500">({project.tech})</span>}
              </p>
              <Bullets items={project.bullets} />
            </div>
          ))}
        </>
      )}

      {resume.education.length > 0 && (
        <>
          <Heading>Education</Heading>
          {resume.education.map((ed, i) => (
            <p key={i} className="mt-2 text-sm text-stone-800">
              <span className="font-semibold">{ed.degree}</span>, {ed.institution}
              {ed.dates && <span className="ml-2 text-stone-500">{ed.dates}</span>}
              {ed.details && <span className="block text-stone-600">{ed.details}</span>}
            </p>
          ))}
        </>
      )}

      {resume.certifications.length > 0 && (
        <>
          <Heading>Certifications</Heading>
          <Bullets items={resume.certifications} />
        </>
      )}

      {(resume.other_sections ?? []).map((section) => (
        <div key={section.title}>
          <Heading>{section.title}</Heading>
          <Bullets items={section.items} />
        </div>
      ))}
    </article>
    </div>
  );
}
