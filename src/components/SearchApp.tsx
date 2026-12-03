"use client";

import { useMemo, useState } from "react";
import { findDeals } from "@/lib/deals";
import { isFullMatch } from "@/lib/relevance";
import { DEFAULT_DIR, sortProducts, type SortDir, type SortKey } from "@/lib/sort";
import type { Product, SearchResponse, StoreId, StoreResult } from "@/lib/types";
import { BasketPanel, useBasket } from "./BasketPanel";
import { ListPanel } from "./ListPanel";
import { entryKey, useShoppingList } from "./shopping-list";
import { AlertIcon, ArrowDownIcon, ArrowUpIcon, BasketIcon, CheckIcon, ListIcon, ScaleIcon, SearchIcon, TagIcon } from "./icons";
import { ProductRow, ProductRowSkeleton, type Highlight } from "./ProductRow";
import { SearchForm } from "./SearchForm";
import { APP_NAME, CITY, money, STORE_ORDER, STORE_STYLE } from "./stores";

const SUGGESTIONS = ["leite ninho", "arroz tio joão", "feijão carioca", "café", "açúcar", "óleo de soja", "farinha de mandioca", "frango"];

const SORT_LABEL: Record<SortKey, string> = {
  relevance: "Relevância",
  price: "Preço",
  unit: "Preço por kg / L",
  store: "Supermercado",
};

