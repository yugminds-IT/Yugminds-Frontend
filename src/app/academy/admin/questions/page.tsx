"use client";

import { academy } from "@/lib/academy/api";
import { DashboardPage } from "@/components/academy/ui";
import { QuestionsInbox } from "@/components/academy/QuestionsInbox";

export default function AdminQuestionsPage() {
  return (
    <DashboardPage title="Lesson questions" subtitle="Every course. Assigned tutors answer their own courses; answer here when a course has no tutor.">
      <QuestionsInbox load={academy.admin.questions} answer={academy.admin.answer} learnerHref={(id) => `/academy/admin/learners/${id}`} />
    </DashboardPage>
  );
}
