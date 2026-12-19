import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { env } from '../../config/env';
import type { ServiceError } from '../contracts';

export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 12000,
  headers: {
    Accept: 'application/json',
  },
  withCredentials: true,
});

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please review your input.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested record could not be found.',
  409: 'This action conflicts with the current record state.',
  422: 'Validation failed. Check the highlighted fields.',
  429: 'Too many requests. Please wait a moment and retry.',
  500: 'Server error occurred. Please try again shortly.',
  503: 'Backend service is temporarily unavailable.',
};

export function mapAxiosError(err: unknown): ServiceError {
  if (axios.isCancel(err)) {
    const cancelled = new Error('Request cancelled.') as ServiceError;
    cancelled.code = 'ERR_CANCELED';
    return cancelled;
  }
  const axErr = err as AxiosError<{ detail?: string; message?: string; errors?: Record<string, string> }>;
  if (!axErr.response) {
    const netErr = new Error(
      'Unable to reach the API server. Verify VITE_API_BASE_URL and backend availability.',
    ) as ServiceError;
    netErr.code = 'NETWORK_ERROR';
    return netErr;
  }
  const status = axErr.response.status;
  const serverMessage =
    (typeof axErr.response.data?.detail === 'string' && axErr.response.data.detail) ||
    axErr.response.data?.message;
  const mapped = new Error(serverMessage || STATUS_MESSAGES[status] || 'Unexpected API error.') as ServiceError;
  mapped.status = status;
  mapped.code = `HTTP_${status}`;
  mapped.fieldErrors = axErr.response.data?.errors;
  return mapped;
}

export async function apiRequest<T>(
  config: AxiosRequestConfig & { idempotencyKey?: string },
): Promise<T> {
  try {
    const headers: Record<string, string> = { ...(config.headers as Record<string, string>) };
    if (config.idempotencyKey) {
      headers['Idempotency-Key'] = config.idempotencyKey;
    }
    const response = await httpClient.request<T>({ ...config, headers });
    return response.data;
  } catch (error) {
    // IMPORTANT: Never silently fall back to mock data when REST fails.
    throw mapAxiosError(error);
  }
}

/** Centralized provisional FastAPI endpoint map (pending backend team confirmation). */
export const ENDPOINTS = {
  authMe: '/auth/me',
  authLogin: '/auth/login',
  authLogout: '/auth/logout',
  registrations: '/registrations',
  registrationDecisions: (id: string) => `/registrations/${encodeURIComponent(id)}/decisions`,
  profiles: '/profiles',
  profileAssign: (id: string) => `/profiles/${encodeURIComponent(id)}/assignment`,
  blocks: '/blocks',
  households: '/households',
  householdVerify: (id: string) => `/households/${encodeURIComponent(id)}/verification`,
  auditEvents: '/audit-events',
  policy: '/governance/policy',
  issues: '/issues',
  issueById: (id: string) => `/issues/${encodeURIComponent(id)}`,
  issueConfirmations: (id: string) => `/issues/${encodeURIComponent(id)}/confirmations`,
  issueTriage: (id: string) => `/issues/${encodeURIComponent(id)}/triage`,
  issueVotes: (id: string) => `/issues/${encodeURIComponent(id)}/votes`,
  issueDecisions: (id: string) => `/issues/${encodeURIComponent(id)}/decisions`,
  issueApprovals: (id: string) => `/issues/${encodeURIComponent(id)}/approvals`,
  projects: '/projects',
  projectById: (id: string) => `/projects/${encodeURIComponent(id)}`,
  projectLedger: (id: string) => `/projects/${encodeURIComponent(id)}/ledger`,
  projectPledges: (id: string) => `/projects/${encodeURIComponent(id)}/pledges`,
  projectReceipts: (id: string) => `/projects/${encodeURIComponent(id)}/receipts`,
  projectBids: (id: string) => `/projects/${encodeURIComponent(id)}/bids`,
  projectVendorSelection: (id: string) => `/projects/${encodeURIComponent(id)}/vendor-selection`,
  projectStart: (id: string) => `/projects/${encodeURIComponent(id)}/start`,
  projectComplete: (id: string) => `/projects/${encodeURIComponent(id)}/complete`,
  projectMilestones: (id: string) => `/projects/${encodeURIComponent(id)}/milestones`,
  milestoneEvidence: (id: string) => `/milestones/${encodeURIComponent(id)}/evidence`,
  milestoneReviews: (id: string) => `/milestones/${encodeURIComponent(id)}/reviews`,
  milestoneReleaseApprovals: (id: string) => `/milestones/${encodeURIComponent(id)}/release-approvals`,
  milestoneSettlements: (id: string) => `/milestones/${encodeURIComponent(id)}/settlements`,
  evidencePrivacyReview: (id: string) => `/evidence/${encodeURIComponent(id)}/privacy-review`,
  disputes: '/disputes',
  projectDisputes: (id: string) => `/projects/${encodeURIComponent(id)}/disputes`,
  disputeRoute: (id: string) => `/disputes/${encodeURIComponent(id)}/route`,
  disputeResolve: (id: string) => `/disputes/${encodeURIComponent(id)}/resolve`,
  projectUtilities: (id: string) => `/projects/${encodeURIComponent(id)}/utility-checks`,
  projectUtilityProceed: (id: string) => `/projects/${encodeURIComponent(id)}/utility-proceed`,
  publicTransparency: '/public/transparency',
  publicProject: (id: string) => `/public/projects/${encodeURIComponent(id)}`,
} as const;
