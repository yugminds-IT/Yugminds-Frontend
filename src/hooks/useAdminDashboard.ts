/**
 * Admin dashboard data hooks - React Query based.
 *
 * Consolidates what page-new.tsx used to hand-roll with useState/useCallback
 * into cached, invalidatable queries — mirrors the student dashboard pattern
 * (see hooks/useStudentData.ts).
 */

import { useQuery } from "@tanstack/react-query";
import { adminApi, commonApi, setAuthToken } from "../lib/api";
import { getSession, getStoredUserId } from "../lib/session-utils";
import { queryKeys } from "../lib/query-keys";
// The type is owned by the panel component so both dashboards can share it.
import type { NeedsAttentionItem } from "../components/admin/NeedsAttentionPanel";

export type { NeedsAttentionItem };

async function ensureAccessToken(): Promise<string | null> {
  const { data } = await getSession();
  const token = data.session?.access_token ?? null;
  if (token) setAuthToken(token);
  return token;
}

export interface AdminDashboardStats {
  totalSchools: number;
  totalTeachers: number;
  totalStudents: number;
  activeCourses: number;
  pendingLeaves: number;
  pendingEmergencyLeaves?: number;
  systemHealth: number;
  avgAttendance: number;
  completionRate: number;
  activeUsers: number;
  pendingPasswordResets: number;
}

export interface MonthlyGrowthPoint {
  name: string;
  schools: number;
  teachers: number;
  students: number;
  courses: number;
}

export interface TeacherPerformance {
  excellent: number;
  good: number;
  average: number;
  needsImprovement: number;
}

export function useAdminName() {
  return useQuery({
    queryKey: ["adminName"],
    queryFn: async () => {
      const { data: sessionData } = await getSession();
      const userId = getStoredUserId();
      if (!userId) return sessionData.session?.user?.email ?? "";
      try {
        const { data } = await commonApi.profile.get({ userId });
        const profile = (data as { profile?: { full_name?: string; fullName?: string } })?.profile;
        return profile?.full_name ?? profile?.fullName ?? sessionData.session?.user?.email ?? "";
      } catch {
        return sessionData.session?.user?.email ?? "";
      }
    },
    staleTime: 5 * 60_000,
  });
}

/** Real stats + analytics combined (the fields the old page merged by hand). */
export function useAdminDashboardStats() {
  return useQuery({
    queryKey: queryKeys.admin.dashboardStats,
    queryFn: async (): Promise<{
      stats: AdminDashboardStats;
      monthlyGrowth: MonthlyGrowthPoint[];
      teacherPerformance: TeacherPerformance;
    }> => {
      await ensureAccessToken();

      let stats: AdminDashboardStats = {
        totalSchools: 0,
        totalTeachers: 0,
        totalStudents: 0,
        activeCourses: 0,
        pendingLeaves: 0,
        systemHealth: 0,
        avgAttendance: 0,
        completionRate: 0,
        activeUsers: 0,
        pendingPasswordResets: 0,
      };

      try {
        const { data } = await adminApi.dashboard.stats();
        const raw = (data as { stats?: Partial<AdminDashboardStats> })?.stats ?? (data as Partial<AdminDashboardStats>) ?? {};
        stats = {
          ...stats,
          totalSchools: raw.totalSchools ?? 0,
          totalTeachers: raw.totalTeachers ?? 0,
          totalStudents: raw.totalStudents ?? 0,
          activeCourses: raw.activeCourses ?? 0,
          pendingLeaves: raw.pendingLeaves ?? 0,
          pendingEmergencyLeaves: raw.pendingEmergencyLeaves ?? 0,
          activeUsers: (raw.totalTeachers ?? 0) + (raw.totalStudents ?? 0),
        };
      } catch (err) {
        // The headline numbers are the point of this page. If they fail, say so (the page shows a retry) instead of showing zeros.
        console.error("Error fetching admin stats:", err);
        throw err;
      }

      let monthlyGrowth: MonthlyGrowthPoint[] = [];
      let teacherPerformance: TeacherPerformance = { excellent: 0, good: 0, average: 0, needsImprovement: 0 };
      try {
        const { data: analyticsData } = await adminApi.dashboard.analytics();
        const body = analyticsData as {
          analytics?: { avgAttendance?: number; completionRate?: number; systemHealth?: number };
          monthlyGrowth?: MonthlyGrowthPoint[];
          teacherPerformance?: TeacherPerformance;
        };
        const analytics = body?.analytics ?? {};
        stats = {
          ...stats,
          avgAttendance: analytics.avgAttendance ?? 0,
          completionRate: analytics.completionRate ?? 0,
          systemHealth: analytics.systemHealth ?? 0,
        };
        monthlyGrowth = body?.monthlyGrowth ?? [];
        if (body?.teacherPerformance) teacherPerformance = body.teacherPerformance;
      } catch (err) {
        console.warn("Analytics data unavailable — trends will be empty:", err);
      }

      try {
        const { data } = await adminApi.passwordResetRequests.pendingCount();
        stats.pendingPasswordResets = (data as { count?: number })?.count ?? 0;
      } catch { /* non-critical */ }

      return { stats, monthlyGrowth, teacherPerformance };
    },
    staleTime: 60_000,
  });
}

