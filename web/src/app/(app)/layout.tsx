import { LearnerShell } from "@/components/shell";

// All pages in this folder show the learner navigation and need a login.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <LearnerShell>{children}</LearnerShell>;
}
