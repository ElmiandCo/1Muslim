import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
 return {
  "name": "1Muslim.Live — HudHud AI App",
  "short_name": "1Muslim",
  "description": "AI-powered Muslim app with HudHud AI search, Qur’an learning, DeepWatch videos, prayer tools and Ummah community",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#ffffff",
  "icons": [
    {"src":"/app-install-icon/192?v=20261221","sizes":"192x192","type":"image/png","purpose":"any"},
    {"src":"/app-install-icon?v=20261221","sizes":"512x512","type":"image/png","purpose":"any"},
    {"src":"/apple-icon?v=20261221","sizes":"180x180","type":"image/png","purpose":"any"}
  ]
};
}
