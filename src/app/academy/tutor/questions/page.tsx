"use client";

import { academy } from "@/lib/academy/api";
import { DashboardPage } from "@/components/academy/ui";
import { QuestionsInbox } from "@/components/academy/QuestionsInbox";

export default function TutorQuestionsPage() {
  return (
    <DashboardPage title="Questions" subtitle="Learners in your courses ask under a lesson. Your answer appears right below their question.">
      <QuestionsInbox load={academy.tutor.questions} answer={academy.tutor.answer} learnerHref={(id) => `/academy/tutor/learners/${id}`} />
    </DashboardPage>
  );
}
