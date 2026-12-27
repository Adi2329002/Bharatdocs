"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, type DocumentDetails, errorMessage } from "@/lib/api";
import { ask } from "@/lib/ask";
import { createChartImage } from "@/lib/chart-image";
import { downloadableHtml, printDocument } from "@/lib/document-html";
import { t, useLanguage, useT } from "@/lib/i18n";
import type { PageSettings } from "@/lib/page-settings";
import { readAloud } from "@/lib/read-aloud";
import { textToContent } from "@/lib/text-to-content";
import { translateRange } from "@/lib/translate-document";
import { startRecording } from "@/lib/voice-recorder";

const UNTITLED = "Untitled Document";

export type ChartKind = "bar" | "line" | "pie" | "doughnut";

function chooseFile(accept: string, onFile: (file: File) => void, capture?: string) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  if (capture) input.capture = capture;
  input.onchange = () => input.files?.[0] && onFile(input.files[0]);
  input.click();
}

function download(name: string, type: string, content: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Everything the File menu and the larger buttons do. */
export function useDocumentActions(document_: DocumentDetails, editor: Editor, page: PageSettings) {
  const { id } = document_;
  const { language } = useLanguage();
  const inLanguage = useT();
  const [ownTitle, setTitleText] = useState(document_.title || UNTITLED);
  // Stored in English, so everyone sees it in their own language.
  const title = ownTitle === UNTITLED ? inLanguage(UNTITLED) : ownTitle;
  const router = useRouter();
  const queryClient = useQueryClient();
  const name = title.trim() || inLanguage(UNTITLED);

  const { mutate: rename } = useMutation({
    mutationFn: (newTitle: string) => api.documents.rename(id, newTitle),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["documents"] }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const renameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setTitle = (newTitle: string) => {
    setTitleText(newTitle);
    if (renameTimer.current) clearTimeout(renameTimer.current);
    renameTimer.current = setTimeout(() => rename(newTitle.trim() || UNTITLED), 500);
  };

  const createAndOpen = async (newTitle: string, initialContent?: string) => {
    try {
      const created = await api.documents.create({ title: newTitle, initialContent });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      router.push(`/documents/${created.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const openFile = () =>
    chooseFile(".html,.htm,.txt", async (file) => {
      if (!editor.isEmpty) {
        const confirmed = await ask({ title: t("Open “{name}” here?", { name: file.name }), description: t("It replaces the current text for everyone."), action: t("Replace"), danger: true });
        if (!confirmed) return;
      }
      const text = await file.text();
      editor.chain().focus().setContent(/\.txt$/i.test(file.name) ? { type: "doc", content: textToContent(text) } : text).run();
    });

  const saveVersion = async () => {
    try {
      await api.documents.saveVersion(id, { title: name, content: editor.getHTML() });
      queryClient.invalidateQueries({ queryKey: ["versions", id] });
      toast.success(t("Version saved"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const restoreVersion = async (versionId: string) => {
    const confirmed = await ask({ title: t("Restore this version?"), description: t("It replaces the current text for everyone."), action: t("Restore") });
    if (!confirmed) return false;
    try {
      const version = await api.documents.version(id, versionId);
      editor.commands.setContent(version.content, { parseOptions: { preserveWhitespace: "full" } });
      setTitleText(version.title);
      rename(version.title);
      toast.success(t("Version restored"));
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  };

  const shareLink = async () => {
    if (navigator.share) return navigator.share({ title: name, url: window.location.href }).catch(() => {});
    await navigator.clipboard.writeText(window.location.href);
    toast.success(t("Link copied. Add people with the Share button so they can open it."));
  };

  const email = () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(t("Check out my document: {link}", { link: window.location.href }))}`;
  };

  const remove = async () => {
    const confirmed = await ask({ title: t("Delete “{title}”?", { title: name }), description: t("It will be deleted for everyone. This cannot be undone."), action: t("Delete"), danger: true });
    if (!confirmed) return;
    try {
      await api.documents.remove(id);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      router.replace("/");
      toast.success(t("Document deleted"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const insertPictureFile = (capture?: string) =>
    chooseFile("image/*", (file) => {
      const reader = new FileReader();
      reader.onload = () => editor.chain().focus().setImage({ src: String(reader.result) }).run();
      reader.readAsDataURL(file);
    }, capture);

  const askForAddress = async (question: string, placeholder: string, defaultValue = "") => {
    const answers = await ask({
      title: question,
      action: t("Insert"),
      fields: [{ name: "url", label: t("Web address"), placeholder, defaultValue }],
      validate: ({ url }) => (url.trim() ? undefined : t("Enter a web address.")),
    });
    return answers?.url.trim();
  };

  const insertPictureAddress = async () => {
    const src = await askForAddress(t("Insert picture"), "https://example.com/photo.jpg");
    if (src) editor.chain().focus().setImage({ src }).run();
  };

  const insertLink = async () => {
    const address = await askForAddress(t("Insert link"), "https://example.com", editor.getAttributes("link").href);
    if (!address) return;
    // Without "https://", browsers would look for the address inside this site.
    const href = /^([a-z][a-z\d+.-]*:|[/#])/i.test(address) ? address : `https://${address}`;
    if (editor.state.selection.empty && !editor.isActive("link")) {
      editor.chain().focus().insertContent({ type: "text", text: address, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
  };

  const insertChart = async (kind: ChartKind) => {
    const split = (text: string) => text.split(",").map((s) => s.trim());
    const answers = await ask({
      title: t("Insert chart"),
      description: t("Separate the labels and the values with commas."),
      action: t("Insert"),
      fields: [
        { name: "labels", label: t("Labels"), defaultValue: t("Jan, Feb, Mar, Apr") },
        { name: "values", label: t("Values"), defaultValue: "10, 25, 15, 30" },
      ],
      validate: ({ labels, values }) => {
        if (split(values).some((v) => !v || !Number.isFinite(Number(v)))) return t("Values must be numbers, for example 10, 25, 15.");
        if (split(labels).length !== split(values).length) return t("There are {labels} labels and {values} values. Enter one value for each label.", { labels: split(labels).length, values: split(values).length });
      },
    });
    if (!answers) return;
    const src = await createChartImage(kind, split(answers.labels), split(answers.values).map(Number));
    editor.chain().focus().setImage({ src }).run();
  };

  const [isTranslating, setIsTranslating] = useState(false);
  const translate = async () => {
    if (isTranslating) return;
    const { from, to, empty } = editor.state.selection;
    // Shown only when the app is in English, so it needs no translation.
    if (language.code === "en-IN" && !/[^\P{L}\p{Script=Latin}]/u.test(empty ? editor.getText() : editor.state.doc.textBetween(from, to, " "))) {
      toast.info("This text is already in English. To translate it, first choose another language next to the Translate button.");
      return;
    }
    if (empty) {
      if (!editor.getText().trim()) return;
      const confirmed = await ask({
        title: t("Translate the whole document to {language}?", { language: language.nativeName }),
        description: t("Headings, tables and pictures stay. Bold, colours and links on single words are lost. To translate only a part, cancel and select the text first."),
        action: t("Translate"),
      });
      if (!confirmed) return;
    }
    setIsTranslating(true);
    const message = t("Translating to {language}...", { language: language.nativeName });
    const progress = toast.loading(message);
    try {
      const range = empty ? [0, editor.state.doc.content.size] : [from, to];
      const wasTranslated = await translateRange(editor, range[0], range[1], language.code, (share) =>
        toast.loading(`${message} ${Math.round(share * 100)}%`, { id: progress }),
      );
      if (!wasTranslated) toast.info(t("There is nothing to translate."));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      toast.dismiss(progress);
      setIsTranslating(false);
    }
  };

  const stopRecordingRef = useRef<(() => Promise<Blob>) | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  // Release the microphone when leaving the document.
  useEffect(() => () => { void stopRecordingRef.current?.(); }, []);

  const dictate = async () => {
    if (isTranscribing) return;
    const stopRecording = stopRecordingRef.current;
    if (!stopRecording) {
      try {
        stopRecordingRef.current = await startRecording();
        setIsListening(true);
      } catch {
        toast.error(t("Could not use the microphone. Check the browser's permission."));
      }
      return;
    }
    stopRecordingRef.current = null;
    setIsListening(false);
    setIsTranscribing(true);
    const progress = toast.loading(t("Writing down what you said..."));
    try {
      const { text } = await api.ai.transcribe(await stopRecording(), language.code.split("-")[0]);
      if (text) editor.chain().focus().insertContent({ type: "text", text: `${text} ` }).run();
      else toast.info(t("No speech was heard."));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      toast.dismiss(progress);
      setIsTranscribing(false);
    }
  };

  const [isSpeaking, setIsSpeaking] = useState(false);
  // Stop speaking when leaving the document.
  useEffect(() => () => speechSynthesis.cancel(), []);

  const speak = async () => {
    if (isSpeaking) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const { from, to, empty } = editor.state.selection;
    const text = empty ? editor.getText() : editor.state.doc.textBetween(from, to, "\n");
    if (!text.trim()) return;
    setIsSpeaking(true);
    if (!(await readAloud(text, language.code, () => setIsSpeaking(false)))) {
      setIsSpeaking(false);
      toast.error(t("This device has no {language} voice. You can add one in its language settings.", { language: language.nativeName }));
    }
  };

  const copyOrCut = (command: "copy" | "cut") => {
    editor.commands.focus();
    document.execCommand(command);
  };

  const paste = async (asText: boolean) => {
    try {
      let html = "";
      let text = "";
      if (asText || !navigator.clipboard.read) text = await navigator.clipboard.readText();
      else {
        for (const item of await navigator.clipboard.read()) {
          if (item.types.includes("text/html")) html = await (await item.getType("text/html")).text();
          else if (item.types.includes("text/plain")) text = await (await item.getType("text/plain")).text();
        }
      }
      editor.commands.focus();
      if (html) editor.view.pasteHTML(html);
      else if (text) editor.view.pasteText(text);
      else toast.info(t("There is no text to paste."));
    } catch {
      toast.info(t("Your browser did not allow this. Press {keys} to paste.", { keys: `Ctrl+${asText ? "Shift+" : ""}V` }));
    }
  };

  return {
    title, setTitle, openFile, saveVersion, restoreVersion, shareLink, email, remove,
    newDocument: () => createAndOpen(UNTITLED),
    copyDocument: () => createAndOpen(t("Copy of {title}", { title: name }).slice(0, 300), JSON.stringify({ ...editor.getJSON(), page })),
    downloadHtml: () => download(`${name}.html`, "text/html", downloadableHtml(editor, name, page)),
    downloadText: () => download(`${name}.txt`, "text/plain", editor.getText()),
    print: () => printDocument(editor, name, page),
    insertPictureFile, insertPictureAddress, insertLink, insertChart,
    translate, dictate, isListening, speak, isSpeaking, copyOrCut, paste,
  };
}

export type DocumentActions = ReturnType<typeof useDocumentActions>;
