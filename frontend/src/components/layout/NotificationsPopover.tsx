import { Bell, CalendarPlus, CheckCheck, CircleArrowUp, MessageSquareHeart, Settings2, Wrench, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { UserNotification } from "@/api/types";
import { useApiMutation, useProfile } from "@/api/hooks";
import { queryKeys, userApi } from "@/api/endpoints";
import { Button } from "@/components/ui/button";
import { InlineEmpty } from "@/components/ui/empty-state";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/menu";
import { env } from "@/config/env";
import { currentLang } from "@/i18n";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useState } from "react";

const ICONS: Record<string, LucideIcon> = {
  maintenance: Wrench,
  update: CircleArrowUp,
  networthdata: CalendarPlus,
  contact: MessageSquareHeart,
  propertySettings: Settings2,
};

export function NotificationsPopover() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: profile } = useProfile();
  const notifications = [...(profile?.notifications ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  const unread = notifications.filter((n) => !n.isRead);
  const markRead = useApiMutation((ids: string[]) => Promise.all(ids.map((id) => userApi.markNotificationAsRead(id))), {
    invalidate: [queryKeys.profile],
  });

  const message = (n: UserNotification) =>
    n.type === "networthdata" && currentLang() !== "pl" ? t("notifications.networthdataMessage") : n.message;

  const onClick = (n: UserNotification) => {
    if (!n.isRead && !env.demo) markRead.mutate([n.id]);
    if (!n.url) return;
    setOpen(false);
    if (n.url.startsWith("https://")) window.open(n.url, "_blank", "noopener,noreferrer");
    else if (n.url.startsWith("/")) navigate(n.url);
  };

  return (
    <PopoverRoot open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="icon" aria-label={t("notifications.title")} className="relative" data-cy="notifications">
          <Bell />
          {unread.length > 0 && (
            <span className="num absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-neg px-1 text-[10.5px] font-bold text-white ring-2 ring-[var(--bg)]">
              {unread.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(360px,calc(100vw-24px))] p-2">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-faint uppercase">{t("notifications.title")}</span>
          {unread.length > 0 && !env.demo && (
            <Button size="sm" variant="ghost" onClick={() => markRead.mutate(unread.map((n) => n.id))} loading={markRead.isPending} data-cy="markAllRead">
              <CheckCheck />
              {t("notifications.markAll")}
            </Button>
          )}
        </div>
        {notifications.length === 0 ? (
          <InlineEmpty icon={Bell}>{t("notifications.empty")}</InlineEmpty>
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            {notifications.map((n) => {
              const Icon = ICONS[n.type] ?? Bell;
              return (
                <button
                  key={n.id}
                  type="button"
                  data-cy="notification"
                  onClick={() => onClick(n)}
                  className={cn(
                    "flex w-full gap-3 rounded-xl p-2.5 text-left transition hover:bg-panel-2",
                    !n.isRead && "bg-[color-mix(in_srgb,var(--accent)_9%,transparent)]",
                  )}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-panel-2 text-accent">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[13px] font-semibold">
                      {t(`notifications.types.${n.type}`, { defaultValue: t("notifications.types.default") })}
                      {!n.isRead && <span className="size-1.5 rounded-full bg-accent" />}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{message(n)}</span>
                    <span className="mt-1 block text-[11.5px] text-faint">{fmtDate(n.date)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </PopoverRoot>
  );
}
