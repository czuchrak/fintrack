export const firebaseConfig = {
  apiKey: import.meta.env.VITE_APIKEY,
  authDomain: import.meta.env.VITE_AUTHDOMAIN,
  projectId: import.meta.env.VITE_PROJECTID,
  storageBucket: import.meta.env.VITE_STORAGEBUCKET,
  messagingSenderId: import.meta.env.VITE_MESSAGINGSENDERID,
  appId: import.meta.env.VITE_APPID,
  measurementId: import.meta.env.VITE_MEASUREMENTID,
};

export const appConfig = {
  demo: import.meta.env.VITE_DEMO === "true",
  testApp: import.meta.env.VITE_TEST === "true",
  captchaKey: import.meta.env.VITE_CAPTCHAKEY,
  prodMode: import.meta.env.VITE_PROD_MODE === "true",
  appVersion: import.meta.env.VITE_VERSION,
};
