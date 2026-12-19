import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getToken, initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { appConfig, firebaseConfig } from "./config";

export const APP_CHECK_HEADER = "X-Firebase-AppCheck";

let appCheck = null;

if (!appConfig.demo) {
  const app = initializeApp(firebaseConfig);
  getAnalytics(app);
  if (appConfig.prodMode && !appConfig.testApp)
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appConfig.captchaKey),
      isTokenAutoRefreshEnabled: true,
    });
}

export async function getAppCheckHeaders() {
  if (!appCheck) return {};

  try {
    const { token } = await getToken(appCheck, false);
    return { [APP_CHECK_HEADER]: token };
  } catch {
    return {};
  }
}
