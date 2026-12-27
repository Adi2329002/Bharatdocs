import type { JSONContent } from "@tiptap/react";

const text = (value: string, ...marks: ("bold" | "italic")[]): JSONContent => ({
  type: "text",
  text: value,
  ...(marks.length && { marks: marks.map((type) => ({ type })) }),
});
const p = (...content: (string | JSONContent)[]): JSONContent => ({
  type: "paragraph",
  ...(content.length && { content: content.map((part) => (typeof part === "string" ? text(part) : part)) }),
});
const heading = (level: number, value: string): JSONContent => ({
  type: "heading",
  attrs: { level },
  content: [text(value)],
});
const label = (value: string): JSONContent =>
  p({ type: "text", text: value, marks: [{ type: "textStyle", attrs: { color: "#3A7FC8" } }, { type: "bold" }] });
const list = (...items: string[]): JSONContent => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(item)] })),
});
const cell = (width: number, ...content: JSONContent[]): JSONContent => ({
  type: "tableCell",
  attrs: { colwidth: [width] },
  content,
});

export interface Template {
  label: string;
  content: JSONContent[] | null;
}

/** The same content with its text translated. */
export const localContent = (content: JSONContent[], t: (text: string) => string): JSONContent[] =>
  content.map((node) => ({ ...node, ...(node.text && { text: t(node.text) }), ...(node.content && { content: localContent(node.content, t) }) }));

export const TEMPLATES: Template[] = [
  { label: "Blank document", content: null },
  {
    label: "Resume",
    content: [
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              cell(
                450,
                heading(1, "Your Name"),
                p("One line about the work you do"),
                p(),
                label("EXPERIENCE"),
                p(text("Company, City", "bold"), " — ", text("Job title", "italic")),
                p("Month 20XX – Present"),
                p("What you were responsible for, and what came of it."),
                p(),
                p(text("Company, City", "bold"), " — ", text("Job title", "italic")),
                p("Month 20XX – Month 20XX"),
                p("What you were responsible for, and what came of it."),
                p(),
                label("EDUCATION"),
                p(text("College, City", "bold"), " — ", text("Degree", "italic")),
                p("Month 20XX – Month 20XX"),
                p(),
                label("PROJECTS"),
                p(text("Project name", "bold"), " — ", text("What it does", "italic")),
              ),
              cell(
                220,
                p("Your address"),
                p("City, State PIN"),
                p(text("Phone number", "bold")),
                p(text("Email address", "bold")),
                p(),
                label("SKILLS"),
                p("Skill, skill, skill"),
                p(),
                label("LANGUAGES"),
                p("Hindi, English"),
                p(),
                label("AWARDS"),
                p("Award, year"),
              ),
            ],
          },
        ],
      },
    ],
  },
  {
    label: "Letter",
    content: [
      p("Your Name\nYour Address\nCity, State PIN"),
      p(),
      p("Date"),
      p(),
      p("Dear [Recipient Name],"),
      p(),
      p("Write the body of your letter here."),
      p(),
      p("Sincerely,\nYour Name"),
    ],
  },
  {
    label: "Project proposal",
    content: [
      heading(1, "Project Proposal"),
      p(text("Prepared for: Client name", "bold")),
      { type: "horizontalRule" },
      heading(2, "Overview"),
      p("What the project is and why it matters."),
      heading(2, "Goals"),
      list("First goal", "Second goal"),
      heading(2, "Timeline and cost"),
      p("When each part will be done, and what it will cost."),
    ],
  },
  {
    label: "Meeting notes",
    content: [
      heading(1, "Meeting Notes"),
      p(text("Date: DD/MM/YYYY", "bold")),
      p("Present: names"),
      heading(2, "Discussed"),
      list("First topic", "Second topic"),
      heading(2, "Next steps"),
      list("Task, person, date"),
    ],
  },
];
