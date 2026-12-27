"use client";

import { type FormEvent, useRef, useState } from "react";
import { PrintBorder } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type Answers, type Question, useAskStore } from "@/lib/ask";
import { useT } from "@/lib/i18n";

function QuestionForm({ question, onAnswer }: { question: Question; onAnswer: (answers: Answers | null) => void }) {
  const t = useT();
  const fields = question.fields ?? [];
  const [answers, setAnswers] = useState<Answers>(() => Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? ""])));
  const [problem, setProblem] = useState<string>();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = question.validate?.(answers);
    if (found) setProblem(found);
    else onAnswer(answers);
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-5 px-6 pb-6 pt-5">
      <DialogHeader className="pe-6 text-start">
        <DialogTitle className="leading-snug [overflow-wrap:anywhere]">{question.title}</DialogTitle>
        {question.description && <DialogDescription>{question.description}</DialogDescription>}
      </DialogHeader>
      {fields.map((field) => (
        <label key={field.name} className="grid gap-1.5 text-sm font-medium">
          {field.label}
          <Input
            value={answers[field.name]}
            placeholder={field.placeholder}
            aria-invalid={!!problem}
            aria-describedby={problem ? "ask-problem" : undefined}
            onChange={(e) => {
              setAnswers({ ...answers, [field.name]: e.target.value });
              setProblem(undefined);
            }}
          />
        </label>
      ))}
      {problem && <p id="ask-problem" role="alert" className="text-sm text-red-700 dark:text-red-400">{problem}</p>}
      <DialogFooter className="gap-2 sm:space-x-0">
        {!question.hideCancel && <Button type="button" variant="outline" onClick={() => onAnswer(null)}>{t("Cancel")}</Button>}
        <Button type="submit" className={question.danger ? "bg-red-700 text-white hover:bg-red-800" : undefined}>{question.action}</Button>
      </DialogFooter>
    </form>
  );
}

/** Shows the questions asked with ask(). Mounted once, in the app's providers. */
export function AskDialog() {
  const { id, question, isOpen } = useAskStore();
  const answer = useRef<Answers | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = (answers: Answers | null) => {
    answer.current = answers;
    useAskStore.setState({ isOpen: false });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close(null)}>
      {question && (
        <DialogContent
          role={question.danger ? "alertdialog" : "dialog"}
          {...(!question.description && { "aria-describedby": undefined })}
          className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden rounded-lg bg-card p-0 [&>button]:top-7"
          onOpenAutoFocus={() => {
            const active = document.activeElement as HTMLElement | null;
            // A menu closes when the dialog opens, so go back to the button that opened the menu.
            const menu = active?.closest("[data-radix-popper-content-wrapper]")?.firstElementChild;
            opener.current = menu?.id ? document.querySelector<HTMLElement>(`[aria-controls="${menu.id}"]`) : active;
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener.current?.focus();
            // Answer only now, so that what happens next can move the focus, for example back to the text.
            const { resolve } = useAskStore.getState();
            useAskStore.setState({ question: null });
            resolve(answer.current);
          }}
        >
          <PrintBorder />
          <QuestionForm key={id} question={question} onAnswer={close} />
        </DialogContent>
      )}
    </Dialog>
  );
}
