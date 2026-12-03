import { getBasket } from "@/lib/basket-search";

export async function GET() {
  return Response.json(await getBasket());
}
