/**
 * Admin API - full admin module including dashboard, schools, teachers, courses,
 * reports, settings, certificates, notifications, analytics, etc.
 */

import { apiClient } from './axios';
import { withParams } from './utils';

const ADMIN = '/admin';

export const adminApi = {
  /** Dashboard & stats */
  dashboard: {
    stats: () => apiClient.get(`${ADMIN}/stats`),
    schoolPulse: () => apiClient.get(`${ADMIN}/school-pulse`),
    analytics: (params?: { from?: string; to?: string; force?: boolean }) =>
      apiClient.get(withParams(`${ADMIN}/analytics`, params)),
    assignmentAnalytics: () => apiClient.get(`${ADMIN}/assignment-analytics`),
    examAnalytics: (params?: { school_id?: string }) =>
      apiClient.get(withParams(`${ADMIN}/exam-analytics`, params)),
    assignmentReport: (assignmentId: string) =>
      apiClient.get(`${ADMIN}/assignments/${assignmentId}/report-data`),
    refreshViews: () => apiClient.post(`${ADMIN}/refresh-dashboard-views`),
    /** Live traffic since the server started, optionally for one role and/or school. */
    monitoring: (params?: { role?: string; school_id?: string }) =>
      apiClient.get(withParams(`${ADMIN}/monitoring-dashboard`, params)),
    /** Hourly totals kept in the database (7 days). */
    monitoringHistory: (params: { hours?: number; role?: string; school_id?: string }) =>
      apiClient.get(withParams(`${ADMIN}/monitoring-history`, params)),
    materializedViewStats: () => apiClient.get(`${ADMIN}/materialized-view-stats`),
  },

  /** Schools */
  schools: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/schools`, params)),
    get: (id: string) => apiClient.get(`${ADMIN}/schools/${id}`),
    create: (data: Record<string, unknown>) => apiClient.post(`${ADMIN}/schools`, data),
    update: (id: string, data: Record<string, unknown>) =>
      apiClient.put(`${ADMIN}/schools`, { ...data, id }),
    delete: (id: string) => apiClient.delete(`${ADMIN}/schools/${id}`),
    initAcademicStructure: (id: string) =>
      apiClient.post(`${ADMIN}/schools/${id}/init-academic-structure`, {}),
    getTeacherAssignments: (id: string) =>
      apiClient.get(`${ADMIN}/schools/${id}/teacher-assignments`),
  },

  /** Teachers */
  teachers: {
    list: (params?: { school_id?: string; limit?: number; page?: number; search?: string; sort?: string; order?: string }) =>
      apiClient.get(withParams(`${ADMIN}/teachers`, params)),
    get: (id: string) => apiClient.get(`${ADMIN}/teachers/${id}`),
    create: (data: Record<string, unknown>) => apiClient.post(`${ADMIN}/teachers`, data),
    update: (id: string, data: Record<string, unknown>) =>
      apiClient.put(`${ADMIN}/teachers/${id}`, data),
    delete: (id: string) => apiClient.delete(`${ADMIN}/teachers/${id}`),
    bulk: (data: { action: 'activate' | 'deactivate' | 'delete'; teacher_ids: Array<number | string> }) =>
      apiClient.post(`${ADMIN}/teachers/bulk`, data),
    /** Dated working-days entries for one teacher+school, oldest first. */
    workingDaysHistory: (id: string, schoolId: string) =>
      apiClient.get(withParams(`${ADMIN}/teachers/${id}/working-days-history`, { school_id: schoolId })),
  },

  /** School admins */
  schoolAdmins: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/school-admins`, params)),
    create: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/school-admins`, data),
    update: (data: Record<string, unknown>) =>
      apiClient.put(`${ADMIN}/school-admins`, data),
    delete: (id: string) =>
      apiClient.delete(`${ADMIN}/school-admins`, { params: { id }, data: { id } }),
  },

  /** Courses */
  courses: {
    list: (params?: { limit?: number }) => apiClient.get(withParams(`${ADMIN}/courses`, params)),
    get: (courseId: string) => apiClient.get(`${ADMIN}/courses/${courseId}`),
    create: (data: Record<string, unknown>) => apiClient.post(`${ADMIN}/courses`, data),
    update: (courseId: string, data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/courses/${courseId}`, data),
    delete: (courseId: string) => apiClient.delete(`${ADMIN}/courses/${courseId}`),
    getChapters: (courseId: string) => apiClient.get(`${ADMIN}/courses/${courseId}/chapters`),
    addChapter: (courseId: string, data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/courses/${courseId}/chapters`, data),
    getVersions: (courseId: string) => apiClient.get(`${ADMIN}/courses/${courseId}/versions`),
    revertVersion: (courseId: string, data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/courses/${courseId}/versions`, data),
    publish: (courseId: string, data?: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/courses/${courseId}/publish`, data ?? {}),
    duplicate: (courseId: string) =>
      apiClient.post(`${ADMIN}/courses/${courseId}/duplicate`, {}),
    setAccess: (courseId: string, data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/courses/${courseId}/access`, data),
  },

  /** Students */
  students: {
    list: (params?: { school_id?: string; limit?: number; page?: number; search?: string; grade?: string; section?: string; sort?: string; order?: string }) =>
      apiClient.get(withParams(`${ADMIN}/students`, params)),
    create: (data: Record<string, unknown>) => apiClient.post(`${ADMIN}/students`, data),
    delete: (studentId: string) => apiClient.delete(`${ADMIN}/students/${studentId}`),
    update: (studentId: string, data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/students/${studentId}`, data),
    enroll: (studentId: string) =>
      apiClient.post(`${ADMIN}/students/${studentId}/enroll`, {}),
    bulk: (data: {
      action: 'move' | 'enroll' | 'delete' | 'reset_password';
      student_ids: Array<number | string>;
      school_id?: string;
      grade?: string;
      section?: string;
    }) => apiClient.post(`${ADMIN}/students/bulk`, data, { timeout: 120000 }),
    deleteByClass: (data: {
      school_id: string;
      whole_school?: boolean;
      classes?: Array<{ grade: string | null; section: string | null }>;
      dry_run?: boolean;
    }) => apiClient.post(`${ADMIN}/students/delete-by-class`, data, { timeout: 120000 }),
    bulkImport: (data: { school_id: string; students: Record<string, unknown>[]; dry_run?: boolean; email_domain?: string }) =>
      apiClient.post(`${ADMIN}/students/bulk-import`, data, { timeout: 120000 }),
    syncEnrollments: (params?: { school_id?: string }) =>
      apiClient.post(withParams(`${ADMIN}/students/sync-enrollments`, params), {}, {
        // Bulk enrollment across thousands of students can exceed the default 30s.
        timeout: 120000,
      }),
  },

  /** Reports */
  reports: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/reports`, params)),
    /** Download report as PDF blob; returns axios response (response.data is Blob) */
    download: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/reports`, params), { responseType: 'blob' }),
  },
  teacherReports: {
    list: (params?: { school_id?: string; teacher_id?: string; grade?: string; date?: string; from?: string; to?: string; search?: string; limit?: number; status?: string }) =>
      apiClient.get(withParams(`${ADMIN}/teacher-reports`, params)),
    update: (body: { id: string; status?: string; admin_notes?: string }) =>
      apiClient.patch(`${ADMIN}/teacher-reports`, body),
    bulkUpdate: (body: { ids: string[]; status: 'approved' | 'rejected' }) =>
      apiClient.patch(`${ADMIN}/teacher-reports/bulk`, body),
    cleanupOrphaned: () =>
      apiClient.post(`${ADMIN}/teacher-reports/cleanup-orphaned`, {}),
    submissionStatus: () => apiClient.get(`${ADMIN}/teacher-reports/submission-status`),
  },
  teacherAttendance: {
    list: (params?: { school_id?: string; from?: string; to?: string; teacherId?: string }) =>
      apiClient.get(withParams(`${ADMIN}/teacher-attendance`, params)),
    monthly: (params?: { school_id?: string; month?: string }) =>
      apiClient.get(withParams(`${ADMIN}/teacher-attendance/monthly`, params)),
    markMissing: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/teacher-attendance/mark-missing`, data),
  },

  /** Platform calendar — holidays, breaks, half-days, compensatory work days (admin-only). */
  calendar: {
    list: (params?: { school_id?: string; year?: string; month?: string; academic_year?: string; type?: string }) =>
      apiClient.get(withParams(`${ADMIN}/calendar`, params)),
    create: (data: {
      school_id?: string;
      apply_to_all_schools?: boolean;
      date: string;
      end_date?: string;
      name: string;
      type: string;
      academic_year?: string;
      description?: string;
    }) => apiClient.post(`${ADMIN}/calendar`, data),
    markToday: (data: {
      school_id?: string;
      apply_to_all_schools?: boolean;
      name: string;
      type?: string;
      description?: string;
    }) => apiClient.post(`${ADMIN}/calendar/mark-today`, data),
    update: (id: string, data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/calendar/${id}`, data),
    delete: (id: string) => apiClient.delete(`${ADMIN}/calendar/${id}`),
    deleteBatch: (batchId: string) => apiClient.delete(`${ADMIN}/calendar/batch/${batchId}`),
    /** Per school: which weekdays (0=Sun..6=Sat) at least one teacher works there. */
    activeWeekdays: (params?: { date?: string }) =>
      apiClient.get(withParams(`${ADMIN}/calendar/active-weekdays`, params)),
    /** Who an entry affects: its schools, and the teachers with classes on those dates. */
    impact: (entryIds: string[]) =>
      apiClient.get(withParams(`${ADMIN}/calendar/impact`, { entry_ids: entryIds.join(',') })),
    /** Per school: exact working-day dates in a given month (day-by-day, history-resolved). */
    activeDates: (params: { year: string; month: string }) =>
      apiClient.get(withParams(`${ADMIN}/calendar/active-dates`, params)),
  },

  /** Student progress */
  studentProgress: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/student-progress`, params)),
  },

  /** Account creation */
  createAccount: (data: Record<string, unknown>) =>
    apiClient.post(`${ADMIN}/create-account`, data),

  /** Profile */
  profile: {
    get: (userId?: string) =>
      apiClient.get(withParams(`${ADMIN}/profile`, userId ? { user_id: userId } : undefined)),
    update: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/profile`, data),
  },

  /** Settings */
  settings: {
    get: () => apiClient.get(`${ADMIN}/settings`),
    update: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/settings`, data),
    patch: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/settings`, data),
    export: () => apiClient.get(`${ADMIN}/settings/export`),
    /** POST export and return blob for file download */
    exportBlob: () =>
      apiClient.post(`${ADMIN}/settings/export`, {}, { responseType: 'blob' }),
    backup: () => apiClient.post(`${ADMIN}/settings/backup`),
    cleanup: () => apiClient.post(`${ADMIN}/settings/cleanup`),
    notifications: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/settings/notifications`, data),
  },

  /** Security & MFA */
  security: {
    get: () => apiClient.get(`${ADMIN}/security`),
    mfa: {
      enroll: (data: Record<string, unknown>) =>
        apiClient.post(`${ADMIN}/security/mfa`, data),
      verify: (data: Record<string, unknown>) =>
        apiClient.post(`${ADMIN}/security/mfa`, data),
      unenroll: (factorId: string) =>
        apiClient.delete(`${ADMIN}/security/mfa`, { params: { factorId } }),
    },
  },

  /** Notifications */
  notifications: {
    list: (params?: { limit?: number; offset?: number; mode?: string; search?: string; status?: string }) =>
      apiClient.get(withParams(`${ADMIN}/notifications`, params)),
    create: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/notifications`, data),
    recipients: () => apiClient.get(`${ADMIN}/notifications/recipients`),
  },

  /** Password reset requests */
  passwordResetRequests: {
    pendingCount: () => apiClient.get(`${ADMIN}/password-reset-requests/pending-count`),
    list: (params?: { status?: string; limit?: number; offset?: number; search?: string }) =>
      apiClient.get(withParams(`${ADMIN}/password-reset-requests`, params)),
    get: (id: string) => apiClient.get(withParams(`${ADMIN}/password-reset-requests`, { id })),
    update: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/password-reset-requests`, data),
    delete: (id: string) => apiClient.delete(withParams(`${ADMIN}/password-reset-requests`, { id })),
  },

  /** Certificates */
  certificates: {
    list: (params?: {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      school_id?: string;
      grade?: string;
      section?: string;
    }) =>
      apiClient.get(withParams(`${ADMIN}/certificates`, params as Record<string, string | number | undefined>)),
    regenerate: (id: string) =>
      apiClient.post(`${ADMIN}/certificates/${id}/regenerate`, {}),
    regenerateAll: () =>
      apiClient.post(`${ADMIN}/certificates/regenerate-all`, {}, { timeout: 300_000 }),
    download: (id: string) =>
      apiClient.get(`${ADMIN}/certificates/${id}/download`, { responseType: "blob" }),
    revoke: (id: string, reason?: string) =>
      apiClient.delete(withParams(`${ADMIN}/certificates/${id}`, { reason })),
    bulkRevoke: (ids: string[], reason?: string) =>
      apiClient.post(`${ADMIN}/certificates/bulk-revoke`, { ids, reason }),
    verify: (ids: string[]) =>
      apiClient.post(`${ADMIN}/certificates/verify`, { ids }),
    generateAllEligible: () =>
      apiClient.post(`${ADMIN}/certificates/generate-all-eligible`, {}, { timeout: 300_000 }),
    batchGenerate: (data: { course_ids?: string[]; student_ids?: number[]; dry_run?: boolean } | Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/certificates/batch-generate`, data, { timeout: 300_000 }),
    getTemplate: () =>
      apiClient.get(`${ADMIN}/certificate-template`),
    saveTemplate: (template: string) =>
      apiClient.post(`${ADMIN}/certificate-template`, { template }),
    deleteTemplate: () =>
      apiClient.delete(`${ADMIN}/certificate-template`),
  },

  /** Community page CMS */
  community: {
    getConfig: () => apiClient.get(`${ADMIN}/community/config`),
    updateConfig: (formData: FormData) =>
      apiClient.put(`${ADMIN}/community/config`, formData),
    listItems: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/community/items`, params)),
    getItem: (id: string) => apiClient.get(`${ADMIN}/community/items/${id}`),
    createItem: (formData: FormData) =>
      apiClient.post(`${ADMIN}/community/items`, formData),
    updateItem: (id: string, formData: FormData) =>
      apiClient.put(`${ADMIN}/community/items/${id}`, formData),
    deleteItem: (id: string) =>
      apiClient.delete(`${ADMIN}/community/items/${id}`),
    getVersions: (id: string) =>
      apiClient.get(`${ADMIN}/community/items/${id}/versions`),
    revert: (id: string, data?: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/community/items/${id}/revert`, data),
  },

  /** Logos */
  logos: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/logos`, params)),
    get: (id: string) => apiClient.get(`${ADMIN}/logos/${id}`),
    create: (formData: FormData) =>
      apiClient.post(`${ADMIN}/logos`, formData),
    update: (id: string, formData: FormData) =>
      apiClient.put(`${ADMIN}/logos/${id}`, formData),
    delete: (id: string, hard?: boolean) =>
      apiClient.delete(
        withParams(`${ADMIN}/logos/${id}`, hard != null ? { hard } : undefined)
      ),
  },

  /** Joining codes */
  joiningCodes: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/joining-codes`, params)),
    create: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/joining-codes`, data),
    update: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/joining-codes`, data),
    delete: (id: string) =>
      apiClient.delete(`${ADMIN}/joining-codes/${id}`),
  },

  /** RoboCoders Studio offline activation licenses (per school, per system) */
  licenses: {
    list: (params?: { schoolId?: string; status?: string; search?: string }) =>
      apiClient.get(withParams(`${ADMIN}/licenses`, params)),
    generate: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/licenses`, data),
    import: (data: Record<string, unknown>) =>
      apiClient.post(`${ADMIN}/licenses/import`, data),
    update: (id: string, data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/licenses/${id}`, data),
    delete: (id: string) => apiClient.delete(`${ADMIN}/licenses/${id}`),
    decode: (activationKey: string) =>
      apiClient.post(`${ADMIN}/licenses/decode`, { activationKey }),
  },

  /** Leaves */
  leaves: {
    list: (params?: { school_id?: string }) =>
      apiClient.get(withParams(`${ADMIN}/leaves`, params)),
    update: (data: Record<string, unknown>) => apiClient.put(`${ADMIN}/leaves`, data),
    /** Emergency leave filed on behalf of a teacher (admin = approval stage 2). */
    createEmergency: (data: { teacher_id: number | string; school_id: string; start_date: string; end_date: string; reason: string }) =>
      apiClient.post(`${ADMIN}/leaves`, data),
  },

  /** Upload */
  upload: (formData: FormData) => {
    return apiClient.post(`${ADMIN}/upload`, formData, {
      // Don't force Content-Type: axios will set proper multipart headers+boundary for FormData.
    });
  },

  /** Cache & maintenance */
  cache: {
    status: () => apiClient.get('/cache/status'),
    monitor: () => apiClient.get(`${ADMIN}/cache-monitor`),
    warm: () => apiClient.post(`${ADMIN}/warm-cache`),
  },
  restoreAllData: () => apiClient.post(`${ADMIN}/restore-all-data`),

  /** Audit logs */
  auditLogs: {
    list: (params?: {
      page?: number;
      limit?: number;
      actorEmail?: string;
      actorId?: string;
      actorRole?: string;
      schoolId?: string;
      attention?: string;
      entityType?: string;
      method?: string;
      search?: string;
      from?: string;
      to?: string;
    }) =>
      apiClient.get(withParams(`${ADMIN}/audit-logs`, params as Record<string, string | number | undefined>)),
    /** Who is behind the failed attempts and deletions, per role and per person. */
    summary: (params?: Record<string, string | undefined>) =>
      apiClient.get(withParams(`${ADMIN}/audit-logs/summary`, params)),
    entityTypes: () => apiClient.get(`${ADMIN}/audit-logs/entity-types`),
    exportCsv: (params?: {
      actorEmail?: string;
      actorId?: string;
      actorRole?: string;
      schoolId?: string;
      attention?: string;
      entityType?: string;
      method?: string;
      search?: string;
      from?: string;
      to?: string;
    }) =>
      apiClient.get(
        withParams(`${ADMIN}/audit-logs/export`, params as Record<string, string | number | undefined>),
        { responseType: 'blob' },
      ),
  },

  /** Global entity search (command palette) */
  search: (q: string) =>
    apiClient.get(withParams(`${ADMIN}/search`, { q })),

  /** Impersonation ("view as user") */
  impersonation: {
    start: (userId: number) =>
      apiClient.post(`${ADMIN}/impersonate`, { user_id: userId }),
  },

  /** Trash (soft-deleted records) */
  trash: {
    list: () => apiClient.get(`${ADMIN}/trash`),
    restore: (entityType: string, id: string) =>
      apiClient.post(`${ADMIN}/trash/restore`, { entity_type: entityType, id }),
    purge: (entityType: string, id: string) =>
      apiClient.delete(withParams(`${ADMIN}/trash`, { entity_type: entityType, id })),
  },

  /** System controls (maintenance mode, feature flags, announcements) */
  systemControls: {
    get: () => apiClient.get(`${ADMIN}/system-controls`),
    update: (data: Record<string, unknown>) =>
      apiClient.patch(`${ADMIN}/system-controls`, data),
  },

  /** Monitoring alerts (threshold breaches for needs-attention) */
  alerts: () => apiClient.get(`${ADMIN}/alerts`),

  /** Saved table views */
  savedViews: {
    list: (tableKey: string) =>
      apiClient.get(withParams(`${ADMIN}/saved-views`, { table_key: tableKey })),
    create: (data: { table_key: string; name: string; state: Record<string, unknown>; is_default?: boolean }) =>
      apiClient.post(`${ADMIN}/saved-views`, data),
    delete: (id: string) => apiClient.delete(`${ADMIN}/saved-views/${id}`),
  },

  /** Careers: trainer applications */
  careers: {
    list: (params?: { stage?: string; page?: number; limit?: number; search?: string; opening?: string; city?: string; sort?: string }) =>
      apiClient.get(withParams(`${ADMIN}/careers`, params as Record<string, string | number | undefined>)),
    get: (id: string) => apiClient.get(`${ADMIN}/careers/${id}`),
    update: (id: string, data: { stage?: string; rating?: number | null; note?: string; notify?: boolean; message?: string }) =>
      apiClient.patch(`${ADMIN}/careers/${id}`, data),
    previewEmail: (id: string, data: { stage: string; message?: string }) =>
      apiClient.post<{ subject: string; html: string; to: string }>(`${ADMIN}/careers/${id}/preview-email`, data),
    resendEmail: (id: string, data: { message?: string }) => apiClient.post(`${ADMIN}/careers/${id}/resend-email`, data),
    resume: (id: string) => apiClient.get(`${ADMIN}/careers/${id}/resume`, { responseType: "blob" }),
    delete: (id: string) => apiClient.delete(`${ADMIN}/careers/${id}`),
    purge: (id: string) => apiClient.delete(`${ADMIN}/careers/${id}/purge`),
    openings: {
      list: () => apiClient.get(`${ADMIN}/job-openings`),
      formMeta: () => apiClient.get(`${ADMIN}/job-openings/form-meta`),
      create: (data: Record<string, unknown>) => apiClient.post(`${ADMIN}/job-openings`, data),
      update: (id: string, data: Record<string, unknown>) => apiClient.patch(`${ADMIN}/job-openings/${id}`, data),
      delete: (id: string) => apiClient.delete(`${ADMIN}/job-openings/${id}`),
    },
  },

  /** Contact Submissions */
  contactSubmissions: {
    list: (params?: { status?: string; page?: number; limit?: number; search?: string }) =>
      apiClient.get(withParams(`${ADMIN}/contact-submissions`, params as Record<string, string | number | undefined>)),
    update: (id: string, data: { status?: string; admin_notes?: string }) =>
      apiClient.patch(`${ADMIN}/contact-submissions/${id}`, data),
    delete: (id: string) =>
      apiClient.delete(`${ADMIN}/contact-submissions/${id}`),
    restore: (id: string) =>
      apiClient.post(`${ADMIN}/contact-submissions/${id}/restore`),
    purge: (id: string) =>
      apiClient.delete(`${ADMIN}/contact-submissions/${id}/purge`),
    /** One action for many messages (up to 200). */
    bulk: (action: "new" | "read" | "replied" | "archived" | "delete" | "restore" | "purge", ids: string[]) =>
      apiClient.post(`${ADMIN}/contact-submissions/bulk`, { action, ids }),
  },
};
