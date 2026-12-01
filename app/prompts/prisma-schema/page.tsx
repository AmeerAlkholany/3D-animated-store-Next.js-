import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prismaSchemaPrompt } from "./prompt";
import PromptActions from "./prompt-actions";

export const metadata: Metadata = {
  title: "Prisma Schema Prompt",
  description:
    "Copy-ready prompt for setting up Prisma and the initial store database schema.",
};

const sections = [
  {
    title: "What it covers",
    body: "Setup, the full model list, schema rules, the Prisma client singleton, seeding, and a report format that forces open questions to the surface.",
  },
  {
    title: "Where to run it",
    body: "Migrations need a live database and a terminal, so paste this into an agent session on a computer, not into this preview.",
  },
  {
    title: "Before you run it",
    body: "Have a PostgreSQL URL ready — a local server, or a hosted one such as Neon or Supabase. Replace the USER, PASSWORD, HOST and DBNAME placeholders with it.",
  },
];

export default function PrismaSchemaPromptPage() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-16">
        <Link
          href="/"
          className="flex w-fit items-center gap-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back home
        </Link>

        <header className="flex flex-col gap-4">
          <p className="text-sm font-medium uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
            Database
          </p>
          <h1 className="max-w-xl text-4xl font-semibold leading-tight tracking-tight text-black dark:text-zinc-50">
            Prisma schema setup prompt
          </h1>
          <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            A single prompt that installs Prisma, designs the store schema and
            prepares the first migration.
          </p>
        </header>

        <PromptActions prompt={prismaSchemaPrompt} />

        <section className="grid gap-4 sm:grid-cols-3">
          {sections.map((section) => (
            <div
              key={section.title}
              className="flex flex-col gap-2 rounded-2xl border border-black/[.08] bg-white p-5 dark:border-white/[.145] dark:bg-[#111]"
            >
              <h2 className="text-sm font-semibold text-black dark:text-zinc-50">
                {section.title}
              </h2>
              <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {section.body}
              </p>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">
            The prompt
          </h2>
          <pre className="max-h-[32rem] overflow-auto rounded-2xl border border-black/[.08] bg-white p-5 font-mono text-[0.8rem] leading-6 whitespace-pre-wrap break-words text-zinc-800 dark:border-white/[.145] dark:bg-[#111] dark:text-zinc-200">
            {prismaSchemaPrompt}
          </pre>
        </section>
      </main>
    </div>
  );
}
