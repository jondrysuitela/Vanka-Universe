"use client";

import { useEffect, useReducer, useState, useSyncExternalStore } from "react";

import { groupByVisitor, pageDescription, pageLabel } from "@/lib/visits/classify";
import { isTrackingDisabled, setTrackingDisabled } from "@/lib/visits/opt-out";
import type { CountRow, VisitStats } from "@/lib/visits/repository";

const RANGES = [
  { days: 1, label: "24 jam" },
  { days: 7, label: "7 hari" },
  { days: 30, label: "30 hari" },
  { days: 90, label: "90 hari" },
] as const;

type Load =
  | { status: "loading" }
  | { status: "ok"; stats: VisitStats }
  | { status: "not_migrated" }
  | { status: "error" };

const subscribeNever = () => () => {};

const COUNTRY =new Intl.DisplayNames(["id"], { type: "region" });

function countryName(code: string | null): string {
  if (!code) return "";
  try {
    return COUNTRY.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

function placeLabel(city: string | null, country: string | null): string {
  const parts = [city, countryName(country)].filter(Boolean);
  return parts.length ? parts.join(", ") : "Tidak diketahui";
}

/** "Pengunjung 3fa1": a short, stable tag for a browser, not a person. */
function visitorTag(id: string): string {
  return `Pengunjung ${id.replace(/^t/, "").slice(0, 4)}`;
}

const TIME = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function TopList({
  title,
  rows,
  format = (label) => label,
}: {
  title: string;
  rows: CountRow[];
  format?: (label: string) => string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 p-5 backdrop-blur-xl">
      <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-[#fdf3d8]/70">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-[#fdf3d8]/50">Belum ada data.</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {rows.map((row) => (
            <li key={row.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-[#fdf3d8]/90" title={format(row.label)}>
                  {format(row.label)}
                </span>
                <span className="shrink-0 tabular-nums text-[#fdf3d8]/60">{row.count}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-[#e9c67c]/70"
                  style={{ width: `${(row.count / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminVisitorsPage() {
  const [days, setDays] = useState<number>(30);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  // Read from localStorage; null on the server so the note renders after hydration.
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const skipped = useSyncExternalStore(
    subscribeNever,
    isTrackingDisabled,
    () => null,
  );

  function toggleSkipped() {
    setTrackingDisabled(!skipped);
    rerender();
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoad({ status: "loading" });
      try {
        const response = await fetch(`/api/admin/visits?days=${days}`, {
          headers: { accept: "application/json" },
          cache: "no-store",
        });
        if (!active) return;
        if (response.status === 503) {
          setLoad({ status: "not_migrated" });
          return;
        }
        const body = (await response.json().catch(() => null)) as { data?: VisitStats } | null;
        if (!active) return;
        setLoad(response.ok && body?.data ? { status: "ok", stats: body.data } : { status: "error" });
      } catch {
        if (active) setLoad({ status: "error" });
      }
    })();
    return () => {
      active = false;
    };
  }, [days]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display tracking-widest text-[#fdf3d8]">Pengunjung</h1>
          <p className="mt-2 text-sm text-[#fdf3d8]/70">
            Siapa saja yang membuka situs. Pengunjung tidak login, jadi namanya tidak diketahui;
            setiap browser diberi kode acak.
          </p>
        </div>
        <div role="group" aria-label="Rentang waktu" className="flex rounded-full border border-white/10 bg-[#0b1226]/70 p-1">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
              className={`rounded-full px-3.5 py-1.5 text-xs transition ${
                days === range.days
                  ? "bg-[#e9c67c] font-semibold text-[#20160a]"
                  : "text-[#fdf3d8]/70 hover:text-[#fdf3d8]"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {skipped !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b1226]/70 px-4 py-3 text-sm">
          <p className="text-[#fdf3d8]/80">
            {skipped
              ? "Browser ini tidak dicatat sebagai pengunjung."
              : "Browser ini masih dicatat sebagai pengunjung."}
          </p>
          <button
            type="button"
            onClick={toggleSkipped}
            className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs text-[#fdf3d8]/85 hover:bg-white/5"
          >
            {skipped ? "Catat lagi browser ini" : "Jangan catat browser ini"}
          </button>
        </div>
      )}

      {load.status === "loading" &&<p className="text-sm text-[#fdf3d8]/60">Memuat…</p>}
      {load.status === "error" && (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Data pengunjung gagal dimuat. Coba muat ulang halaman.
        </p>
      )}
      {load.status === "not_migrated" && (
        <p role="status" className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          Catatan pengunjung belum aktif: jalankan migrasi
          <code className="mx-1 rounded bg-black/30 px-1.5 py-0.5">db/draft_migration_4g48_site_visits.sql</code>
          di Neon. Setelah itu kunjungan mulai tercatat.
        </p>
      )}

      {load.status === "ok" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Kunjungan", value: load.stats.totals.visits, hint: RANGES.find((r) => r.days === days)?.label },
              { label: "Pengunjung unik", value: load.stats.totals.visitors, hint: RANGES.find((r) => r.days === days)?.label },
              { label: "Kunjungan", value: load.stats.totals.today, hint: "24 jam terakhir" },
              { label: "Pengunjung unik", value: load.stats.totals.todayVisitors, hint: "24 jam terakhir" },
            ].map((card, i) => (
              <div key={i} className="rounded-2xl border border-white/10 bg-[#0b1226]/70 p-5 backdrop-blur-xl">
                <p className="text-xs uppercase tracking-[0.2em] text-[#fdf3d8]/60">{card.label}</p>
                <p className="mt-2 font-display text-3xl tabular-nums text-[#f6e3b2]">{card.value}</p>
                <p className="mt-1 text-xs text-[#fdf3d8]/45">{card.hint}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <TopList title="Halaman" rows={load.stats.pages} format={pageLabel} />
            <TopList title="Asal kunjungan" rows={load.stats.sources} />
            <TopList
              title="Lokasi"
              rows={load.stats.places}
              format={(label) => {
                const [city, country] = label.includes(", ") ? label.split(", ") : ["", label];
                return country === "?" ? "Tidak diketahui" : placeLabel(city || null, country);
              }}
            />
            <TopList title="Perangkat" rows={load.stats.devices} />
          </div>

          <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 p-5 backdrop-blur-xl">
            <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-[#fdf3d8]/70">
              Pengunjung terakhir dan halaman yang dibuka
            </h2>
            {load.stats.recent.length === 0 ? (
              <p className="mt-4 text-sm text-[#fdf3d8]/50">Belum ada kunjungan di rentang ini.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {groupByVisitor(load.stats.recent).map((group) => {
                  const first = group.visits[0];
                  return (
                    <li
                      key={group.visitorId}
                      className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="font-medium text-[#e9c67c]">{visitorTag(group.visitorId)}</span>
                        <span className="text-xs text-[#fdf3d8]/60">
                          {placeLabel(first.city, first.country)} · {first.device} · {first.browser} (
                          {first.os}) · dari {first.source}
                        </span>
                      </div>
                      <ol className="mt-3 space-y-2 border-l border-white/10 pl-4">
                        {group.visits.map((visit, i) => (
                          <li key={`${visit.visitedAt}-${i}`} className="grid gap-x-3 sm:grid-cols-[7.5rem_1fr]">
                            <time dateTime={visit.visitedAt} className="tabular-nums text-[#fdf3d8]/50">
                              {TIME.format(new Date(visit.visitedAt))}
                            </time>
                            <span>
                              <span className="text-[#fdf3d8]/90">{pageLabel(visit.path)}</span>
                              <span className="block text-xs text-[#fdf3d8]/55">
                                {pageDescription(visit.path)}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
}
