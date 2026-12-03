"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BasketResult, StoreBasket } from "@/lib/basket";
import { AlertIcon, BasketIcon, CloseIcon, ExternalIcon, TagIcon } from "./icons";
import { CITY, money, STORE_STYLE } from "./stores";

export interface BasketState {
  data: BasketResult | null;
  error: string | null;
  loading: boolean;
  /** Fetches the basket unless it is already loaded or loading. Call it when opening the panel. */
  load: () => void;
}

export function useBasket(): BasketState {
  const [data, setData] = useState<BasketResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    if (data || loading) return;
    setLoading(true);
    setError(null);
    fetch("/api/basket")
      .then(async (res) => {
        if (!res.ok) throw new Error("Não foi possível montar a cesta agora.");
        setData(await res.json());
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao montar a cesta."))
      .finally(() => setLoading(false));
  }, [data, loading]);

  return { data, error, loading, load };
}

type Tab = "compare" | "list";

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Side panel with the cesta básica: combined cheapest basket vs each store, savings and item details. */
export function BasketPanel({ open, onClose, basket }: { open: boolean; onClose: () => void; basket: BasketState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, error, loading } = basket;
  const [tab, setTab] = useState<Tab>("compare");

  // Sync the native <dialog> with the `open` prop (no React state involved).
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()} // click on backdrop
      aria-labelledby="basket-title"
      className="m-0 ml-auto h-full max-h-none w-full max-w-3xl bg-transparent p-0 backdrop:bg-forest-950/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col bg-[var(--background)] text-forest-950 shadow-2xl dark:text-white">
        <header className="leaf-pattern bg-forest-900 px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sun-400 text-forest-950">
                <BasketIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 id="basket-title" className="font-display text-2xl font-bold tracking-tight">
                  Cesta Básica
                </h2>
                <p className="text-sm text-forest-200">Quanto custa em cada supermercado de {CITY}, e combinando</p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Fechar"
              className="rounded-lg p-2 text-forest-200 transition hover:bg-white/10 hover:text-white"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading && (
            <>
              <p className="mb-4 text-sm text-stone-500">Comparando os preços em todos os supermercados…</p>
              <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl bg-white ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900" />
                ))}
              </div>
              <ul className="space-y-2" aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="h-11 animate-pulse rounded-xl bg-white ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900" />
                ))}
              </ul>
            </>
          )}

          {error && <Alert tone="error">{error}</Alert>}

          {data && (
            <>
              {data.unavailableStores.length > 0 && (
                <Alert tone="warning">
                  Não foi possível consultar {data.unavailableStores.join(", ")} agora; a comparação pode estar incompleta.
                </Alert>
              )}

              <Savings data={data} />
              <StoreCards data={data} />

              <div role="tablist" aria-label="Detalhes da cesta" className="mt-6 flex gap-1 rounded-xl bg-forest-50 p-1 dark:bg-forest-900">
                {(
                  [
                    ["compare", "Comparar por supermercado"],
                    ["list", "Lista mais barata"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                      tab === id ? "bg-white text-forest-900 shadow-sm dark:bg-forest-700 dark:text-white" : "text-forest-700 hover:text-forest-900 dark:text-forest-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-4">{tab === "compare" ? <CompareTable data={data} /> : <CheapestList data={data} />}</div>

              <p className="mt-4 text-[11px] text-stone-400">
                Atualizado às{" "}
                {new Date(data.generatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. Preços dos
                sites e podem variar na loja. Itens comparados no mesmo tamanho de embalagem.
              </p>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Headline: combined total and how much it saves vs buying everything in one store. */
function Savings({ data }: { data: BasketResult }) {
  const best = data.stores.find((s) => s.store === data.bestSingleStore);
  return (
    <section className="overflow-hidden rounded-2xl bg-sun-400 text-forest-950 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5">
        <div>
          <p className="font-display text-sm font-bold uppercase tracking-wider">Combinando supermercados</p>
          <p className="text-sm text-forest-900/80">
            Cada item onde é mais barato · {data.found} de {data.lines.length} itens
          </p>
        </div>
        <p className="font-display text-4xl font-bold tracking-tight">{money.format(data.total)}</p>
      </div>
      <div className="mt-4 flex items-start gap-3 bg-forest-900 px-5 py-4 text-white">
        <TagIcon className="mt-0.5 h-5 w-5 shrink-0 text-sun-400" />
        {best && data.savingVsBestSingle !== undefined ? (
          data.savingVsBestSingle > 0 ? (
            <p className="text-sm">
              Você economiza{" "}
              <strong className="font-display text-lg text-sun-400">{money.format(data.savingVsBestSingle)}</strong> (
              {pct(data.savingVsBestSingle, best.total)}%) em relação a comprar tudo no{" "}
              <strong>{best.storeName}</strong>, o supermercado mais barato com todos os itens ({money.format(best.total)}).
            </p>
          ) : (
            <p className="text-sm">
              O <strong>{best.storeName}</strong> já tem todos os itens pelo menor preço: não compensa dividir a compra.
            </p>
          )
        ) : (
          <p className="text-sm">
            Nenhum supermercado tem todos os itens sozinho. Combinando, você monta a cesta completa por{" "}
            <strong className="text-sun-400">{money.format(data.total)}</strong>.
          </p>
        )}
      </div>
    </section>
  );
}

/** One card per store: total, items found and how much more it costs than combining the same items. */
function StoreCards({ data }: { data: BasketResult }) {
  return (
    <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {data.stores.map((s) => (
        <StoreCard key={s.store} s={s} isBest={s.store === data.bestSingleStore} totalItems={data.lines.length} missing={missingItems(data, s)} />
      ))}
    </section>
  );
}

function StoreCard({ s, isBest, totalItems, missing }: { s: StoreBasket; isBest: boolean; totalItems: number; missing: string[] }) {
  const style = STORE_STYLE[s.store];
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-white p-4 pl-5 ring-1 dark:bg-forest-950 ${
        isBest ? "ring-2 ring-forest-500" : "ring-stone-200 dark:ring-forest-900"
      }`}
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${style.edge}`} aria-hidden="true" />
      <div className="flex items-center justify-between gap-2">
        <p className={`text-sm font-semibold ${style.text}`}>{s.storeName}</p>
        {isBest && (
          <span className="rounded bg-forest-600 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-white">
            Melhor loja única
          </span>
        )}
      </div>

      {s.found === 0 ? (
        <p className="mt-2 text-sm text-stone-500">
          {s.unavailable ? "Não foi possível consultar." : "Não vende os itens da cesta nestes tamanhos online."}
        </p>
      ) : (
        <>
          <p className="mt-1 font-display text-2xl font-bold tracking-tight">{money.format(s.total)}</p>
          <p className="text-xs text-stone-500">
            {s.found} de {totalItems} itens
            {!s.complete && (
              <span title={missing.join(", ")}>
                {" "}
                · faltam {missing.length}
              </span>
            )}
          </p>
          <p className={`mt-2 text-xs font-medium ${s.extra > 0 ? "text-red-700 dark:text-red-300" : "text-forest-600 dark:text-forest-300"}`}>
            {s.extra > 0
              ? `+${money.format(s.extra)} (+${pct(s.extra, s.combinedSameItems)}%) que combinando os mesmos itens`
              : "Mesmo preço que combinando estes itens"}
          </p>
          {!s.complete && missing.length > 0 && (
            <p className="mt-1 line-clamp-2 text-[11px] text-stone-400">Sem: {missing.join(", ")}</p>
          )}
        </>
      )}
    </div>
  );
}

function missingItems(data: BasketResult, s: StoreBasket): string[] {
  return data.lines.filter((_, i) => !s.products[i]).map((l) => l.item.label);
}

/** Item × store price matrix; the cheapest price of each row is highlighted. */
function CompareTable({ data }: { data: BasketResult }) {
  const stores = data.stores.filter((s) => s.found > 0);
  return (
    <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500 dark:border-forest-900">
            <th scope="col" className="px-4 py-3 font-semibold">Item</th>
            {stores.map((s) => (
              <th key={s.store} scope="col" className="px-3 py-3 text-right font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${STORE_STYLE[s.store].dot}`} />
                  {s.storeName}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 dark:divide-forest-900">
          {data.lines.map((line, i) => (
            <tr key={line.item.id}>
              <th scope="row" className="px-4 py-2.5 text-left font-medium">{line.item.label}</th>
              {stores.map((s) => {
                const p = s.products[i];
                const cheapest = p && line.product && p.price === line.product.price;
                return (
                  <td key={s.store} className="px-3 py-2.5 text-right tabular-nums">
                    {p ? (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={p.name}
                        className={`rounded-md px-1.5 py-0.5 transition hover:underline ${
                          cheapest ? "bg-forest-100 font-bold text-forest-800 dark:bg-forest-800 dark:text-white" : "text-stone-600 dark:text-forest-200"
                        }`}
                      >
                        {money.format(p.price)}
                      </a>
                    ) : (
                      <span className="text-stone-300 dark:text-forest-800" title="Não encontrado neste tamanho">
                        —
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-stone-200 font-semibold dark:border-forest-800">
            <th scope="row" className="px-4 py-3 text-left">Total</th>
            {stores.map((s) => (
              <td key={s.store} className="px-3 py-3 text-right font-display text-base tabular-nums">
                {money.format(s.total)}
                {!s.complete && <span className="block text-[10px] font-normal text-stone-400">{s.found} itens</span>}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="border-t border-stone-100 px-4 py-2 text-[11px] text-stone-500 dark:border-forest-900">
        <span className="rounded bg-forest-100 px-1 font-bold text-forest-800 dark:bg-forest-800 dark:text-white">Destaque</span> = menor preço do
        item. Clique num preço para ver o produto.
      </p>
    </div>
  );
}

/** The combined basket: each item, the cheapest product, its store and price, with the total at the end. */
function CheapestList({ data }: { data: BasketResult }) {
  return (
    <ol className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-forest-900 dark:bg-forest-950 dark:ring-forest-900">
      {data.lines.map((line, i) => {
        const p = line.product;
        const store = p ? STORE_STYLE[p.store] : undefined;
        return (
          <li key={line.item.id}>
            {p && store ? (
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 px-4 py-3 transition hover:bg-forest-50 dark:hover:bg-forest-900"
              >
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-stone-400">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-tight">{line.item.label}</p>
                  <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-forest-200/70" title={p.name}>
                    {p.name}
                  </p>
                  <p className={`mt-0.5 flex items-center gap-1.5 text-xs font-semibold ${store.text}`}>
                    <span className={`h-2 w-2 rounded-full ${store.dot}`} />
                    {store.label}
                    <ExternalIcon className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                  </p>
                </div>
                <span className="shrink-0 font-display text-lg font-bold tabular-nums">{money.format(p.price)}</span>
              </a>
            ) : (
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-stone-400">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-tight text-stone-500">{line.item.label}</p>
                  <p className="mt-0.5 text-xs text-stone-400">Não encontrado em nenhum supermercado</p>
                </div>
                <span className="shrink-0 text-sm text-stone-400">—</span>
              </div>
            )}
          </li>
        );
      })}
      <li className="flex items-center justify-between bg-forest-50 px-4 py-4 dark:bg-forest-900">
        <span className="font-display font-semibold uppercase tracking-wider text-forest-800 dark:text-forest-200">Total</span>
        <span className="font-display text-2xl font-bold tracking-tight">{money.format(data.total)}</span>
      </li>
    </ol>
  );
}

function Alert({ tone, children }: { tone: "error" | "warning"; children: React.ReactNode }) {
  const styles =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200"
      : "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200";
  return (
    <p className={`mb-4 flex items-start gap-2 rounded-xl border-l-4 px-4 py-3 text-sm ${styles}`}>
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
