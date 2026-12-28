"use client";
// Subjects with their topics. Both can be added, changed and deleted.
import { useState } from "react";
import { useSubjects } from "@/lib/session";
import type { Subject, Topic } from "@/lib/types";
import { Button, Dialog, Field, fieldError, FormError, Load, Select } from "../ui";
import { ConfirmDelete, FormButtons, PageHead, readForm, RowButton, useSave } from "./parts";

/** Which window is open: for a subject or a topic; to add, to edit or to remove. */
type Open = { kind: "subject" | "topic"; subject?: Subject; topic?: Topic; remove?: boolean };

/** The page with all subjects. */
export function Subjects() {
  const query = useSubjects();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <PageHead title="Subjects and topics">
        <Button kind="quiet" onClick={() => setOpen({ kind: "subject" })}>
          Add subject
        </Button>
        <Button onClick={() => setOpen({ kind: "topic" })}>Add topic</Button>
      </PageHead>
      <p className="mb-4 max-w-prose text-soft">Syllabus marks decide how many questions of a subject an exam contains.</p>
      <Load query={query}>
        {(subjects) => (
          <ul className="divide-y divide-line border-y border-line">
            {subjects.map((s) => (
              <li key={s.id}>
                {/* a closed row; a tap opens the topics */}
                <details>
                  <summary className="flex min-h-14 flex-wrap items-center gap-x-4 py-2">
                    <span className="flex-1 font-semibold">
                      {s.name} <span className="font-normal text-soft">{s.name_bn}</span>
                    </span>
                    <span className="text-sm text-soft tabular-nums">
                      {s.questions} questions, {s.syllabus_marks} marks
                    </span>
                  </summary>
                  <div className="mb-3 pl-4">
                    <RowButton onClick={() => setOpen({ kind: "subject", subject: s })}>Edit subject</RowButton>
                    <RowButton danger onClick={() => setOpen({ kind: "subject", subject: s, remove: true })}>
                      Delete subject
                    </RowButton>
                    <ul className="mt-1">
                      {(s.topics ?? []).map((t) => (
                        <li key={t.id} className="flex flex-wrap items-center gap-x-3">
                          <span className="min-w-40">{t.name}</span>
                          <span className="text-sm text-soft">{t.questions} questions</span>
                          <RowButton onClick={() => setOpen({ kind: "topic", topic: t })}>Edit</RowButton>
                          <RowButton danger onClick={() => setOpen({ kind: "topic", topic: t, remove: true })}>
                            Delete
                          </RowButton>
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Load>
      {/* one window at a time: confirm the deletion, or a form */}
      {open?.remove ? (
        <ConfirmDelete
          what={`"${(open.topic ?? open.subject)?.name}"`}
          path={open.topic ? `/admin/topics/${open.topic.id}` : `/admin/subjects/${open.subject?.id}`}
          note={open.topic ? "This works only when the topic has no questions." : "This works only when the subject has no topics."}
          onClose={close}
        />
      ) : (
        <>
          {open?.kind === "subject" && <SubjectForm subject={open.subject} onClose={close} />}
          {open?.kind === "topic" && <TopicForm topic={open.topic} subjects={query.data ?? []} onClose={close} />}
        </>
      )}
    </>
  );
}

/** Adds a subject or changes one. */
function SubjectForm({ subject: s, onClose }: { subject?: Subject; onClose: () => void }) {
  const save = useSave(onClose);
  return (
    <Dialog title={s ? "Edit subject" : "Add subject"} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          // PUT changes, POST adds. Form fields are always texts, so numbers are converted.
          save.mutate({ path: `/admin/subjects${s ? `/${s.id}` : ""}`, method: s ? "PUT" : "POST", body: { name: f.name, name_bn: f.name_bn, syllabus_marks: Number(f.syllabus_marks), sort_order: Number(f.sort_order) } });
        }}
      >
        <Field label="Name in English" name="name" defaultValue={s?.name} error={fieldError(save.error, "name")} />
        <Field label="Name in Bangla" name="name_bn" defaultValue={s?.name_bn} error={fieldError(save.error, "name_bn")} />
        <Field label="Marks in the official syllabus" name="syllabus_marks" type="number" min={0} defaultValue={s?.syllabus_marks ?? 0} error={fieldError(save.error, "syllabus_marks")} />
        <Field label="Position in lists" name="sort_order" type="number" min={0} defaultValue={s?.sort_order ?? 99} error={fieldError(save.error, "sort_order")} />
        <FormError error={save.error} />
        <FormButtons busy={save.isPending} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

/** Adds a topic or changes one. A topic can also move to another subject. */
function TopicForm({ topic: t, subjects, onClose }: { topic?: Topic; subjects: Subject[]; onClose: () => void }) {
  const save = useSave(onClose);
  return (
    <Dialog title={t ? "Edit topic" : "Add topic"} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          // PUT changes, POST adds
          save.mutate({ path: `/admin/topics${t ? `/${t.id}` : ""}`, method: t ? "PUT" : "POST", body: { name: f.name, name_bn: f.name_bn, subject_id: Number(f.subject_id) } });
        }}
      >
        <Select label="Subject" name="subject_id" defaultValue={t?.subject_id} error={fieldError(save.error, "subject_id")}>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Field label="Topic name" name="name" defaultValue={t?.name} error={fieldError(save.error, "name")} />
        <Field label="Topic name in Bangla" name="name_bn" defaultValue={t?.name_bn} error={fieldError(save.error, "name_bn")} />
        <FormError error={save.error} />
        <FormButtons busy={save.isPending} onCancel={onClose} />
      </form>
    </Dialog>
  );
}
