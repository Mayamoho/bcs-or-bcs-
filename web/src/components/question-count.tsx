"use client";
import { useText } from "@/lib/i18n";
import { Select } from "./ui";

/** Keep the displayed length and request identical even as the available pool changes. */
export function QuestionCount({ value, onChange, max, min = 1, label }: {
  value: number; onChange: (value: number) => void; max: number; min?: number; label?: string;
}) {
  const { t, n } = useText();
  return (
    <Select label={label ?? t("quizCount")} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {Array.from({ length: max - min + 1 }, (_, i) => <option key={i} value={i + min}>{n(i + min)}</option>)}
    </Select>
  );
}
