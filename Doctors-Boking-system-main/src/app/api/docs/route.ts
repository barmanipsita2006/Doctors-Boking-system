import { NextResponse } from "next/server";
import { api } from "@/server/middleware/handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/docs — offline Swagger UI (§63).
 *
 * The swagger-ui-dist bundle is copied into `public/swagger/`, so the page
 * works with no network access; the spec is fetched from `/api/openapi.json`.
 */
const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MediAI API Docs</title>
  <link rel="icon" type="image/png" sizes="32x32" href="/swagger/favicon-32x32.png" />
  <link rel="stylesheet" href="/swagger/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { display: none; }
    .info-title { font-family: ui-sans-serif, system-ui, sans-serif; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/swagger/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: "/api/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        docExpansion: "list",
        defaultModelsExpandDepth: 1,
        tryItOutEnabled: true,
        presets: [SwaggerUIBundle.presets.apis],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;

/** GET /api/docs */
export const GET = api(
  async () =>
    new NextResponse(HTML, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    }),
  { maintenance: false, limit: false }
);
