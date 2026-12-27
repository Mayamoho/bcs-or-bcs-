import type { MetadataRoute } from "next";

// Lets a phone add the site to its home screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BCS or BCS",
    short_name: "BCS or BCS",
    description: "BCS preliminary practice with real marking",
    start_url: "/home",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1a2350",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
