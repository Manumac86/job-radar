import type { MetadataRoute } from "next";

// The home-screen app (app-icon change, design D5). Every URL is relative, so it resolves against
// the address the manifest was loaded from: the tailnet name on the phone, 127.0.0.1 at the Mac.
// No address is written here, and there is no service worker.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Job Radar",
    short_name: "Job Radar",
    description: "Local job and freelance radar",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // rail-sky: the night-sky tile of the icon.
    background_color: "#0a1021",
    theme_color: "#0a1021",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
