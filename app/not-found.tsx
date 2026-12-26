import type { Metadata } from "next";
import { NotFoundView } from "./_components/layout/NotFoundView/NotFoundView";

export const metadata: Metadata = {
  title: "Page introuvable | Espace Jannat",
  robots: { index: false },
};

export default function NotFound() {
  return <NotFoundView />;
}
