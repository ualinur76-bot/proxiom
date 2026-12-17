import { body, publicRoute } from "@/lib/http";
import { orderSchema } from "@/lib/order-form";
import { createOrder } from "@/lib/orders";
import { clientIp, HttpError, rateLimit } from "@/lib/security";

export const POST = publicRoute(async (req) => {
  await rateLimit(`order-try:${clientIp(req)}`, 40, 3600);
  const input = await body(req, orderSchema);
  if (input.website) throw new HttpError(400, "validation");
  await rateLimit(`order:${clientIp(req)}`, 6, 3600);
  return createOrder(input);
});
