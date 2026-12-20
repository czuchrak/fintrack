import { CircleCheck, MailCheck, RefreshCw, Send } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { useProfile } from "@/api/hooks";
import { useAuth } from "@/auth/AuthProvider";
import { HOME_ROUTE } from "@/auth/guards";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { env } from "@/config/env";
import { notifyError } from "@/lib/errors";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { toast } from "sonner";

export default function MailVerificationPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.mailVerificationTitle"));
  const { emailVerified, email, sendVerificationEmail, reloadUser } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const [sent, setSent] = useState(profile?.mailVerificationSent ?? false);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);

  if (env.demo || env.testApp || emailVerified) return <Navigate to={HOME_ROUTE} replace />;

  return (
    <div className="mx-auto max-w-2xl pt-6">
      <EmptyState
        icon={MailCheck}
        title={t("auth.mailVerificationTitle")}
        actions={
          <>
            {sent ? (
              <span className="flex items-center gap-1.5 self-center text-[13px] font-medium text-pos">
                <CircleCheck className="size-4" />
                {t("auth.verificationSent")}
              </span>
            ) : (
              <Button
                variant="primary"
                data-cy="verifyEmail"
                loading={sending}
                onClick={async () => {
                  setSending(true);
                  try {
                    await sendVerificationEmail();
                    setSent(true);
                  } catch (e) {
                    notifyError(e);
                  } finally {
                    setSending(false);
                  }
                }}
              >
                <Send />
                {t("auth.sendVerification")}
              </Button>
            )}
            <Button
              data-cy="iVerified"
              loading={checking}
              onClick={async () => {
                setChecking(true);
                try {
                  if (await reloadUser()) navigate(HOME_ROUTE, { replace: true });
                  else toast.info(t("auth.notVerifiedYet"));
                } catch (e) {
                  notifyError(e);
                } finally {
                  setChecking(false);
                }
              }}
            >
              <RefreshCw />
              {t("auth.iVerified")}
            </Button>
          </>
        }
      >
        <p>{t("auth.mailVerificationText", { email })}</p>
        <p className="mt-2">{t("auth.mailVerificationHint")}</p>
      </EmptyState>
    </div>
  );
}
