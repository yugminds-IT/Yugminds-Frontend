/**
 * Common API - auth, profile, role, notifications, contact, shared endpoints
 */

import { apiClient } from './axios';
import { withParams } from './utils';

export const commonApi = {
  /** Get user role (used after login) - calls backend GET /get-role */
  getRole: (userId: string) =>
    apiClient.get(withParams('/get-role', { userId })),

  /** Profile (generic) */
  profile: {
    get: (params?: { userId?: string }) =>
      apiClient.get(withParams('/profile', params)),
    update: (data: Record<string, unknown>) => apiClient.patch('/profile', data),
  },

  /** Auth activity */
  auth: {
    activity: {
      get: (params?: { user_id?: string; limit?: number }) =>
        apiClient.get(withParams('/auth/activity', params)),
      post: (data: Record<string, unknown>) =>
        apiClient.post('/auth/activity', data),
    },
    passwordResetRequest: (data: Record<string, unknown>) =>
      apiClient.post('/auth/password-reset-request', data),
  },

  /** Notifications (user-level) */
  notifications: {
    user: {
      get: () => apiClient.get('/notifications/user'),
      getUnreadCount: (params?: { user_id?: string }) =>
        apiClient.get(withParams('/notifications/unread-count', params)),
      update: (data: Record<string, unknown>) =>
        apiClient.patch('/notifications/user', data),
      /** Mark many read / unread, or delete them (max 200 ids per call). */
      bulk: (data: { ids: string[]; action: 'read' | 'unread' | 'delete' }) =>
        apiClient.patch('/notifications/user/bulk', data),
    },
    reply: (params: { notification_id: string }) =>
      apiClient.get(withParams('/notifications/reply', params)),
    createReply: (data: { notification_id: string; reply_text: string }) =>
      apiClient.post('/notifications/reply', data),
  },

  /** Contact form */
  contact: (data: Record<string, unknown>) =>
    apiClient.post('/contact', data),

  /** Careers: apply for a role (multipart: `data` JSON + `resume` file) */
  careers: {
    openings: () => apiClient.get('/careers/openings'),
    opening: (slug: string) => apiClient.get(`/careers/openings/${slug}`),
    status: (ref: string, email: string) => apiClient.post('/careers/status', { ref, email }),
    withdraw: (ref: string, email: string) => apiClient.post('/careers/withdraw', { ref, email }),
    apply: (slug: string, form: FormData) =>
      apiClient.post(`/careers/openings/${slug}/apply`, form),
  },

  /** Call-back request from the YugMinds site assistant */
  callback: (data: { name: string; phone: string; topic: string; details?: string; source?: 'yugminds' | 'robocoders' }) =>
    apiClient.post('/contact/callback', data),

  /** Public logos */
  logos: {
    list: () => apiClient.get('/api/logos'),
  },

  /** Community page (public) */
  community: {
    get: () => apiClient.get('/community'),
  },

  /** Validate joining code */
  validateJoiningCode: (data: { code: string; studentData?: Record<string, unknown> }) =>
    apiClient.post('/validate-joining-code', data),

  /** Schools (public) */
  schools: {
    list: (params?: Record<string, string | number | undefined>) =>
      apiClient.get(withParams('/api/schools', params)),
  },

  /** Health check */
  health: () => apiClient.get('/health'),

  /** CSRF token */
  csrfToken: () => apiClient.get('/api/csrf-token'),

  /** Metrics (admin monitoring) */
  metrics: (params?: { recent?: number; t?: number }) =>
    apiClient.get(withParams('/metrics', params)),

  /** Public certificate verification (no auth required) */
  verifyCertificate: (shortId: string) =>
    apiClient.get(`/verify/${encodeURIComponent(shortId)}`),
};
