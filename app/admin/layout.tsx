import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminEnabled } from "@/lib/admin/config";

export const metadata: Metadata = {
  title: "Administration | Espace Jannat",
  robots: { index: false, follow: false },
};

/** The dashboard is switched on by ADMIN_SESSION_SECRET; without it, /admin does not exist. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  if (!adminEnabled()) notFound();
  return children;
}
