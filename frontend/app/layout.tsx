import type { Metadata } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({ variable: "--font-public", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Resume Tailor: fit your resume to the job",
  description:
    "Paste a job description, upload your resume and get a version tailored to the role, with a match score and a list of what changed.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-stone-300/80">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
            <span className="flex items-center gap-2.5 font-display text-lg font-semibold text-stone-900">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md bg-accent-700 text-sm text-white">
                R
              </span>
              Resume Tailor
            </span>
            <span className="text-sm text-stone-600">Free, no sign-up</span>
          </div>
        </header>

        {children}

        <footer className="border-t border-stone-300/80">
          <p className="mx-auto w-full max-w-7xl px-4 py-5 text-xs leading-relaxed text-stone-600 sm:px-6">
            Built with Next.js, FastAPI and Google Gemini. The scores are estimates, not a real ATS result, and the AI
            can still make mistakes, so read everything before you send it to a company.
          </p>
        </footer>
      </body>
    </html>
  );
}
