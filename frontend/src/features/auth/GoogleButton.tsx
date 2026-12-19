import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { notifyError } from "@/lib/errors";
import { GoogleIcon } from "./AuthLayout";

export function GoogleButton() {
  const { t } = useTranslation();
  const { loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      size="lg"
      className="w-full"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await loginWithGoogle();
        } catch (e) {
          notifyError(e);
        } finally {
          setLoading(false);
        }
      }}
    >
      {!loading && <GoogleIcon />}
      {t("auth.continueWithGoogle")}
    </Button>
  );
}
