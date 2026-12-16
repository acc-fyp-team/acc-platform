import { USE_MOCK } from '../config/env';
import { request } from './client';
import { mockLogin, mockPermissions } from './mock';
import { ApiError, type LoginRequest, type LoginResponse, type Permission } from './types';

/**
 * POST /api/auth/login. If the first try times out (server was asleep),
 * try once more: by then the server is usually awake.
 */
export async function login(body: LoginRequest): Promise<LoginResponse> {
  if (USE_MOCK) return mockLogin(body);
  try {
    return await request<LoginResponse>('/api/auth/login', { method: 'POST', body, auth: false });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'timeout') {
      return request<LoginResponse>('/api/auth/login', { method: 'POST', body, auth: false });
    }
    throw e;
  }
}

export function getPermissions(userID: number): Promise<Permission[]> {
  if (USE_MOCK) return mockPermissions(userID);
  return request<Permission[]>(`/api/permissions/user/${userID}`);
}

/** GET /health -> { status: "ok" }. Open, no token. Used to wake the server early. */
export function health(): Promise<{ status: string }> {
  if (USE_MOCK) return Promise.resolve({ status: 'ok' });
  return request<{ status: string }>('/health', { auth: false });
}
