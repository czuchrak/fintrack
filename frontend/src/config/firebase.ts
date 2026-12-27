import { initializeApp, type FirebaseApp } from "firebase/app";
import { getToken, initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from "firebase/app-check";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { env } from "./env";

export const APP_CHECK_HEADER = "X-Firebase-AppCheck";

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;

if (!env.demo) {
  app = initializeApp(env.firebase);
  if (env.authEmulatorUrl) connectAuthEmulator(getAuth(app), env.authEmulatorUrl, { disableWarnings: true });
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
