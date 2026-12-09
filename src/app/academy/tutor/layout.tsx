"use client";

import { BookOpen, CalendarRange, LayoutDashboard, MessageCircleQuestion, Settings, UserRound, Users, Video } from "lucide-react";
import { AcademyShell, type NavItem } from "@/components/academy/AcademyShell";

const ITEMS: NavItem[] = [
  { href: "/academy/tutor", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/academy/tutor/classes", label: "My classes", icon: Video },
  { href: "/academy/tutor/schedule", label: "Hours & time off", icon: CalendarRange },
  { href: "/academy/tutor/courses", label: "My courses", icon: BookOpen },
  { href: "/academy/tutor/learners", label: "Learners", icon: Users },
  { href: "/academy/tutor/questions", label: "Questions", icon: MessageCircleQuestion },
  { href: "/academy/tutor/profile", label: "Public profile", icon: UserRound },
  { href: "/academy/tutor/settings", label: "Settings", icon: Settings },
];

export default function TutorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AcademyShell role="TUTOR" label="Tutor" items={ITEMS}>
      {children}
    </AcademyShell>
  );
}
