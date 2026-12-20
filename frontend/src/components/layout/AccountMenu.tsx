import { Languages, LogOut, Mail, Settings, ShieldUser, UserRound, UserRoundPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useProfile } from "@/api/hooks";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { env } from "@/config/env";
import { currentLang, setLanguage } from "@/i18n";

export function AccountMenu() {
  const { t } = useTranslation();
  const { email, logout } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const other = currentLang() === "pl" ? "en" : "pl";

  return (
    <Menu modal={false}>
      <MenuTrigger asChild>
        <Button size="icon" className="rounded-full" aria-label={t("nav.account")} data-cy="profile">
          <UserRound />
        </Button>
      </MenuTrigger>
      <MenuContent className="w-60">
        <MenuLabel>{env.demo ? "demo@fintrack.app" : email}</MenuLabel>
        <MenuSeparator />
        {profile?.isAdmin && !env.demo && (
          <MenuItem onSelect={() => navigate("/admin")} data-cy="adminLink">
            <ShieldUser />
            {t("nav.admin")}
          </MenuItem>
        )}
        <MenuItem onSelect={() => navigate("/settings")}>
          <Settings />
          {t("nav.settings")}
        </MenuItem>
        {!env.demo && (
          <MenuItem onSelect={() => navigate("/contact")}>
            <Mail />
            {t("nav.contact")}
          </MenuItem>
        )}
        <MenuItem onSelect={() => setLanguage(other)}>
          <Languages />
          {t("settings.switchLanguage")}
        </MenuItem>
        <MenuSeparator />
        {env.demo ? (
          <MenuItem onSelect={() => (window.location.href = `${env.productionUrl}/register`)}>
            <UserRoundPlus />
            {t("demo.createAccount")}
          </MenuItem>
        ) : (
          <MenuItem
            danger
            data-cy="logout"
            onSelect={async () => {
              await logout();
              navigate("/login");
            }}
          >
            <LogOut />
            {t("nav.logout")}
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}
