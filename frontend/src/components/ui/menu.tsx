import { DropdownMenu, Popover } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const contentClass =
  "z-50 min-w-[200px] rounded-2xl border border-border-strong bg-panel-solid p-1.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)] outline-none animate-[pop_0.16s_var(--ease-out-soft)]";

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({ className, align = "end", ...props }: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content align={align} sideOffset={8} className={cn(contentClass, className)} {...props} />
    </DropdownMenu.Portal>
  );
}

export function MenuItem({ className, danger, ...props }: ComponentProps<typeof DropdownMenu.Item> & { danger?: boolean }) {
  return (
    <DropdownMenu.Item
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] text-muted outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-panel-2 data-[highlighted]:text-text [&_svg]:size-4",
        danger && "text-neg data-[highlighted]:text-neg",
        className,
      )}
      {...props}
    />
  );
}

export const MenuSeparator = () => <DropdownMenu.Separator className="my-1.5 h-px bg-border" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => (
  <DropdownMenu.Label className="truncate px-3 py-2 text-[12.5px] text-muted">{children}</DropdownMenu.Label>
);

/** "…" row menu with edit / duplicate / delete actions. */
export function RowMenu({ children, label }: { children: ReactNode; label?: string }) {
  const { t } = useTranslation();
  return (
    <Menu modal={false}>
      <MenuTrigger asChild>
        <Button size="iconSm" variant="ghost" aria-label={label ?? t("common.moreActions")} data-cy="moreMenu" onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </MenuTrigger>
      <MenuContent onClick={(e) => e.stopPropagation()} className="min-w-[160px]">
        {children}
      </MenuContent>
    </Menu>
  );
}

export const PopoverRoot = Popover.Root;
export const PopoverTrigger = Popover.Trigger;
export const PopoverClose = Popover.Close;
export function PopoverContent({ className, align = "end", ...props }: ComponentProps<typeof Popover.Content>) {
  return (
    <Popover.Portal>
      <Popover.Content align={align} sideOffset={8} className={cn(contentClass, className)} {...props} />
    </Popover.Portal>
  );
}
