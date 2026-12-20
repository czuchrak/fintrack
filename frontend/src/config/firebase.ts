import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getToken, initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from "firebase/app-check";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { env } from "./env";

export const APP_CHECK_HEADER = "X-Firebase-AppCheck";

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;

if (!env.demo) {
  app = initializeApp(env.firebase);
  // The emulator setup (E2E tests) uses a fake project, so Analytics would only fail there.
  if (env.authEmulatorUrl) connectAuthEmulator(getAuth(app), env.authEmulatorUrl, { disableWarnings: true });
  else
    isSupported()
      .then((supported) => supported && app && getAnalytics(app))
      .catch(() => undefined);
  if (env.prodMode && !env.testApp && env.captchaKey) {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(env.captchaKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
}

export const firebaseApp = app;

export async function getAppCheckHeaders(): Promise<Record<string, string>> {
  if (!appCheck) return {};
  try {
    const { token } = await getToken(appCheck, false);
    return { [APP_CHECK_HEADER]: token };
  } catch {
    return {};
  }
}
