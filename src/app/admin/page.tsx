import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Developer CRM & Analytics",
  description:
    "Toolix Developer Console — Real-time visitor analytics, media download CRM history, error diagnostics, and yt-dlp engine management.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
