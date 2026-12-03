import type { StoreId } from "@/lib/types";

export const APP_NAME = "Cesta";
export const CITY = "Manaus";

/** Store display names and colours (dot = filter chip, badge = card label). */
export const STORE_STYLE: Record<StoreId, { label: string; dot: string; badge: string }> = {
  novaera: { label: "Nova Era", dot: "bg-orange-500", badge: "bg-orange-500 text-white" },
  atacadao: { label: "Atacadão", dot: "bg-sky-700 ring-2 ring-red-500", badge: "bg-sky-700 text-white" },
  veneza: { label: "Super Veneza", dot: "bg-violet-600", badge: "bg-violet-600 text-white" },
};

export const STORE_ORDER: StoreId[] = ["novaera", "atacadao", "veneza"];

export const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
