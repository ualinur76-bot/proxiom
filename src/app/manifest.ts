import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PROXIOM", short_name: "PROXIOM", start_url: "/", display: "browser",
    background_color: "#e4eaf1", theme_color: "#0e1a33",
    icons: [{ src: "/icon1.png", sizes: "192x192", type: "image/png" }, { src: "/logo-512.png", sizes: "512x512", type: "image/png" }],
  };
}
