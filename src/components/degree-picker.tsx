import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronsUpDown, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LEVEL_SHORT, SECTOR_SHORT } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Degree, Level, Sector } from "@/types";

interface DegreePickerProps {
  degrees: Degree[];
  value: string;
  onChange: (id: string) => void;
}

const GROUPS: { sector: Sector; level: Level }[] = [
  { sector: "university", level: "upper" },
  { sector: "university", level: "lower" },
  { sector: "amk", level: "upper" },
  { sector: "amk", level: "lower" },
];

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 639px)").matches : false,
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile;
}

export function DegreePicker({ degrees, value, onChange }: DegreePickerProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [viewportBox, setViewportBox] = useState<{ top: number; height: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = degrees.find((degree) => degree.id === value);

  const grouped = useMemo(
    () =>
      GROUPS.map((group) => ({
        key: `${group.sector}-${group.level}`,
        heading: `${SECTOR_SHORT[group.sector]} · ${LEVEL_SHORT[group.level]}`,
        items: degrees
          .filter((d) => d.sector === group.sector && d.level === group.level)
          .sort((a, b) => a.name.localeCompare(b.name, "fi")),
      })).filter((group) => group.items.length > 0),
    [degrees],
  );

  // Sync the mobile full-screen sheet to the visual viewport so opening the
  // software keyboard never covers results or drifts the input off-screen.
  useEffect(() => {
    if (!open || !isMobile) return;

    const update = () => {
      const vv = window.visualViewport;
      if (vv) {
        setViewportBox({
          top: Math.max(0, Math.round(vv.offsetTop)),
          height: Math.max(200, Math.round(vv.height)),
        });
      } else {
        setViewportBox({ top: 0, height: window.innerHeight });
      }
    };

    const raf = requestAnimationFrame(update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open, isMobile]);

  // Reset list scroll when the search query changes so top matches are visible.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [search]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setSearch("");
      setViewportBox(null);
    }
  };

  const handleClear = () => {
    setSearch("");
    inputRef.current?.focus();
  };

  const triggerButton = (
    <Button
      variant="outline"
      role="combobox"
      aria-expanded={open}
      aria-label="Valitse tutkinto"
      onClick={isMobile ? () => handleOpenChange(true) : undefined}
      className="h-auto w-full justify-between gap-3 bg-card px-3 py-2.5 text-left sm:w-[430px]"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">
          {current?.name ?? "Valitse tutkinto"}
        </span>
        <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
          {current
            ? `${SECTOR_SHORT[current.sector]} · ${LEVEL_SHORT[current.level]} · ${current.field}`
            : "Hae tutkintoa, alaa tai koodia"}
        </span>
      </span>
      <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
    </Button>
  );

  const commandBody = (
    <Command
      className={cn(isMobile && "min-h-0 flex-1 rounded-none! bg-background p-2")}
      filter={(itemValue, query) => {
        const haystack = itemValue.toLocaleLowerCase("fi");
        const tokens = query
          .toLocaleLowerCase("fi")
          .split(/\s+/)
          .filter(Boolean);
        return tokens.every((token) => haystack.includes(token)) ? 1 : 0;
      }}
    >
      <CommandInput
        ref={inputRef}
        value={search}
        onValueChange={setSearch}
        showClear={search.length > 0}
        onClear={handleClear}
        placeholder="Hae tutkintoa, alaa tai koodia…"
      />
      <CommandList
        ref={listRef}
        className={cn(
          isMobile
            ? "mt-1 min-h-0 max-h-none flex-1"
            : "max-h-[min(340px,calc(var(--radix-popover-content-available-height)-56px))]",
        )}
      >
        <CommandEmpty>Ei tuloksia.</CommandEmpty>
        {grouped.map((group) => (
          <CommandGroup key={group.key} heading={group.heading}>
            {group.items.map((degree) => (
              <CommandItem
                key={degree.id}
                value={`${degree.name} ${degree.field} ${degree.code}`}
                data-checked={degree.id === value}
                onSelect={() => {
                  inputRef.current?.blur();
                  onChange(degree.id);
                  handleOpenChange(false);
                }}
                className="items-start gap-2 py-2.5 sm:py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px]">{degree.name}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {degree.field} · {degree.national.graduates} valmistunutta
                  </span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );

  if (isMobile) {
    return (
      <>
        {triggerButton}
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogPortal>
            <DialogOverlay />
            <DialogPrimitive.Content
              data-slot="degree-picker-sheet"
              onOpenAutoFocus={(event) => {
                // Avoid iOS Safari programmatic focus quirks on open; the input
                // is pinned at the top of the sheet for immediate tapping.
                if (window.matchMedia("(pointer: coarse)").matches) {
                  event.preventDefault();
                }
              }}
              style={
                viewportBox
                  ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
                  : undefined
              }
              className="fixed inset-x-0 top-0 z-50 flex h-dvh flex-col overflow-hidden bg-background text-foreground outline-none"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5">
                <DialogPrimitive.Title className="text-sm font-semibold tracking-tight">
                  Valitse tutkinto
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  Hae ja valitse vertailtava tutkinto.
                </DialogPrimitive.Description>
                <DialogPrimitive.Close asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Sulje tutkintovalitsin">
                    <X className="size-4" />
                  </Button>
                </DialogPrimitive.Close>
              </div>
              {commandBody}
            </DialogPrimitive.Content>
          </DialogPortal>
        </Dialog>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        collisionPadding={12}
        className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-24px)] p-0"
      >
        {commandBody}
      </PopoverContent>
    </Popover>
  );
}