export interface ReportStatusTeacher {
  id: number;
  name: string;
  email: string;
  schools: string[];
  /** "leave" = a working day under approved leave; "off" = not a working day (weekend, holiday, not assigned). */
  status: ReportDayStatus;
  month_reported: number;
  month_expected: number;
  /** One entry per day of the month so far, day 1 first. */
  register: ReportDayStatus[];
}
export type ReportDayStatus = "submitted" | "missing" | "leave" | "off";

export interface ReportSubmissionStatus {
  date: string;
  today: { submitted: number; missing: number; leave: number; off: number };
  month: { reported: number; expected: number };
  teachers: ReportStatusTeacher[];
}

export interface SchoolPulseRow {
  id: string;
  name: string;
  students: number;
  active: number;
  reports: number;
  quiet: boolean;
  next_closure: { date: string; name: string } | null;
}

/** Per-school activity over the last 7 days, quietest first. */
export function useSchoolPulse() {
  return useQuery({
    queryKey: queryKeys.admin.schoolPulse,
    queryFn: async (): Promise<{ students: number; active: number; quiet: number; schools: SchoolPulseRow[]; last_student_activity: string | null }> => {
      await ensureAccessToken();
      const { data } = await adminApi.dashboard.schoolPulse();
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

/** Today's teacher-report status and this month's tally, per teacher. */
export function useTeacherReportStatus() {
  return useQuery({
    queryKey: queryKeys.admin.reportStatus,
    queryFn: async (): Promise<ReportSubmissionStatus> => {
      await ensureAccessToken();
      const { data } = await adminApi.teacherReports.submissionStatus();
      return data;
    },
  });
}

/** Real, actionable counts only — no fabricated "activity" timestamps. */
export function useAdminNeedsAttention() {
  return useQuery({
    queryKey: queryKeys.admin.needsAttention,
    queryFn: async (): Promise<NeedsAttentionItem[]> => {
      await ensureAccessToken();

      const [leavesRes, passwordRes, contactRes, schoolsRes, alertsRes] = await Promise.allSettled([
        adminApi.dashboard.stats(),
        adminApi.passwordResetRequests.pendingCount(),
        adminApi.contactSubmissions.list({ status: "new", limit: 1 }),
        adminApi.schools.list({ limit: 500 }),
        adminApi.alerts(),
      ]);

      const items: NeedsAttentionItem[] = [];

      // Server-computed threshold alerts (failed sign-ins, failing admin ops,
      // stale password resets / contact submissions) — already in item shape.
      if (alertsRes.status === "fulfilled") {
        const serverAlerts = (alertsRes.value.data as { alerts?: NeedsAttentionItem[] })?.alerts;
        if (Array.isArray(serverAlerts)) items.push(...serverAlerts);
      }

      if (leavesRes.status === "fulfilled") {
        const raw = (leavesRes.value.data as { stats?: { pendingLeaves?: number; pendingEmergencyLeaves?: number } })?.stats;
        const pendingLeaves = raw?.pendingLeaves ?? 0;
        const emergencyLeaves = raw?.pendingEmergencyLeaves ?? 0;
        if (pendingLeaves > 0) {
          items.push({
            id: "leaves",
            label: `${pendingLeaves} pending leave request${pendingLeaves !== 1 ? "s" : ""}${emergencyLeaves ? ` (${emergencyLeaves} emergency)` : ""}`,
            count: pendingLeaves,
            // Leave review lives as a tab on Teachers Management, not its own route.
            href: "/lms/admin/teachers?tab=leaves",
            tone: "amber",
          });
        }
      }

      if (passwordRes.status === "fulfilled") {
        const count = (passwordRes.value.data as { count?: number })?.count ?? 0;
        if (count > 0) {
          items.push({
            id: "password-resets",
            label: `${count} password reset request${count !== 1 ? "s" : ""}`,
            count,
            href: "/lms/admin/password-reset-requests",
            tone: "red",
          });
        }
      }

      if (contactRes.status === "fulfilled") {
        const counts = (contactRes.value.data as { status_counts?: { new?: number } })?.status_counts;
        const count = counts?.new ?? 0;
        if (count > 0) {
          items.push({
            id: "contact-submissions",
            label: `${count} new contact submission${count !== 1 ? "s" : ""}`,
            count,
            href: "/lms/admin/contact-submissions",
            tone: "amber",
          });
        }
      }

      if (schoolsRes.status === "fulfilled") {
        // Same `{ data: { schools } }` envelope as useAdminQuickPreviews above.
        const d = schoolsRes.value.data as
          | { data?: { schools?: Record<string, unknown>[] }; schools?: Record<string, unknown>[] }
          | Record<string, unknown>[];
        const raw: Record<string, unknown>[] = Array.isArray(d) ? d : d?.data?.schools ?? d?.schools ?? [];
        const count = raw.filter((s) => s.isActive === false).length;
        if (count > 0) {
          items.push({
            id: "inactive-schools",
            label: `${count} inactive school${count !== 1 ? "s" : ""}`,
            count,
            href: "/lms/admin/schools",
            tone: "red",
          });
        }
      }

      return items;
    },
    staleTime: 60_000,
  });
}
