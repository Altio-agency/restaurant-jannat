import { AdminGate } from "../../_components/admin/AdminShell/AdminGate";

/** The panel is a plain page; AdminGate checks the session in the browser, and every API call checks it again on the server. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
