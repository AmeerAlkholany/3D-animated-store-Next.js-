import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Agent implementation plan",
  description:
    "The plan and design record for the rules and skills in the project's .agents folder.",
};

type HeadingBlock = {
  type: "heading";
  level: number;
  text: string;
  id: string;
};

type ParagraphBlock = {
  type: "paragraph";
  text: string;
};

type ListItem = {
  text: string;
  children: ListItem[];
};

type ListBlock = {
  type: "list";
  ordered: boolean;
  items: ListItem[];
};

type TableBlock = {
  type: "table";
  headers: string[];
  rows: string[][];
};

type CodeBlock = {
  type: "code";
  lang: string;
  code: string;
};

type DividerBlock = {
  type: "divider";
};

type Block =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | CodeBlock
  | DividerBlock;

const INLINE_PATTERN = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE_PATTERN).map((part, index) => {
    const key = `${keyPrefix}-${index}`;

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={key}
          className="bg-paper-deep px-1 py-0.5 font-mono text-[0.86em] text-ink"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={key} className="font-semibold text-ink">
          {renderInline(part.slice(2, -2), key)}
        </strong>
      );
    }

    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      if (href.startsWith("/")) {
        return (
          <Link
            key={key}
            href={href}
            className="underline decoration-line underline-offset-4 hover:text-accent"
          >
            {renderInline(label, key)}
          </Link>
        );
      }

      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-line underline-offset-4 hover:text-accent"
        >
          {renderInline(label, key)}
        </a>
      );
    }

    return part;
  });
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function startsNewBlock(line: string) {
  const value = line.trim();

  return (
    value === "" ||
    value.startsWith("```") ||
    /^#{1,4}\s/.test(value) ||
    value.startsWith("|") ||
    value === "---" ||
    /^[-*]\s+/.test(value) ||
    /^\d+\.\s+/.test(value)
  );
}

function parseList(
  lines: string[],
  start: number,
): { block: ListBlock; next: number } {
  const baseIndent = lines[start].match(/^\s*/)?.[0].length ?? 0;
  const ordered = /^\s*\d+\.\s+/.test(lines[start]);
  const items: ListItem[] = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      break;
    }

    const match = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (!match) {
      break;
    }

    const indent = match[1].length;

    if (indent < baseIndent) {
      break;
    }

    if (indent > baseIndent) {
      const nested = parseList(lines, index);
      const parent = items.at(-1);

      if (!parent) {
        break;
      }

      parent.children.push(...nested.block.items);
      index = nested.next;
      continue;
    }

    items.push({ text: match[3], children: [] });
    index += 1;
  }

  return {
    block: { type: "list", ordered, items },
    next: index,
  };
}

function splitTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableDivider(row: string[]) {
  return row.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const code: string[] = [];
      index += 1;

      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }

      if (index < lines.length) {
        index += 1;
      }

      blocks.push({ type: "code", lang, code: code.join("\n") });
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const text = heading[2].trim();
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text,
        id: slugify(text),
      });
      index += 1;
      continue;
    }

    if (line.trim() === "---") {
      blocks.push({ type: "divider" });
      index += 1;
      continue;
    }

    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];

      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }

      const contentRows = rows.filter((row) => !isTableDivider(row));
      const [headers = [], ...body] = contentRows;

      blocks.push({ type: "table", headers, rows: body });
      continue;
    }

    if (/^\s*(?:[-*]|\d+\.)\s+/.test(line)) {
      const parsed = parseList(lines, index);
      blocks.push(parsed.block);
      index = parsed.next;
      continue;
    }

    const paragraph: string[] = [];

    while (index < lines.length && !startsNewBlock(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }

    if (paragraph.length > 0) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    }
  }

  return blocks;
}

