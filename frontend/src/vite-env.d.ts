/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PUBLIC_URL?: string;
  readonly VITE_DEMO?: string;
  readonly VITE_TEST?: string;
  readonly VITE_PROD_MODE?: string;
  readonly VITE_CAPTCHAKEY?: string;
  readonly VITE_APIKEY?: string;
  readonly VITE_AUTHDOMAIN?: string;
  readonly VITE_PROJECTID?: string;
  readonly VITE_STORAGEBUCKET?: string;
  readonly VITE_MESSAGINGSENDERID?: string;
  readonly VITE_APPID?: string;
  readonly VITE_MEASUREMENTID?: string;
  readonly VITE_VERSION?: string;
  readonly VITE_AUTH_EMULATOR_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
