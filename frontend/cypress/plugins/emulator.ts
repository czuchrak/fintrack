/** Node-side helpers for the Firebase Auth emulator REST API (https://firebase.google.com/docs/emulator-suite). */

export const PROJECT_ID = "demo-fintrack";
const API_KEY = "demo-api-key";

/** Must match `E2E:AdminId` in backend/Fintrack.WebApi/appsettings.E2E.json. */
export const ADMIN = { uid: "e2e-admin", email: "admin@e2e.test", password: "Admin-Password-123" };

export interface TestUser {
  uid: string;
  email: string;
  password: string;
}

type OobRequestType = "VERIFY_EMAIL" | "PASSWORD_RESET";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${url} failed: ${res.status} ${text}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export function emulatorTasks(emulatorUrl: string) {
  const identity = `${emulatorUrl}/identitytoolkit.googleapis.com/v1`;
  const ownerHeaders = { Authorization: "Bearer owner", "Content-Type": "application/json" };

  const createUser = async (user: { uid?: string; email: string; password: string; emailVerified: boolean }) => {
    const { localId } = await call<{ localId: string }>(`${identity}/projects/${PROJECT_ID}/accounts`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ localId: user.uid, email: user.email, password: user.password, emailVerified: user.emailVerified }),
    });
    return localId;
  };

  return {
    async "auth:createUser"(user: { email: string; password: string; emailVerified: boolean }): Promise<string> {
      return createUser(user);
    },

    /** Creates the admin account (fixed uid), or resets its credentials if it already exists in the emulator. */
    async "auth:ensureAdmin"(): Promise<typeof ADMIN> {
      const { users } = await call<{ users?: unknown[] }>(`${identity}/projects/${PROJECT_ID}/accounts:lookup`, {
        method: "POST",
        headers: ownerHeaders,
        body: JSON.stringify({ localId: [ADMIN.uid] }),
      });
      if (!users?.length) await createUser({ ...ADMIN, emailVerified: true });
      else
        await call(`${identity}/projects/${PROJECT_ID}/accounts:update`, {
          method: "POST",
          headers: ownerHeaders,
          body: JSON.stringify({ localId: ADMIN.uid, email: ADMIN.email, password: ADMIN.password, emailVerified: true }),
        });
      return ADMIN;
    },

    /** Latest out-of-band code (e-mail verification / password reset) the emulator "sent" to the address. */
    async "auth:oobCode"({ email, requestType }: { email: string; requestType: OobRequestType }): Promise<string | null> {
      const { oobCodes } = await call<{ oobCodes: { email: string; requestType: string; oobCode: string }[] }>(
        `${emulatorUrl}/emulator/v1/projects/${PROJECT_ID}/oobCodes`,
      );
      return oobCodes.filter((x) => x.email === email && x.requestType === requestType).at(-1)?.oobCode ?? null;
    },

    /** Fresh ID token, used to prepare data through the API without going through the UI. */
    async "auth:idToken"({ email, password }: { email: string; password: string }): Promise<string> {
      const { idToken } = await call<{ idToken: string }>(`${identity}/accounts:signInWithPassword?key=${API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      });
      return idToken;
    },
  };
}
