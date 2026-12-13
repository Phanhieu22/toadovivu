"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Compass, MapPin, Mountain, Search, UtensilsCrossed, X } from "lucide-react";
import { PROVINCES } from "@/lib/provinces";
import { cn } from "@/lib/utils";
import { triggerNavigationScooter } from "@/components/layout/navigation-scooter-bar";

export function FilterBar({
  category,
  province,
  query,
}: {
  category?: string;
  province?: string;
  query?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(query ?? "");

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v && v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    const qs = next.toString();
    triggerNavigationScooter();
    startTransition(() => {
      router.push(qs ? `/?${qs}` : "/");
    });
  }

  const tabs = [
    { value: "", label: "Tất cả", Icon: Compass },
    { value: "food", label: "Ăn uống", Icon: UtensilsCrossed },
    { value: "travel", label: "Du lịch", Icon: Mountain },
  ] as const;

  const activeCategory = category === "food" || category === "travel" ? category : "";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-50/80 p-3 transition-opacity duration-300 sm:flex-row sm:items-center",
        isPending && "opacity-75",
      )}
    >
      {/* Category pills */}
      <div className="flex items-center gap-1.5">
        {tabs.map(({ value, label, Icon }) => {
          const active = activeCategory === value;
          return (
            <button
              key={value || "all"}
              type="button"
              onClick={() => update({ c: value || null })}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition",
                active
                  ? "bg-stone-900 text-white shadow-sm"
                  : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Province selector */}
      <div className="relative flex items-center sm:ml-auto">
        <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-orange-600" />
        <select
          value={province ?? ""}
          onChange={(e) => update({ p: e.target.value || null })}
          aria-label="Lọc theo tỉnh thành"
          className="h-10 w-full appearance-none rounded-full border border-stone-200 bg-white pl-9 pr-8 text-sm font-medium text-stone-700 outline-none transition hover:border-stone-300 focus:border-stone-400 sm:w-48"
        >
          <option value="">Tất cả tỉnh thành</option>
          {PROVINCES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: q || null });
        }}
        className="relative flex items-center sm:w-64"
      >
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm quán ăn, địa điểm…"
          className="h-10 w-full rounded-full border border-stone-200 bg-white pl-9 pr-8 text-sm outline-none transition focus:border-stone-400"
        />
        {(q || query) && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              update({ q: null });
            }}
            className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            aria-label="Xoá tìm kiếm"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>
    </div>
  );
}
