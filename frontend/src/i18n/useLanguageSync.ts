import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { queryKeys, userApi } from "@/api/endpoints";
import { useProfile } from "@/api/hooks";
import type { Profile } from "@/api/types";
import { env } from "@/config/env";
import i18n, { currentLang, setLanguage, type Lang } from "@/i18n";
import { notifyError } from "@/lib/errors";

/**
 * Keeps the UI language in sync with the signed-in user's profile:
 * the saved language is applied once the profile loads, and every later switch (settings, menus, shortcut) is saved.
 */
export function useLanguageSync() {
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const loaded = useRef(false);

  useEffect(() => {
    if (env.demo || !profile || loaded.current) return;
    loaded.current = true;
    if (profile.language && profile.language !== currentLang()) void setLanguage(profile.language);
  }, [profile]);

  useEffect(() => {
    if (env.demo) return;
    const onChange = languageChangeHandler({
      isLoaded: () => loaded.current,
      getProfile: () => queryClient.getQueryData<Profile>(queryKeys.profile),
      setProfile: (p) => queryClient.setQueryData<Profile>(queryKeys.profile, p),
      save: userApi.setLanguage,
      onError: (e) => {
        notifyError(e);
        void queryClient.invalidateQueries({ queryKey: queryKeys.profile });
      },
    });
    i18n.on("languageChanged", onChange);
    return () => i18n.off("languageChanged", onChange);
  }, [queryClient]);
}

/** Saves a UI language switch to the profile — only after the saved language was applied and only if it differs. */
export function languageChangeHandler(deps: {
  isLoaded: () => boolean;
  getProfile: () => Profile | undefined;
  setProfile: (p: Profile) => void;
  save: (lang: Lang) => Promise<unknown>;
  onError: (e: unknown) => void;
}) {
  return (lng: string) => {
    const saved = deps.getProfile();
    const lang: Lang = lng === "en" ? "en" : "pl";
    if (!deps.isLoaded() || !saved || saved.language === lang) return;
    deps.setProfile({ ...saved, language: lang });
    deps.save(lang).catch(deps.onError);
  };
}
