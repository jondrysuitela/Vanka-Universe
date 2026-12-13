import {
  BIRTHDAY_THEMES,
  formatBirthdayDate,
  type ThemeReadiness,
} from "@/lib/birthday/theme-registry";

/**
 * Katalog Tema Tahunan (admin).
 *
 * Read-only. Reads the single source of truth (`BIRTHDAY_THEMES`) directly —
 * no duplicated list. This is METADATA only: it is NOT a memory archive, and
 * ages 2–17 are concepts, not built experiences. Nothing here is persisted.
 */

/** Read-only labels for the annual theme catalog. */
const READINESS_LABEL: Record<ThemeReadiness, string> = {
  implemented: "Sudah jadi",
  concept: "Konsep",
};

export default function AdminThemesPage() {
  const implemented = BIRTHDAY_THEMES.filter((t) => t.readiness === "implemented").length;
  const concept = BIRTHDAY_THEMES.length - implemented;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display tracking-widest text-[#fdf3d8]">
          Katalog Tema Tahunan
        </h1>
        <p className="text-sm text-[#fdf3d8]/70 mt-2">
          {BIRTHDAY_THEMES.length} tema ulang tahun, satu untuk setiap usia 1–17.
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#fdf3d8]/70">
          <span className="rounded-full border border-[#7fe3a1]/40 bg-[#7fe3a1]/10 px-3 py-1 text-[#b6f5cd]">
            {implemented} Sudah jadi
          </span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1">
            {concept} Konsep
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {BIRTHDAY_THEMES.map((theme) => (
            <div
              key={theme.id}
              className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs uppercase tracking-[0.25em] text-[#f6d77a]">
                  Usia {theme.age}
                </p>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[0.65rem] ${
                    theme.readiness === "implemented"
                      ? "border-[#7fe3a1]/40 bg-[#7fe3a1]/10 text-[#b6f5cd]"
                      : "border-white/15 bg-white/5 text-[#fdf3d8]/70"
                  }`}
                >
                  {READINESS_LABEL[theme.readiness]}
                </span>
              </div>

              <div>
                <h2 className="font-medium text-[#fdf3d8]">{theme.title}</h2>
                <p className="mt-0.5 text-xs text-[#fdf3d8]/70">{theme.subtitle}</p>
                <p className="mt-1 text-xs text-[#fdf3d8]/50">{formatBirthdayDate(theme.age)}</p>
              </div>

              <div className="mt-auto">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    theme.palette.primary,
                    theme.palette.secondary,
                    theme.palette.accent,
                    theme.palette.surface,
                    theme.palette.text,
                  ].map((color, ci) => (
                    <span
                      key={`${theme.id}-${ci}`}
                      title={color}
                      aria-label={`Warna ${color}`}
                      className="h-5 w-5 rounded-md border border-white/20"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
