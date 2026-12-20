export const env = {
  publicUrl: (import.meta.env.VITE_PUBLIC_URL ?? "").replace(/\/$/, ""),
  demo: import.meta.env.VITE_DEMO === "true",
  testApp: import.meta.env.VITE_TEST === "true",
  prodMode: import.meta.env.VITE_PROD_MODE === "true",
  captchaKey: import.meta.env.VITE_CAPTCHAKEY ?? "",
  /** Firebase Auth emulator URL; set only for the Cypress E2E build. */
  authEmulatorUrl: import.meta.env.VITE_AUTH_EMULATOR_URL ?? "",
  version: import.meta.env.VITE_VERSION ?? "",
  firebase: {
    apiKey: import.meta.env.VITE_APIKEY,
    authDomain: import.meta.env.VITE_AUTHDOMAIN,
    projectId: import.meta.env.VITE_PROJECTID,
    storageBucket: import.meta.env.VITE_STORAGEBUCKET,
    messagingSenderId: import.meta.env.VITE_MESSAGINGSENDERID,
    appId: import.meta.env.VITE_APPID,
    measurementId: import.meta.env.VITE_MEASUREMENTID,
  },
  githubUrl: "https://github.com/czuchrak/fintrack",
  demoUrl: "https://fintrack.app/demo",
  productionUrl: "https://fintrack.app",
};

export const asset = (path: string) => `${env.publicUrl}${path.startsWith("/") ? path : `/${path}`}`;
