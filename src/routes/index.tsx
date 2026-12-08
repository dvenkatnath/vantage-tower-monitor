import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vantage — Drone tower inspection, Sri Lanka" },
      {
        name: "description",
        content:
          "A narrated 3D briefing on how drones inspect telecom towers at five Sri Lankan sites: close visual, thermal, digital twin, climb checks, crown audits, monsoon checks, AI review, and the TRCSL and CAASL rules.",
      },
    ],
  }),
  component: Dashboard,
});
