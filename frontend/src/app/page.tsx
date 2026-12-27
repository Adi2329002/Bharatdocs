"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, FileText, Link2, MoreVertical, Plus, Search, Trash2 } from "lucide-react";
import { Brand, PrintBorder } from "@/components/brand";
import { ScriptMargins } from "@/components/script-margins";
import { TemplatePreview } from "@/components/template-preview";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import ThemeToggle from "@/components/ui/theme-toggle";
import { LanguageSelect } from "@/components/language-select";
import { UserMenu } from "@/components/user-menu";
import { api, errorMessage, errorText, type DocumentSummary } from "@/lib/api";
import { ask } from "@/lib/ask";
import { formatDate, t as translateNow, useLanguage, useT } from "@/lib/i18n";
import { localContent, TEMPLATES, type Template } from "@/lib/templates";
import { useRequiredUser } from "@/lib/use-user";

function useEditedLabel() {
  const t = useT();
  const { language } = useLanguage();
  return (date: string) => {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return t("Edited just now");
  if (minutes < 60) return t("Edited {n} min ago", { n: minutes });
  if (minutes < 24 * 60) return t("Edited {n} hr ago", { n: Math.floor(minutes / 60) });
  return t("Edited {date}", { date: formatDate(date, language, { day: "numeric", month: "short", year: "numeric" }) });
  };
}

const menuItem = "flex w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-muted";

function DocumentRow({ doc, isShared = false }: { doc: DocumentSummary; isShared?: boolean }) {
  const t = useT();
  const editedLabel = useEditedLabel();
  const queryClient = useQueryClient();
  const title = doc.title === "Untitled Document" ? t(doc.title) : doc.title;
  const path = `/documents/${doc.id}`;

  const onDelete = async () => {
    const confirmed = await ask({
      title: t("Delete “{title}”?", { title }),
      description: t("It will be deleted for everyone. This cannot be undone."),
      action: t("Delete"),
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api.documents.remove(doc.id);
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success(translateNow("Document deleted"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onCopyLink = async () => {
    await navigator.clipboard.writeText(window.location.origin + path);
    toast.success(t("Link copied. Only people you added can open it."));
  };

  return (
    <li className="relative flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted/70 sm:px-4">
      <FileText className="size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
        {/* The link covers the whole row. */}
        <Link href={path} className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring sm:flex-1">
          {title || t("Untitled Document")}
        </Link>
        {isShared && <p className="truncate text-sm text-muted-foreground sm:w-56">{t("From: {email}", { email: doc.ownerEmail })}</p>}
        <p className="shrink-0 text-sm text-muted-foreground sm:w-40 sm:text-end">{editedLabel(doc.updatedAt)}</p>
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <button aria-label={t("Options for {title}", { title })} className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <MoreVertical className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-1" align="end">
          <button onClick={() => window.open(path, "_blank")} className={menuItem}><ExternalLink className="size-4 text-muted-foreground" /> {t("Open in new tab")}</button>
          <button onClick={onCopyLink} className={menuItem}><Link2 className="size-4 text-muted-foreground" /> {t("Copy link")}</button>
          {!isShared && (
            <button onClick={onDelete} className={`${menuItem} mt-1 border-t border-border text-red-700 dark:text-red-400`}><Trash2 className="size-4" /> {t("Delete")}</button>
          )}
        </PopoverContent>
      </Popover>
    </li>
  );
}

/** Rows hang from a thick top line, the way Devanagari letters hang from theirs. */
function DocumentSection({ title, count, empty, children }: { title: string; count?: number; empty: ReactNode; children: ReactNode }) {
  const t = useT();
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="overflow-hidden rounded-b-lg border border-t-[3px] border-border border-t-primary bg-card">
        {count === undefined ? (
          <div role="status" aria-label={t("Loading documents")} className="space-y-4 p-4">
            {[0, 1, 2].map((row) => <div key={row} className="h-5 animate-pulse rounded bg-muted" />)}
          </div>
        ) : count === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">{empty}</div>
        ) : (
          <ul className="divide-y divide-border">{children}</ul>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const t = useT();
  const [searchText, setSearchText] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, error: userError } = useRequiredUser();
  const { data, error } = useQuery({ queryKey: ["documents"], queryFn: api.documents.list, enabled: !!user });

  const { mutate: createDocument, isPending: isCreating } = useMutation({
    mutationFn: api.documents.create,
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      router.push(`/documents/${id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onCreate = ({ label, content }: Template) => {
    if (isCreating) return;
    createDocument({ title: content ? t(label) : "Untitled Document", initialContent: content ? JSON.stringify({ type: "doc", content: localContent(content, t) }) : undefined });
  };

  const search = searchText.trim();
  const matches = (doc: DocumentSummary) => doc.title.toLowerCase().includes(search.toLowerCase());
  const owned = data?.owned.filter(matches);
  const shared = data?.shared.filter(matches);
  const noMatch = t("Nothing here matches “{search}”.", { search });

  const problem = userError ?? error;
  if (problem && !data) return <div className="flex min-h-screen items-center justify-center px-4 text-center">{t(errorText(problem))}</div>;
  if (!user) return <div className="flex min-h-screen items-center justify-center">{t("Loading...")}</div>;

  return (
    <div className="relative isolate min-h-screen">
      <ScriptMargins contentWidth={1024} className="fixed inset-x-0 bottom-0 top-20 -z-10" />
      <header className="sticky top-0 z-50 bg-card">
        <PrintBorder />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2.5 sm:px-6">
          <Brand />
          <div className="relative order-last w-full md:order-none md:mx-auto md:max-w-md">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label={t("Search documents")}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t("Search your documents")}
              className="h-10 bg-background ps-10"
            />
          </div>
          <div className="ms-auto flex items-center gap-2 md:ms-0">
            <LanguageSelect className="h-8" />
            <ThemeToggle />
            <UserMenu user={user} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10">
        <section>
          <h1 className="font-display text-3xl sm:text-4xl">
            {t("नमस्ते")}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-muted-foreground">{t("Start something new, or pick up where you left off.")}</p>

          <div className="-mx-4 mt-6 flex gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-5 lg:gap-5">
            {TEMPLATES.map((template) => (
              <div key={template.label} className="group w-[152px] shrink-0">
                <button
                  onClick={() => onCreate(template)}
                  disabled={isCreating}
                  aria-label={t(template.label)}
                  className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  {template.content ? (
                    <TemplatePreview content={localContent(template.content, t)} />
                  ) : (
                    <Plus className="size-14 text-[hsl(var(--print-marigold))]" strokeWidth={1.75} />
                  )}
                </button>
                <span className="mt-2 block truncate text-sm font-medium">{t(template.label)}</span>
              </div>
            ))}
          </div>
        </section>

        <DocumentSection
          title={t("My documents")}
          count={owned?.length}
          empty={search ? noMatch : t("No documents yet. Choose a blank document or a template above to start writing.")}
        >
          {owned?.map((doc) => <DocumentRow key={doc.id} doc={doc} />)}
        </DocumentSection>

        <DocumentSection
          title={t("Shared with me")}
          count={shared?.length}
          empty={search ? noMatch : t("No documents shared with you yet.")}
        >
          {shared?.map((doc) => <DocumentRow key={doc.id} doc={doc} isShared />)}
        </DocumentSection>
      </main>
    </div>
  );
}
