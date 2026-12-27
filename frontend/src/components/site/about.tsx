"use client";

import { Mandala, PrintField } from "@/components/brand";
import { SOURCE_CODE } from "@/components/site/site-frame";
import { useT } from "@/lib/i18n";

/** From the project's history on GitHub. */
const PEOPLE = [
  { name: "Aditya Alok", github: "Adi2329002", work: "Indian languages and typing, translation, hosting and the current design." },
  { name: "Atul Kumar", github: "AtulKumar-Ak", work: "Working together live, voice typing, reading aloud, Ask AI and the first login page." },
  { name: "Akshat Singh", github: "Akshatsingh07", work: "The editor's layout and toolbar, and the document templates." },
  { name: "Akil Ahmed", github: "Akil017", work: "The first interface, with its themes and building blocks." },
];

export function About() {
  const t = useT();
  return (
    <>
      <section className="relative overflow-hidden bg-[hsl(var(--print-ground))] text-[hsl(var(--print-cloth))]">
        <PrintField className="opacity-[0.13]" />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <h1 className="font-display text-4xl leading-tight sm:text-5xl sm:leading-tight">{t("About BharatDocs")}</h1>
          <p className="mt-5 max-w-[60ch] text-lg leading-relaxed opacity-90 sm:text-xl sm:leading-relaxed">{t("Most word processors are made for English first. BharatDocs starts with India: its scripts, its languages, and people who type on an English keyboard.")}</p>
        </div>
      </section>

      <div className="relative overflow-hidden">
        <Mandala className="absolute -end-72 -top-56 size-[44rem] opacity-[0.06] dark:opacity-[0.09]" />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="max-w-[60ch] text-lg leading-relaxed">{t("It is made for students, teachers, offices and anyone who writes in more than one language.")}</p>

          <h2 className="mt-14 font-display text-3xl leading-snug">{t("Open source, on its own server")}</h2>
          <p className="mt-3 max-w-[65ch] leading-relaxed text-muted-foreground">{t("The code is open for everyone to read. Documents are kept in the website's own database, and the AI runs on the same server, not at an outside AI company.")}</p>

          <h2 className="mt-14 font-display text-3xl leading-snug">{t("The people who built it")}</h2>
          <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
            {PEOPLE.map(({ name, github, work }) => (
              <li key={github} className="flex gap-4 border-t-[3px] border-primary pb-9 pt-5">
                <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-[hsl(var(--print-marigold))] bg-[hsl(var(--print-ground))] font-display text-xl text-[hsl(var(--print-cloth))] outline outline-2 outline-offset-2 outline-[hsl(var(--print-madder))]">
                  {name.split(" ").map((part) => part[0]).join("")}
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{name}</h3>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{t(work)}</p>
                  <a href={`https://github.com/${github}`} dir="ltr" className="mt-2 inline-block rounded text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">github.com/{github}</a>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-6 max-w-[60ch] leading-relaxed">
            {t("Everyone is welcome to help: correct a translation, report a problem or add a feature.")}{" "}
            <a href={SOURCE_CODE} className="rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t("Source code")}</a>
          </p>
        </div>
      </div>
    </>
  );
}
