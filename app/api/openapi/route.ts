import { route } from "@/server/http/handler";
import { PUBLIC_CACHE_CONTROL, jsonResponse } from "@/server/http/response";
import { openApiDocument } from "@/server/openapi/document";

/** The raw OpenAPI 3.1 document. Browsable UI: GET /api/docs. */
export const GET = route(async () =>
  jsonResponse(openApiDocument(), { cacheControl: PUBLIC_CACHE_CONTROL }),
);
