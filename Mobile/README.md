# ACC Platform — Mobile (React Native + Expo)

Part of the `acc-platform` monorepo. Stories: MS-01 (SCRUM-105 setup, mobile sign-in).

## Run

```bash
cd Mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone (same Wi-Fi as the laptop), or press `a` for the Android emulator.

## API address — one place only

Edit `src/config/env.ts`:

| Setting | Meaning |
|---|---|
| `API_BASE_URL` | Live API: `https://acc-fyp-api.onrender.com` (HTTPS, no port) |
| `USE_MOCK` | `false` = live API. `true` = fake responses, no server needed |
| `REQUEST_TIMEOUT_MS` | `90000`. The free server sleeps after 15 min and takes 50-60 s to wake |

API docs (try every endpoint in the browser): https://acc-fyp-api.onrender.com/scalar/v1

Only the administrator account exists for now. Other roles come with AA-02 in Sprint 2.
The app talks to the production database: name test records like "Mobile test 1" and do not delete existing records.

## Mock logins (USE_MOCK = true)

| Username | Password | Result |
|---|---|---|
| demo | demo123 | Success (Manager, Salaries/Billing hidden) |
| admin | admin123 | Success (Admin) |
| inactive | any | 403 inactive account |
| other | any | 401 wrong username or password |

## Structure

```
src/
  config/env.ts        API base URL, timeout, mock switch
  theme/               Colours, fonts, spacing (ACC Figma design system)
  api/client.ts        fetch wrapper: Bearer token, { message, code, field } errors,
                       any 401 on a request with a token -> sign out
  api/auth.ts          login (one retry on timeout), permissions, health
  api/tokenStorage.ts  token in expo-secure-store
  api/mock.ts          fake responses
  auth/AuthContext.tsx session state, permission check can(module, action)
  components/          Button, TextField
  screens/             LoginScreen (PID19), HomeScreen (placeholder)
```

## Rules followed (live API, checked 15 Dec 2026)

- Login by username; body `{ username, password, keepSignedIn }`.
- No refresh, ping or session_ended: the token lasts 12 h (30 days with keepSignedIn), and any 401 means sign in again.
- `GET /health` is called on app start to wake the server early.
- Screens are shown by permission (`module` + `View` + `isAllowed`), never by role name.
- Dates ISO 8601 UTC from the API, formatted on the client. Money is a plain number, Rs./Lac formatting on the client.
