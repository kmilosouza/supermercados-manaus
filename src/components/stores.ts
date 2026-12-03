import type { StoreId } from "@/lib/types";

export const APP_NAME = "Cesta";
export const CITY = "Manaus";

/** Store display names and colours: dot (filters), edge (row stripe), text (row label). */
export const STORE_STYLE: Record<StoreId, { label: string; dot: string; edge: string; text: string }> = {
  novaera: { label: "Nova Era", dot: "bg-orange-500", edge: "bg-orange-500", text: "text-orange-600 dark:text-orange-400" },
  atacadao: { label: "Atacadão", dot: "bg-sky-700", edge: "bg-sky-700", text: "text-sky-700 dark:text-sky-400" },
  patio: { label: "Pátio Gourmet", dot: "bg-amber-700", edge: "bg-amber-700", text: "text-amber-800 dark:text-amber-400" },
  bemol: { label: "Bemol", dot: "bg-rose-600", edge: "bg-rose-600", text: "text-rose-700 dark:text-rose-400" },
  veneza: { label: "Super Veneza", dot: "bg-violet-600", edge: "bg-violet-600", text: "text-violet-700 dark:text-violet-400" },
};

export const STORE_ORDER: StoreId[] = ["novaera", "atacadao", "patio", "bemol", "veneza"];

export const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
