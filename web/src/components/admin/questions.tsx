"use client";
// The question bank: search, filter, add, edit, delete and CSV import.
import { useState } from "react";
import { useSubjects } from "@/lib/session";
import { LETTERS, type AdminQuestion, type ImportResult } from "@/lib/types";
import { Bubble, Button, cx, Dialog, Field, fieldError, FormError, Select, TextArea } from "../ui";
import { ConfirmDelete, FormButtons, Listing, PageHead, readForm, RowButton, SearchBox, useSave } from "./parts";

/** Where a question came from. */
const sources: Record<string, string> = { official: "MARKORA dataset", sample: "Our sample set", past: "Past BCS facts", admin: "Added by staff" };

/** The page with all questions. */
export function Questions() {
  const subjects = useSubjects().data ?? [];
  // The three filters. An empty text means "all".
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  // which window is open, and for which question
  const [open, setOpen] = useState<{ what: "edit" | "delete" | "import"; question?: AdminQuestion } | null>(null);
  const close = () => setOpen(null);
  // only filters with a value go into the address, for example "subject_id=3&topic_id=12"
  const filter = new URLSearchParams(Object.entries({ q: search, subject_id: subject, topic_id: topic }).filter(([, v]) => v)).toString();
  return (
    <>
      <PageHead title="Questions">
        <Button kind="quiet" onClick={() => setOpen({ what: "import" })}>
          Import CSV
        </Button>
        <Button onClick={() => setOpen({ what: "edit" })}>Add question</Button>
      </PageHead>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="Search question text" onSearch={setSearch} />
        <Select
          label="Subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setTopic(""); // topics belong to one subject
          }}
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select label="Topic" value={topic} disabled={!subject} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {subjects
            .find((s) => String(s.id) === subject)
            ?.topics?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </Select>
      </div>
      <Listing<AdminQuestion>
        path="/admin/questions"
        filter={filter}
        empty="No question matches. Change the filter or add a question."
        head={["Question", "Subject", "Answer", "Source", ""]}
        row={(q) => (
          <tr key={q.id}>
            <td className="min-w-60">{q.body}</td>
            <td className="min-w-40">
              {q.subject}
              <span className="block text-sm text-soft">{q.topic}</span>
            </td>
            <td className="min-w-32">
              <b>{q.correct_option}</b> {q[`option_${q.correct_option.toLowerCase()}` as "option_a"]}
            </td>
            <td className="min-w-32 text-soft">
              {sources[q.source] ?? q.source}
              {q.bcs_no > 0 && <span className="block text-sm">BCS {q.bcs_no}</span>}
            </td>
            <td className="whitespace-nowrap">
              <RowButton onClick={() => setOpen({ what: "edit", question: q })}>Edit</RowButton>
              <RowButton danger onClick={() => setOpen({ what: "delete", question: q })}>
                Delete
              </RowButton>
            </td>
          </tr>
        )}
      />
      {/* the three windows; only one is open at a time */}
      {open?.what === "edit" && <QuestionForm question={open.question} onClose={close} />}
      {open?.what === "import" && <ImportForm onClose={close} />}
      {open?.what === "delete" && open.question && <ConfirmDelete what="this question" path={`/admin/questions/${open.question.id}`} note={`"${open.question.body}" will not appear in new exams. Finished exams keep it.`} onClose={close} />}
    </>
  );
}

