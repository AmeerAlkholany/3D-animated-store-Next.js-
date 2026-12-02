import { requireUser } from "@/server/auth/guard";
import { route } from "@/server/http/handler";
import { created, ok } from "@/server/http/response";
import { readJson } from "@/server/http/validation";
import { addressCreateSchema } from "@/server/modules/account/schemas";
import { createAddress, listAddresses } from "@/server/modules/account/service";

export const GET = route(async ({ req }) => {
  const principal = await requireUser(req);
  return ok(await listAddresses(principal.userId));
});

export const POST = route(async ({ req }) => {
  const principal = await requireUser(req);
  const body = await readJson(req, addressCreateSchema);

  return created(await createAddress({ userId: principal.userId, data: body }));
});