function plainText(value: string) {
  return value.replace(/`/g, "").replace(/\*\*/g, "");
}

function PlanNav({ headings }: { headings: HeadingBlock[] }) {
  return (
    <nav aria-label="Plan contents">
      <p className="text-sm text-ink-soft">Contents</p>
      <ol className="mt-4 space-y-2 border-l border-line pl-4 text-sm">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className="block text-ink-soft transition-colors hover:text-ink"
            >
              {plainText(heading.text)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function renderListItem(item: ListItem, key: string) {
  return (
    <li key={key} className="pl-1">
      {renderInline(item.text, key)}
      {item.children.length > 0 ? (
        <ul className="mt-2 space-y-1.5 pl-5 text-[0.94em] list-[circle] marker:text-ink-soft">
          {item.children.map((child, childIndex) =>
            renderListItem(child, `${key}-${childIndex}`),
          )}
        </ul>
      ) : null}
    </li>
  );
}

function renderChecklistItem(item: ListItem, key: string) {
  const task = /^\[([ xX])\]\s+(.*)$/.exec(item.text);

  if (!task) {
    return renderListItem(item, key);
  }

  const done = task[1].toLowerCase() === "x";

  return (
    <li key={key} className="flex gap-3">
      <span
        aria-hidden="true"
        className={`mt-[0.42rem] block h-4 w-4 shrink-0 border ${
          done ? "border-accent bg-accent" : "border-line bg-paper"
        }`}
      />
      <span>
        <span className="sr-only">{done ? "Done: " : "Not done: "}</span>
        {renderInline(task[2], key)}
      </span>
    </li>
  );
}

function renderBlock(block: Block, index: number) {
  const key = `block-${index}`;

  if (block.type === "heading") {
    const HeadingTag =
      block.level === 2 ? "h2" : block.level === 3 ? "h3" : "h4";

    if (block.level === 2) {
      return (
        <HeadingTag
          key={key}
          id={block.id}
          className="display mt-14 scroll-mt-24 border-t border-line pt-8 text-2xl leading-tight text-ink sm:text-[1.75rem]"
        >
          {renderInline(block.text, key)}
        </HeadingTag>
      );
    }

    if (block.level === 3) {
      return (
        <HeadingTag
          key={key}
          id={block.id}
          className="display mt-10 scroll-mt-24 text-xl leading-snug text-ink"
        >
          {renderInline(block.text, key)}
        </HeadingTag>
      );
    }

    return (
      <HeadingTag
        key={key}
        id={block.id}
        className="mt-8 scroll-mt-24 text-lg font-medium text-ink"
      >
        {renderInline(block.text, key)}
      </HeadingTag>
    );
  }

  if (block.type === "paragraph") {
    return (
      <p key={key} className="mt-5 text-[0.98rem] leading-7 text-ink">
        {renderInline(block.text, key)}
      </p>
    );
  }

  if (block.type === "list") {
    const isChecklist = block.items.every((item) =>
      /^\[[ xX]\]\s+/.test(item.text),
    );

    if (isChecklist) {
      return (
        <ul key={key} className="mt-5 space-y-3 text-[0.98rem] leading-7">
          {block.items.map((item, itemIndex) =>
            renderChecklistItem(item, `${key}-${itemIndex}`),
          )}
        </ul>
      );
    }

    const ListTag = block.ordered ? "ol" : "ul";

    return (
      <ListTag
        key={key}
        className={`mt-5 space-y-2 pl-5 text-[0.98rem] leading-7 text-ink ${
          block.ordered ? "list-decimal" : "list-disc"
        } marker:text-ink-soft`}
      >
        {block.items.map((item, itemIndex) =>
          renderListItem(item, `${key}-${itemIndex}`),
        )}
      </ListTag>
    );
  }

  if (block.type === "table") {
    return (
      <div key={key} className="mt-6 overflow-x-auto border border-line">
        <table className="w-full min-w-[42rem] border-collapse text-left text-sm leading-6">
          <thead>
            <tr className="bg-paper-deep/60">
              {block.headers.map((header, headerIndex) => (
                <th
                  key={`${key}-h-${headerIndex}`}
                  scope="col"
                  className="px-4 py-3 align-bottom font-medium text-ink"
                >
                  {renderInline(header, `${key}-h-${headerIndex}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={`${key}-r-${rowIndex}`} className="align-top">
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${key}-r-${rowIndex}-${cellIndex}`}
                    className="border-t border-line px-4 py-3 text-ink"
                  >
                    {renderInline(cell, `${key}-r-${rowIndex}-${cellIndex}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.type === "code") {
    return (
      <div key={key} className="mt-6 border border-line bg-paper-deep">
        <pre className="overflow-x-auto p-5 font-mono text-xs leading-6 text-ink">
          <code>{block.code}</code>
        </pre>
      </div>
    );
  }

  return <hr key={key} className="mt-10 border-line" />;
}

async function getPlan() {
  "use cache";
  cacheLife("max");

  return readFile(
    path.join(process.cwd(), "docs/agents/IMPLEMENTATION-PLAN.md"),
    "utf8",
  );
}

export default async function AgentPlanPage() {
  const markdown = await getPlan();
  const parsed = parseBlocks(markdown);
  const blocks =
    parsed[0]?.type === "heading" && parsed[0].level === 1
      ? parsed.slice(1)
      : parsed;
  const headings = blocks.filter(
    (block): block is HeadingBlock =>
      block.type === "heading" && block.level === 2,
  );

  return (
    <div className="flex flex-col">
      <section className="border-b border-line">
        <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-14">
          <Link
            href="/"
            className="text-sm text-ink-soft transition-colors hover:text-ink"
          >
            Back to the storefront
          </Link>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_18rem] lg:items-end">
            <div>
              <p className="text-sm text-ink-soft">Project documentation</p>
              <h1 className="display mt-3 max-w-[18ch] text-4xl leading-[1.05] sm:text-5xl">
                Agent skills and rules
              </h1>
            </div>
            <p className="max-w-[34ch] text-sm leading-6 text-ink-soft lg:justify-self-end">
              A working plan and design record for the nine rules and six skills
              in
              <span className="font-mono"> .agents</span>: what each one says, the
              order they were written, and the checks that close the work.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <PlanNav headings={headings} />
          </div>
        </aside>

        <article className="min-w-0 max-w-3xl">
          <details className="mb-10 border-y border-line py-4 lg:hidden">
            <summary className="cursor-pointer text-sm text-ink">Contents</summary>
            <div className="mt-4">
              <PlanNav headings={headings} />
            </div>
          </details>

          {blocks.map(renderBlock)}

          <div className="mt-14 border-t border-line pt-6 text-sm leading-6 text-ink-soft">
            <p>
              Source:{" "}
              <span className="font-mono text-xs">
                docs/agents/IMPLEMENTATION-PLAN.md
              </span>
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