export default function SearchApp() {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [dir, setDir] = useState<SortDir>(DEFAULT_DIR.relevance);
  const [showPartial, setShowPartial] = useState(false);
  const [hidden, setHidden] = useState<Set<StoreId>>(new Set());
  const [basketOpen, setBasketOpen] = useState(false);
  const basket = useBasket();
  const [listOpen, setListOpen] = useState(false);
  const list = useShoppingList();

  function openBasket() {
    basket.load();
    setBasketOpen(true);
  }

  async function runSearch(raw: string) {
    const q = raw.trim();
    if (q.length < 2) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erro na busca");
      setData(body);
      setShowPartial(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na busca");
    } finally {
      setLoading(false);
    }
  }

  const allProducts = useMemo(() => data?.results.flatMap((r) => r.products) ?? [], [data]);
  const partialCount = useMemo(() => allProducts.filter((p) => !isFullMatch(p.relevance)).length, [allProducts]);

  const products = useMemo(() => {
    const visible = allProducts.filter((p) => !hidden.has(p.store) && (showPartial || isFullMatch(p.relevance)));
    return sortProducts(visible, sort, dir);
  }, [allProducts, sort, dir, hidden, showPartial]);

  // Deals are computed on exact matches only, so a partial result never wins "cheapest".
  const deals = useMemo(() => findDeals(products.filter((p) => isFullMatch(p.relevance))), [products]);

  function highlightsFor(p: Product): Highlight[] {
    const h: Highlight[] = [];
    if (deals.cheapest === p) h.push("cheapest");
    if (deals.bestUnit === p) h.push("bestUnit");
    return h;
  }

  function toggleStore(id: StoreId) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function changeSort(key: SortKey) {
    setSort(key);
    setDir(DEFAULT_DIR[key]);
  }

  function reset() {
    setData(null);
    setQuery("");
    setError(null);
    setHidden(new Set());
  }

  const showHero = !data && !loading;
  /** The query of the results on screen (what "+" adds to the list). */
  const searched = data?.query ?? "";
  const storeResults = data
    ? STORE_ORDER.map((id) => data.results.find((r) => r.store === id)).filter((r) => r !== undefined)
    : [];

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-20 bg-forest-900 text-white shadow-lg shadow-forest-950/20">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
          <button onClick={reset} className="flex shrink-0 items-center gap-2.5" aria-label={`${APP_NAME}: voltar ao início`}>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sun-400 text-forest-950">
              <BasketIcon className="h-5 w-5" />
            </span>
            <span className="hidden font-display text-xl font-bold tracking-tight sm:inline">
              {APP_NAME}
              <span className="ml-1.5 text-sm font-medium text-forest-300">{CITY}</span>
            </span>
          </button>
          {!showHero && (
            <div className="ml-auto max-w-lg flex-1">
              <SearchForm value={query} onChange={setQuery} onSubmit={() => runSearch(query)} loading={loading} />
            </div>
          )}
          <button
            onClick={openBasket}
            className={`flex shrink-0 items-center gap-2 rounded-lg border border-sun-400/60 px-3 py-1.5 text-sm font-semibold text-sun-400 transition hover:bg-sun-400 hover:text-forest-950 ${
              showHero ? "ml-auto" : ""
            }`}
          >
            <BasketIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Cesta Básica</span>
            <span className="sm:hidden">Cesta</span>
          </button>
          <button
            onClick={() => setListOpen(true)}
            aria-label={`Minha lista (${list.items.length} produtos)`}
            className="relative flex shrink-0 items-center gap-2 rounded-lg bg-sun-400 px-3 py-1.5 text-sm font-semibold text-forest-950 transition hover:bg-sun-300"
          >
            <ListIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Minha lista</span>
            {list.items.length > 0 && (
              <span className="rounded-full bg-forest-900 px-1.5 text-xs font-bold text-sun-400 tabular-nums">{list.items.length}</span>
            )}
          </button>
        </div>
      </header>

      <BasketPanel open={basketOpen} onClose={() => setBasketOpen(false)} basket={basket} />
      <ListPanel open={listOpen} onClose={() => setListOpen(false)} list={list} />

      <main className="flex-1">
        {showHero ? (
          <Hero
            query={query}
            setQuery={setQuery}
            onSearch={runSearch}
            loading={loading}
            error={error}
            onOpenBasket={openBasket}
            onOpenList={() => setListOpen(true)}
          />
        ) : (
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[240px_1fr]">
            {/* Sidebar: stores + sort */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              {data && (
                <div className="space-y-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900">
                  <StoreFilter results={storeResults} hidden={hidden} onToggle={toggleStore} />
                  <SortControl sort={sort} dir={dir} onSort={changeSort} onFlip={() => setDir((d) => (d === "asc" ? "desc" : "asc"))} />
                </div>
              )}
            </aside>

            <div className="min-w-0">
              {loading && !data ? (
                <div className="h-9 w-72 animate-pulse rounded-lg bg-stone-200 dark:bg-forest-900" />
              ) : data ? (
                <div>
                  <p className="text-sm font-medium text-forest-600 dark:text-forest-300">Resultados para</p>
                  <h1 className="font-display text-3xl font-bold tracking-tight text-forest-950 sm:text-4xl dark:text-white">
                    “{data.query}”
                    <span className="ml-3 align-middle font-sans text-base font-normal text-stone-500">
                      {products.length} {products.length === 1 ? "produto" : "produtos"}
                    </span>
                  </h1>
                </div>
              ) : null}

              {error && <Notice>{error}</Notice>}

              {data?.results
                .filter((r) => r.error)
                .map((r) => (
                  <Notice key={r.store} tone="warning">
                    <strong className="font-semibold">{r.storeName} indisponível no momento:</strong> {r.error}
                  </Notice>
                ))}

              {!loading && (deals.cheapest || deals.bestUnit) && <BestBuy deals={deals} />}

              <section className="mt-6" aria-live="polite" aria-busy={loading}>
                {loading ? (
                  <ul className="space-y-3">
                    {Array.from({ length: 6 }, (_, i) => (
                      <ProductRowSkeleton key={i} />
                    ))}
                  </ul>
                ) : data && products.length === 0 ? (
                  <EmptyState query={data.query} partialOnly={partialCount > 0 && !showPartial} onSuggestion={runSearch} />
                ) : (
                  <ul className="space-y-3">
                    {products.map((p) => (
                      <ProductRow
                        key={`${p.store}-${p.id}`}
                        p={p}
                        highlights={highlightsFor(p)}
                        inList={list.has(entryKey(searched, p))}
                        onAdd={list.full && !list.has(entryKey(searched, p)) ? undefined : () => list.add(searched, p)}
                      />
                    ))}
                  </ul>
                )}

                {!loading && partialCount > 0 && (
                  <button
                    onClick={() => setShowPartial((v) => !v)}
                    className="mt-6 w-full rounded-xl border-2 border-dashed border-stone-300 py-3 text-sm font-medium text-stone-600 transition hover:border-forest-400 hover:text-forest-700 dark:border-forest-800 dark:text-forest-200 dark:hover:border-forest-500"
                  >
                    {showPartial
                      ? "Mostrar apenas resultados exatos"
                      : `Mostrar mais ${partialCount} resultado${partialCount > 1 ? "s" : ""} parcia${partialCount > 1 ? "is" : "l"}`}
                  </button>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      <footer className="bg-forest-950 py-6 text-center text-xs text-forest-200/70">
        Preços obtidos dos sites de cada supermercado para {CITY} (AM) e podem variar na loja.
      </footer>
    </div>
  );
}

function Hero({
  query,
  setQuery,
  onSearch,
  loading,
  error,
  onOpenBasket,
  onOpenList,
}: {
  query: string;
  setQuery: (q: string) => void;
  onSearch: (q: string) => void;
  loading: boolean;
  error: string | null;
  onOpenBasket: () => void;
  onOpenList: () => void;
}) {
  return (
    <>
      <section className="leaf-pattern bg-forest-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-28 sm:pt-24">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-sun-400">
            {CITY} · Amazonas
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-6xl">
            Encontre o menor preço <span className="text-sun-400">antes de sair de casa.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-forest-100/80 text-balance">
            Compare em segundos os preços, as promoções e o preço por kg ou litro nos supermercados de {CITY}.
          </p>

          <div className="mt-10 max-w-3xl">
            <SearchForm value={query} onChange={setQuery} onSubmit={() => onSearch(query)} loading={loading} variant="hero" autoFocus />
          </div>

          {error && (
            <div className="max-w-3xl">
              <Notice>{error}</Notice>
            </div>
          )}

          <div className="mt-6 flex max-w-3xl flex-wrap items-center gap-2">
            <span className="mr-1 text-sm text-forest-200/80">Mais buscados:</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => onSearch(s)}
                className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white ring-1 ring-white/15 transition hover:bg-sun-400 hover:text-forest-950 hover:ring-sun-400"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-10 w-full max-w-6xl px-4 pb-16 sm:px-6">
        <div className="mb-4 grid gap-4 md:grid-cols-2">
        <button
          onClick={onOpenBasket}
          className="group flex w-full items-center gap-4 rounded-2xl bg-sun-400 p-5 text-left text-forest-950 shadow-lg shadow-forest-950/10 transition hover:bg-sun-300"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest-900 text-sun-400">
            <BasketIcon className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className="block font-display text-xl font-bold">Cesta Básica</span>
            <span className="block text-sm text-forest-900/80">
              Veja quanto custa a cesta básica montando cada item no supermercado mais barato de {CITY}.
            </span>
          </span>
          <span className="hidden font-display text-sm font-semibold transition group-hover:translate-x-1 sm:block">Ver cesta →</span>
        </button>
        <button
          onClick={onOpenList}
          className="group flex w-full items-center gap-4 rounded-2xl bg-white p-5 text-left text-forest-950 shadow-lg shadow-forest-950/10 ring-1 ring-stone-200 transition hover:ring-forest-400 dark:bg-forest-950 dark:text-white dark:ring-forest-900"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest-700 text-white">
            <CheckIcon className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className="block font-display text-xl font-bold">Minha lista</span>
            <span className="block text-sm text-stone-500 dark:text-forest-200/80">
              Escolha seus produtos e descubra quanto a lista custa em cada supermercado, e combinando.
            </span>
          </span>
          <span className="hidden font-display text-sm font-semibold transition group-hover:translate-x-1 sm:block">Montar lista →</span>
        </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {STORE_ORDER.map((id) => (
            <div
              key={id}
              className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-lg shadow-forest-950/5 ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900"
            >
              <span className={`h-10 w-1.5 rounded-full ${STORE_STYLE[id].edge}`} />
              <div>
                <p className="font-display font-semibold text-forest-950 dark:text-white">{STORE_STYLE[id].label}</p>
                <p className="text-xs text-stone-500">Preços de {CITY}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function StoreFilter({
  results,
  hidden,
  onToggle,
}: {
  results: StoreResult[];
  hidden: Set<StoreId>;
  onToggle: (id: StoreId) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-forest-700 dark:text-forest-300">
        Supermercados
      </legend>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
        {results.map((r) => {
          const style = STORE_STYLE[r.store];
          const on = !hidden.has(r.store);
          const count = r.products.filter((p) => isFullMatch(p.relevance)).length;
          return (
            <label
              key={r.store}
              title={r.error}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition hover:bg-forest-50 dark:hover:bg-forest-900"
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(r.store)}
                className="h-4 w-4 rounded accent-forest-600"
              />
              <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
              <span className={`flex-1 ${on ? "text-forest-950 dark:text-white" : "text-stone-400 line-through"}`}>{style.label}</span>
              {r.error ? (
                <AlertIcon className="h-4 w-4 text-amber-500" />
              ) : (
                <span className="text-xs tabular-nums text-stone-500">{count}</span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function SortControl({
  sort,
  dir,
  onSort,
  onFlip,
}: {
  sort: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  onFlip: () => void;
}) {
  return (
    <fieldset>
      <div className="mb-3 flex items-center justify-between">
        <legend className="font-display text-sm font-semibold uppercase tracking-wider text-forest-700 dark:text-forest-300">
          Ordenar
        </legend>
        <button
          type="button"
          onClick={onFlip}
          aria-label={`Ordem ${dir === "asc" ? "crescente" : "decrescente"}. Clique para inverter.`}
          title={dir === "asc" ? "Crescente" : "Decrescente"}
          className="flex items-center gap-1 rounded-md bg-forest-50 px-2 py-1 text-xs font-semibold text-forest-700 transition hover:bg-forest-100 dark:bg-forest-900 dark:text-forest-200"
        >
          {dir === "asc" ? <ArrowUpIcon className="h-3.5 w-3.5" /> : <ArrowDownIcon className="h-3.5 w-3.5" />}
          {dir === "asc" ? "Crescente" : "Decrescente"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
        {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
          <label
            key={k}
            className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition ${
              sort === k
                ? "bg-forest-700 font-medium text-white"
                : "text-forest-950 hover:bg-forest-50 dark:text-white dark:hover:bg-forest-900"
            }`}
          >
            <input type="radio" name="sort" value={k} checked={sort === k} onChange={() => onSort(k)} className="sr-only" />
            {SORT_LABEL[k]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function BestBuy({ deals }: { deals: ReturnType<typeof findDeals> }) {
  const items: { icon: React.ReactNode; label: string; value: string; product: Product }[] = [];
  if (deals.cheapest) {
    items.push({ icon: <TagIcon className="h-4 w-4" />, label: "Menor preço", value: money.format(deals.cheapest.price), product: deals.cheapest });
  }
  if (deals.bestUnit?.unitPrice) {
    const u = deals.bestUnit.unitPrice;
    items.push({ icon: <ScaleIcon className="h-4 w-4" />, label: `Melhor preço por ${u.unit}`, value: `${money.format(u.value)}/${u.unit}`, product: deals.bestUnit });
  }
  return (
    <div className="mt-6 overflow-hidden rounded-2xl bg-sun-400 text-forest-950 shadow-sm">
      <p className="px-5 pt-4 font-display text-sm font-bold uppercase tracking-wider">Melhor compra</p>
      <div className="grid divide-forest-950/10 sm:grid-cols-2 sm:divide-x">
        {items.map((it) => (
          <a
            key={it.label}
            href={it.product.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-5 pb-4 pt-2 transition hover:bg-sun-300"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-900 text-sun-400">{it.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold">{it.label}</p>
              <p className="truncate text-sm">
                {it.product.name} · {STORE_STYLE[it.product.store].label}
              </p>
            </div>
            <span className="shrink-0 font-display text-xl font-bold">{it.value}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

function Notice({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "warning" }) {
  const styles =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200";
  return (
    <p className={`mt-4 flex items-start gap-2 rounded-xl border-l-4 px-4 py-3 text-left text-sm ${styles}`}>
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function EmptyState({
  query,
  partialOnly,
  onSuggestion,
}: {
  query: string;
  partialOnly: boolean;
  onSuggestion: (q: string) => void;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-white px-6 py-16 text-center ring-1 ring-stone-200 dark:bg-forest-950 dark:ring-forest-900">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest-50 text-forest-500 dark:bg-forest-900">
        <SearchIcon className="h-7 w-7" />
      </span>
      <p className="mt-4 font-display text-lg font-semibold">
        {partialOnly ? `Nenhum produto contém todas as palavras de “${query}”` : `Nenhum produto encontrado para “${query}”`}
      </p>
      <p className="mt-1 text-sm text-stone-500">
        {partialOnly ? "Veja os resultados parciais abaixo ou tente uma busca mais simples." : "Experimente outra busca:"}
      </p>
      {!partialOnly && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.slice(0, 4).map((s) => (
            <button
              key={s}
              onClick={() => onSuggestion(s)}
              className="rounded-lg bg-forest-50 px-3 py-1.5 text-sm text-forest-800 transition hover:bg-sun-400 hover:text-forest-950 dark:bg-forest-900 dark:text-forest-100"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
