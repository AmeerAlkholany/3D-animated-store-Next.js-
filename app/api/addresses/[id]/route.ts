import { requireUser } from "@/server/auth/guard";
import { routeWithParams } from "@/server/http/handler";
import { noContent, ok } from "@/server/http/response";
import { readJson, uuidParam } from "@/server/http/validation";
import { addressUpdateSchema } from "@/server/modules/account/schemas";
import { deleteAddress, updateAddress } from "@/server/modules/account/service";

export const PATCH = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  const body = await readJson(req, addressUpdateSchema);

  const address = await updateAddress({
    userId: principal.userId,
    addressId: uuidParam(params.id),
    data: body,
  });

  return ok(address);
});

export const DELETE = routeWithParams<{ id: string }>(async ({ req, params }) => {
  const principal = await requireUser(req);
  await deleteAddress({ userId: principal.userId, addressId: uuidParam(params.id) });

  return noContent();
});
