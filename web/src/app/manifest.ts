import type { MetadataRoute } from "next";

// Lets a phone add the site to its home screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BCS or BCS",
    short_name: "BCS or BCS",
    description: "বিসিএস প্রিলিমিনারি প্রস্তুতি, আসল নেগেটিভ মার্কিংসহ",
    start_url: "/home",
    display: "standalone",
    background_color: "#f1ebff",
    theme_color: "#6434ee",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
