import type { TFunction } from "i18next";
import { z } from "zod";

const EMAIL_RE =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

export const emailField = (t: TFunction) =>
  z.string().trim().min(1, t("auth.emailRequired")).max(100, t("auth.emailTooLong")).regex(EMAIL_RE, t("auth.emailInvalid"));

export const newPasswordField = (t: TFunction) => z.string().min(8, t("auth.passwordTooShort"));