/** Adds a question or changes one. The filled bubble marks the correct option. */
export function QuestionForm({ question: q, onClose }: { question?: AdminQuestion; onClose: () => void }) {
  const subjects = useSubjects().data ?? [];
  const save = useSave(onClose);
  // the option whose bubble is filled
  const [correct, setCorrect] = useState<string>(q?.correct_option ?? "");
  return (
    <Dialog title={q ? "Edit question" : "Add question"} onClose={onClose} wide>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          // PUT changes an existing question, POST adds a new one
          save.mutate({ path: `/admin/questions${q ? `/${q.id}` : ""}`, method: q ? "PUT" : "POST", body: { correct_option: "", ...f, topic_id: Number(f.topic_id), bcs_no: Number(f.bcs_no) || 0, sources: readSources(String(f.sources ?? "")) } });
        }}
      >
        <Select label="Topic" name="topic_id" defaultValue={q?.topic_id ?? ""} error={fieldError(save.error, "topic_id")}>
          <option value="">Choose a topic</option>
          {subjects.map((s) => (
            <optgroup key={s.id} label={s.name}>
              {s.topics?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
        <TextArea label="Question" name="body" defaultValue={q?.body} error={fieldError(save.error, "body")} />
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-medium">Options. Fill the bubble of the correct one.</legend>
          {LETTERS.map((l) => {
            // "A" becomes "option_a", the name of the field
            const name = `option_${l.toLowerCase()}`;
            return (
              <div key={l} className="flex items-center gap-2">
                <label className="relative cursor-pointer rounded-full has-focus-visible:outline-4 has-focus-visible:outline-ring">
                  <input type="radio" name="correct_option" value={l} className="sr-only" aria-label={`Option ${l} is correct`} checked={correct === l} onChange={() => setCorrect(l)} />
                  <Bubble tone={correct === l ? "ink" : "empty"}>{l}</Bubble>
                </label>
                <input name={name} aria-label={`Option ${l}`} defaultValue={q?.[name as "option_a"]} aria-invalid={!!fieldError(save.error, name) || undefined} className={cx("min-h-12 min-w-0 flex-1 rounded-lg border-3 bg-card px-3", fieldError(save.error, name) ? "border-bad" : "border-edge")} />
              </div>
            );
          })}
          {/* problems of the options, or the missing correct answer */}
          {["option_a", "option_b", "option_c", "option_d", "correct_option"].map((f) => fieldError(save.error, f) && <p key={f} className="text-sm text-bad">{fieldError(save.error, f)}</p>)}
        </fieldset>
        <TextArea label="Explanation" name="explanation" defaultValue={q?.explanation} error={fieldError(save.error, "explanation")} />
        <TextArea label="Simple example" name="simple_example" hint="An everyday comparison. The built-in coach shows it when the AI service is not available." defaultValue={q?.simple_example} error={fieldError(save.error, "simple_example")} />
        <TextArea label="Sources" name="sources" rows={3} hint="Pages that confirm the answer, one per line: title | publisher | https://..." defaultValue={q?.sources?.map((s) => [s.title, s.publisher, s.url].join(" | ")).join("\n")} error={fieldError(save.error, "sources")} />
        <Field label="Asked in BCS number" name="bcs_no" type="number" min={0} max={99} hint="Empty if no past exam asked this fact. With a number the question appears under Past BCS." defaultValue={q?.bcs_no || ""} error={fieldError(save.error, "bcs_no")} />
        <FormError error={save.error} />
        <FormButtons busy={save.isPending} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

/** Turns "title | publisher | address" lines into sources. The API checks them. */
export const readSources = (text: string) =>
  text
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter((parts) => parts.some(Boolean))
    .map((parts) => ({ title: parts[0], publisher: parts.length > 2 ? parts[1] : "", url: parts.length > 1 ? parts[parts.length - 1] : "" }));

/** Reads a CSV file, then shows which rows were added and which have a problem. */
function ImportForm({ onClose }: { onClose: () => void }) {
  // null until the import is done
  const [result, setResult] = useState<ImportResult | null>(null);
  const send = useSave<ImportResult>(setResult);
  return (
    <Dialog title="Import questions" onClose={onClose} wide>
      {result ? (
        <div role="status" className="grid gap-4">
          <p>
            <b>{result.added}</b> added, <b>{result.skipped}</b> skipped because they exist already.
          </p>
          {!!result.errors?.length && (
            <div>
              <p className="font-semibold text-bad">{result.errors.length} rows have a problem and were not added:</p>
              <ul className="mt-1 max-h-60 overflow-y-auto">
                {result.errors.map((e) => (
                  <li key={e.line}>
                    Line {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button onClick={onClose}>Close</Button>
        </div>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const file = new FormData(e.currentTarget).get("file") as File;
            // the whole file is sent as plain text
            if (file.size) send.mutate({ path: "/admin/questions/import", method: "POST", body: await file.text() });
          }}
        >
          <p>Use a UTF-8 CSV file with the same columns as the MARKORA dataset: subject, topic, question, option_a to option_d, correct_answer, explanation. The columns simple_example and bcs_no are optional; a bcs_no such as 46 puts the question under Past BCS. Questions that exist already are skipped.</p>
          <Field label="CSV file" name="file" type="file" accept=".csv,text/csv" required />
          <FormError error={send.error} />
          <FormButtons busy={send.isPending} onCancel={onClose} save="Import" />
        </form>
      )}
    </Dialog>
  );
}
