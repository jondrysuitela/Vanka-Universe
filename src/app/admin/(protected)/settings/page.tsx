"use client";

import { useEffect, useState } from "react";

import AdminPasswordForm from "@/components/admin/security/AdminPasswordForm";
import ArchivePinForm from "@/components/admin/security/ArchivePinForm";
import { PRIVATE_ARCHIVE_ROLES } from "@/lib/archive/policy";

type Role = "owner" | "admin" | "editor";

const PIN_ROLES: readonly Role[] = PRIVATE_ARCHIVE_ROLES as readonly Role[];

export default function AdminSettingsPage() {
  const [role, setRole] = useState<Role | null | "unknown">("unknown");

  // The archive PIN is owner/admin-only; fetch the caller's role so the form is
  // only offered to roles the API will accept (the API still enforces this).
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/auth/me", {
          headers: { accept: "application/json" },
          cache: "no-store",
        });
        const body = (await response.json().catch(() => null)) as
          | { data?: { admin?: { role?: Role } } }
          | null;
        if (!active) return;
        setRole(response.ok && body?.data?.admin?.role ? body.data.admin.role : null);
      } catch {
        if (active) setRole(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const canManagePin = role !== "unknown" && role !== null && PIN_ROLES.includes(role);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display tracking-widest text-[#fdf3d8]">Pengaturan</h1>
        <p className="text-sm text-[#fdf3d8]/70 mt-2">Kata sandi admin dan PIN Arsip Privat.</p>
      </div>

      {/* --------------------------------------------------- security: password */}
      <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-display text-[#fdf3d8]">Keamanan Akun</h2>
          <p className="text-xs text-[#fdf3d8]/60 mt-1">
            Ubah kata sandi admin Anda. Semua sesi akan diakhiri setelah perubahan.
          </p>
        </div>
        <AdminPasswordForm />
      </section>

      {/* ------------------------------------------------------ security: PIN */}
      <section className="rounded-2xl border border-white/10 bg-[#0b1226]/70 backdrop-blur-xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-display text-[#fdf3d8]">PIN Arsip Privat</h2>
          <p className="text-xs text-[#fdf3d8]/60 mt-1">
            PIN pengunjung untuk Arsip Privat. Terpisah dari kata sandi admin.
          </p>
        </div>

        {role === "unknown" ? (
          <p role="status" className="text-sm text-[#fdf3d8]/60">
            Memeriksa izin…
          </p>
        ) : canManagePin ? (
          <ArchivePinForm />
        ) : (
          <p className="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#fdf3d8]/70">
            Hanya peran owner atau admin yang dapat mengubah PIN Arsip Privat.
          </p>
        )}
      </section>
    </div>
  );
}
