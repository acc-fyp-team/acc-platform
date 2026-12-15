// Fake responses so screens can be built without the server.
// Turn on with USE_MOCK = true in src/config/env.ts.
//
// Test usernames:
//   demo      / demo123  -> success (Manager)
//   admin     / admin123 -> success (Admin)
//   inactive             -> 403 inactive account
//   anything else        -> 401 wrong username or password
// (No 429 here: the live API has no rate limiting yet, that is AA-05.)

import { ApiError, type LoginRequest, type LoginResponse, type Permission } from './types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const USERS: Record<string, { password: string; user: LoginResponse }> = {
  demo: {
    password: 'demo123',
    user: {
      token: 'mock-token-demo',
      userID: 3,
      username: 'demo',
      fullName: 'Rehan Ishaque',
      role: 'Manager',
      profilePicture: null,
    },
  },
  admin: {
    password: 'admin123',
    user: {
      token: 'mock-token-admin',
      userID: 1,
      username: 'admin',
      fullName: 'Hamid Idrees',
      role: 'Admin',
      profilePicture: null,
    },
  },
};

export async function mockLogin(body: LoginRequest): Promise<LoginResponse> {
  await wait(700);
  const name = body.username.trim().toLowerCase();
  if (!name || !body.password) throw new ApiError(400, { message: 'Enter your username and password.' });
  if (name === 'inactive') throw new ApiError(403, { message: 'This account is inactive.' });
  const entry = USERS[name];
  if (!entry || entry.password !== body.password) {
    throw new ApiError(401, { message: 'Invalid username or password.' });
  }
  return entry.user;
}

const ALL_MODULES = ['Projects', 'Clients', 'Employees', 'Materials', 'Attendance', 'Salaries', 'Billing', 'Verification'];

export async function mockPermissions(userID: number): Promise<Permission[]> {
  await wait(300);
  // Manager (id 3): no Salaries / Billing view, to show permission-based hiding.
  const hidden = userID === 3 ? ['Salaries', 'Billing'] : [];
  return ALL_MODULES.map((module) => ({
    module,
    action: 'View' as const,
    isAllowed: !hidden.includes(module),
    requiresApproval: false,
  }));
}
