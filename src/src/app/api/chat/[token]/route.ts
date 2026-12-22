import { body, publicRoute } from "@/lib/http";
import { messageSchema } from "@/lib/order-form";
import { addMessage, getOrder, paymentFor, readMessages } from "@/lib/orders";
import { clientIp, HttpError, orderIdFromToken, rateLimit } from "@/lib/security";

type P = { token: string };

// The signed token is the only way in: an order number or id alone gives nothing
async function open(req: Request, token: string) {
  const id = await orderIdFromToken(token);
  if (!id) {
    await rateLimit(`chat-miss:${clientIp(req)}`, 30, 600);
    throw new HttpError(404, "not_found");
  }
  return getOrder(id);
}

export const GET = publicRoute<P>(async (req, { token }) => {
  const order = await open(req, token);
  return { status: order.status, messages: await readMessages(order.id, "client"), payment: await paymentFor(order) };
});

export const POST = publicRoute<P>(async (req, { token }) => {
  const order = await open(req, token);
  await rateLimit(`chat:${order.id}`, 20, 60);
  await addMessage(order, "client", (await body(req, messageSchema)).body);
  return { messages: await readMessages(order.id, "client") };
});
