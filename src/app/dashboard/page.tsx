import type { Metadata } from "next";
import { HomeView } from "@/components/dashboard/HomeView";

export const metadata: Metadata = { title: "Home" };

export default function DashboardHomePage() {
  return <HomeView />;
}
