import { route } from "@/server/http/handler";

/**
 * A Swagger UI page over /api/openapi, loaded from a CDN so the app keeps its
 * dependency list unchanged. Nothing here is needed at runtime by the API itself.
 */
const HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Vesper Store API</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #faf8f4; }
      .topbar { display: none; }
    </style>
  </head>
  <body>
    <div id="swagger"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin></script>
    <script>
      window.addEventListener("load", function () {
        window.ui = SwaggerUIBundle({
          url: "/api/openapi",
          dom_id: "#swagger",
          deepLinking: true,
          tryItOutEnabled: true,
          withCredentials: true,
        });
      });
    </script>
  </body>
</html>`;

export const GET = route(
  async () =>
    new Response(HTML, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }),
);
