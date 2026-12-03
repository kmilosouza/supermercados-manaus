"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BasketResult } from "@/lib/basket";
import type { StoreId } from "@/lib/types";
import { AlertIcon, BasketIcon, CloseIcon, ExternalIcon } from "./icons";
import { CITY, money, STORE_ORDER, STORE_STYLE } from "./stores";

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

/** Side panel listing the cheapest "cesta básica" across all stores, with the total at the end. */
export function BasketPanel({ open, onClose, basket }: { open: boolean; onClose: () => void; basket: BasketState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, error, loading } = basket;

  // Sync the native <dialog> with the `open` prop (no React state involved).
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const byStore = data ? storeBreakdown(data) : [];

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()} // click on backdrop
      aria-labelledby="basket-title"
      className="m-0 ml-auto h-full max-h-none w-full max-w-lg bg-transparent p-0 backdrop:bg-forest-950/60 backdrop:backdrop-blur-sm"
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
                <p className="text-sm text-forest-200">Menor preço de cada item em {CITY}</p>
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
              <ul className="space-y-2" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <li key={i} className="h-14 animate-pulse rounded-xl bg-white ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900" />
                ))}
              </ul>
            </>
          )}

          {error && (
            <p className="flex items-start gap-2 rounded-xl border-l-4 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950/60 dark:text-red-200">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          {data && (
            <>
              {data.unavailableStores.length > 0 && (
                <p className="mb-4 flex items-start gap-2 rounded-xl border-l-4 border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  Não foi possível consultar {data.unavailableStores.join(", ")} agora; a cesta pode não ter o menor preço.
                </p>
              )}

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
              </ol>
            </>
          )}
        </div>

        {data && (
          <footer className="border-t border-stone-200 bg-white px-6 py-5 dark:border-forest-900 dark:bg-forest-950">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-sm font-semibold uppercase tracking-wider text-forest-700 dark:text-forest-300">
                  Total
                </p>
                <p className="text-xs text-stone-500">
                  {data.found} de {data.lines.length} itens
                  {data.found < data.lines.length && " (itens não encontrados ficam de fora)"}
                </p>
              </div>
              <p className="font-display text-4xl font-bold tracking-tight text-forest-900 dark:text-sun-400">
                {money.format(data.total)}
              </p>
            </div>
            {byStore.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-forest-200/70">
                {byStore.map((s) => (
                  <li key={s.store} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${STORE_STYLE[s.store].dot}`} />
                    {STORE_STYLE[s.store].label}: {s.count} {s.count === 1 ? "item" : "itens"} · {money.format(s.total)}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-stone-400">
              Atualizado às{" "}
              {new Date(data.generatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. Preços dos sites
              e podem variar na loja.
            </p>
          </footer>
        )}
      </div>
    </dialog>
  );
}

function storeBreakdown(data: BasketResult) {
  const map = new Map<StoreId, { count: number; total: number }>();
  for (const l of data.lines) {
    if (!l.product) continue;
    const s = map.get(l.product.store) ?? { count: 0, total: 0 };
    s.count++;
    s.total += l.product.price;
    map.set(l.product.store, s);
  }
  return STORE_ORDER.filter((id) => map.has(id)).map((id) => ({ store: id, ...map.get(id)! }));
}
