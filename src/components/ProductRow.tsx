import { discountPercent } from "@/lib/deals";
import { isFullMatch } from "@/lib/relevance";
import type { Product } from "@/lib/types";
import { CalendarIcon, ExternalIcon } from "./icons";
import { AddButton } from "./ListPanel";
import { money, STORE_STYLE } from "./stores";
import { StoreLogo } from "./StoreLogo";

export type Highlight = "cheapest" | "bestUnit";

const HIGHLIGHT_LABEL: Record<Highlight, string> = {
  cheapest: "Menor preço",
  bestUnit: "Melhor R$/kg·L",
};

/** One product as a horizontal row: image · name & details · price. */
export function ProductRow({
  p,
  highlights = [],
  inList = false,
  onAdd,
}: {
  p: Product;
  highlights?: Highlight[];
  /** Whether this product is already in "Minha lista". */
  inList?: boolean;
  /** Adds it to the list; omitted when the list is full. */
  onAdd?: () => void;
}) {
  const store = STORE_STYLE[p.store];
  const partial = !isFullMatch(p.relevance);
  const discount = discountPercent(p);
  const highlighted = highlights.length > 0;

  return (
    <li className={`relative ${partial ? "opacity-60 transition hover:opacity-100" : ""}`}>
      <a
        href={p.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${p.name}, ${money.format(p.price)} no ${store.label}. Abrir na loja.`}
        className={`group relative flex items-stretch gap-4 overflow-hidden rounded-xl border bg-white p-3 pl-4 pr-14 transition hover:border-forest-300 hover:shadow-md sm:gap-5 sm:p-4 sm:pl-5 dark:bg-forest-950 dark:hover:border-forest-600 ${
          highlighted ? "border-sun-400 shadow-sm shadow-sun-400/20" : "border-stone-200 dark:border-forest-900"
        }`}
      >
        {/* store colour edge */}
        <span className={`absolute inset-y-0 left-0 w-1.5 ${store.edge}`} aria-hidden="true" />

        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 sm:h-24 sm:w-24">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store images, no optimization needed
            <img src={p.imageUrl} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-[10px] text-stone-400">sem imagem</span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`flex items-center gap-1.5 text-xs font-semibold ${store.text}`}>
              <StoreLogo store={p.store} size="xs" />
              {store.label}
            </span>
            {highlights.map((h) => (
              <span key={h} className="rounded bg-sun-400 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-forest-950">
                {HIGHLIGHT_LABEL[h]}
              </span>
            ))}
            {partial && <span className="text-[10px] text-stone-400">resultado parcial</span>}
          </div>
          <p className="line-clamp-2 font-medium leading-snug text-forest-950 dark:text-white">{p.name}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-forest-200/70">
            {p.brand && <span>{p.brand}</span>}
            {p.quantity && <span>{p.quantity}</span>}
            {p.availability && (
              <span className="flex items-center gap-1 text-amber-700 dark:text-sun-300">
                <CalendarIcon className="h-3.5 w-3.5" />
                {p.availability}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-center gap-1 text-right">
          {discount && (
            <span className="rounded-full bg-forest-600 px-2 py-0.5 text-[11px] font-bold text-white">-{discount}%</span>
          )}
          {p.listPrice && <span className="text-xs text-stone-400 line-through">{money.format(p.listPrice)}</span>}
          <span className="font-display text-2xl font-bold leading-none tracking-tight text-forest-900 dark:text-white">
            {money.format(p.price)}
          </span>
          {p.unitPrice && (
            <span className="text-xs font-medium text-forest-600 dark:text-forest-300">
              {money.format(p.unitPrice.value)}/{p.unitPrice.unit}
            </span>
          )}
          <span className="mt-1 hidden items-center gap-1 text-[11px] font-medium text-stone-400 transition group-hover:text-forest-600 sm:flex dark:group-hover:text-sun-300">
            Ver na loja <ExternalIcon className="h-3 w-3" />
          </span>
        </div>
      </a>
      {/* Outside the link: a button can't be nested in <a>. */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        <AddButton inList={inList} disabled={!onAdd} onClick={() => onAdd?.()} compact />
      </div>
    </li>
  );
}

export function ProductRowSkeleton() {
  return (
    <li className="flex gap-5 rounded-xl border border-stone-200 bg-white p-4 dark:border-forest-900 dark:bg-forest-950" aria-hidden="true">
      <div className="h-24 w-24 animate-pulse rounded-lg bg-stone-100 dark:bg-forest-900" />
      <div className="flex flex-1 flex-col justify-center gap-2">
        <div className="h-3 w-20 animate-pulse rounded bg-stone-100 dark:bg-forest-900" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-stone-100 dark:bg-forest-900" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-stone-100 dark:bg-forest-900" />
      </div>
      <div className="h-7 w-24 self-center animate-pulse rounded bg-stone-100 dark:bg-forest-900" />
    </li>
  );
}
