"use client";

import { useState } from "react";
import { matchesItem, type BasketItem, type BasketResult } from "@/lib/basket";
import { MAIN_PRODUCTS } from "@/lib/catalog";
import { MAX_LIST_ITEMS, MAX_QTY } from "@/lib/list";
import { isFullMatch } from "@/lib/relevance";
import type { Product, SearchResponse } from "@/lib/types";
import { Alert, ComparisonSkeleton, ComparisonView, SidePanel } from "./Comparison";
import { CheckIcon, CloseIcon, ListIcon, MinusIcon, PlusIcon, SearchIcon, TrashIcon } from "./icons";
import { entryKey, mainKey, toRequest, useShoppingList, type ListEntry } from "./shopping-list";
import { money, STORE_STYLE } from "./stores";
import { StoreLogo } from "./StoreLogo";

const MAX_RESULTS = 12;

type ShoppingList = ReturnType<typeof useShoppingList>;

/** Signature of what was compared, to know when the result no longer matches the list. */
const signature = (items: ListEntry[]) => items.map((e) => `${e.key}x${e.qty}`).join(",");

/** "Minha lista": search products, build a list, then compare its cost per store and combined. */
export function ListPanel({ open, onClose, list }: { open: boolean; onClose: () => void; list: ShoppingList }) {
  const [view, setView] = useState<"edit" | "result">("edit");
  const [result, setResult] = useState<{ sig: string; data: BasketResult } | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const sig = signature(list.items);
  const upToDate = result?.sig === sig;

  async function compare() {
    setView("result");
    if (upToDate || list.items.length === 0) return;
    setComparing(true);
    setCompareError(null);
    try {
      const res = await fetch("/api/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toRequest(list.items)),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Não foi possível comparar a lista agora.");
      setResult({ sig, data: body });
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : "Não foi possível comparar a lista agora.");
    } finally {
      setComparing(false);
    }
  }

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="Minha lista"
      subtitle="Monte sua lista e veja quanto custa em cada supermercado, e combinando"
      icon={<ListIcon className="h-5 w-5" />}
    >
      {view === "edit" ? (
        <>
          <MainProducts list={list} />
          <ProductSearch list={list} />
          <ListEditor list={list} />
          <div className="sticky bottom-0 -mx-6 mt-6 border-t border-stone-200 bg-[var(--background)] px-6 py-4 dark:border-forest-900">
            <button
              onClick={compare}
              disabled={list.items.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sun-400 px-4 py-3 font-display text-lg font-bold text-forest-950 shadow-sm transition hover:bg-sun-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-sun-400"
            >
              <SearchIcon className="h-5 w-5" />
              Buscar preços
              {list.items.length > 0 && (
                <span className="rounded-full bg-forest-900 px-2 py-0.5 text-xs font-semibold text-sun-400">
                  {list.items.length} {list.items.length === 1 ? "produto" : "produtos"}
                </span>
              )}
            </button>
            <p className="mt-1.5 text-center text-[11px] text-stone-500">
              {list.items.length === 0
                ? "Marque ou busque produtos para montar sua lista."
                : "Preço em cada supermercado e combinando, com quanto você economiza."}
            </p>
          </div>
        </>
      ) : (
        <>
          <button
            onClick={() => setView("edit")}
            className="mb-4 text-sm font-semibold text-forest-700 hover:text-forest-900 dark:text-sun-300 dark:hover:text-sun-200"
          >
            ← Editar lista
          </button>
          {comparing && <ComparisonSkeleton stores={5} rows={Math.min(list.items.length, 8)} />}
          {compareError && <Alert tone="error">{compareError}</Alert>}
          {!comparing && result && <ComparisonView data={result.data} />}
        </>
      )}
    </SidePanel>
  );
}

/** "Produtos principais": common products the user ticks; each has fixed matching rules and pack size. */
function MainProducts({ list }: { list: ShoppingList }) {
  const ticked = MAIN_PRODUCTS.filter((i) => list.has(mainKey(i.id))).length;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold uppercase tracking-wider text-forest-700 dark:text-forest-300">Produtos principais</h3>
        <span className="text-xs text-stone-500">{ticked > 0 ? `${ticked} marcados` : "Marque o que você precisa"}</span>
      </div>
      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {MAIN_PRODUCTS.map((item) => {
          const checked = list.has(mainKey(item.id));
          return (
            <li key={item.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm ring-1 transition ${
                  checked
                    ? "bg-forest-50 font-semibold text-forest-900 ring-forest-500 dark:bg-forest-900 dark:text-white"
                    : "bg-white ring-stone-200 hover:ring-forest-300 dark:bg-forest-950 dark:ring-forest-900"
                } ${!checked && list.full ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && list.full}
                  onChange={() => list.toggleMain(item)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                    checked ? "border-forest-600 bg-forest-600 text-white" : "border-stone-300 dark:border-forest-700"
                  }`}
                >
                  {checked && <CheckIcon className="h-3.5 w-3.5" />}
                </span>
                {item.label}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Search box: shows matching products from every store, each one can be added to the list. */
function ProductSearch({ list }: { list: ShoppingList }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ query: string; products: Product[]; covered: BasketItem[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (q.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const body: SearchResponse & { error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erro na busca");
      const all = body.results.flatMap((r) => r.products).filter((p) => isFullMatch(p.relevance));
      // Products a main item already covers are not repeated here: the user ticks that item instead.
      const coveredBy = (p: Product) => MAIN_PRODUCTS.find((item) => matchesItem(item, p));
      const covered = [...new Set(all.map(coveredBy).filter((i) => i !== undefined))];
      const products = all
        .filter((p) => !coveredBy(p))
        .sort((a, b) => a.price - b.price)
        .slice(0, MAX_RESULTS);
      setFound({ query: q, products, covered });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro na busca");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <h3 className="mt-8 font-display text-sm font-bold uppercase tracking-wider text-forest-700 dark:text-forest-300">Outros produtos</h3>
      <p className="mt-1 text-xs text-stone-500">Não está nos produtos principais? Busque aqui (ex.: bolacha, ovos, papel higiênico).</p>
      <form onSubmit={search} role="search" className="mt-2 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Buscar produto para a lista</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex.: leite ninho, arroz tio joão 5kg"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 dark:border-forest-800 dark:bg-forest-950"
          />
        </label>
        <button
          type="submit"
          disabled={loading || text.trim().length < 2}
          className="rounded-xl bg-forest-700 px-4 text-sm font-semibold text-white transition hover:bg-forest-800 disabled:opacity-50"
        >
          {loading ? "Buscando…" : "Buscar"}
        </button>
      </form>

      {error && (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {found && found.covered.length > 0 && (
        <div className="mt-3 rounded-xl bg-sun-400/15 px-4 py-3 text-sm ring-1 ring-sun-400/50">
          <p className="text-forest-900 dark:text-sun-200">Também está nos produtos principais:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {found.covered.map((item) => {
              const checked = list.has(mainKey(item.id));
              return (
                <button
                  key={item.id}
                  onClick={() => !checked && list.toggleMain(item)}
                  disabled={checked || list.full}
                  className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 ring-1 ring-forest-200 transition hover:ring-forest-500 disabled:opacity-70 dark:bg-forest-950 dark:text-white dark:ring-forest-800"
                >
                  {checked ? <CheckIcon className="h-3.5 w-3.5" /> : <PlusIcon className="h-3.5 w-3.5" />}
                  {item.label}
                  {checked && <span className="font-normal text-stone-500">· marcado</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {found && (found.products.length > 0 || found.covered.length === 0) && (
        <div className="mt-3">
          {found.products.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum produto encontrado para “{found.query}”. Tente outras palavras.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-stone-500">
                {found.covered.length > 0 ? "Outras opções: escolha" : "Escolha"} o produto. A lista compara as palavras “{found.query}” no
                tamanho de embalagem escolhido em todos os supermercados.
              </p>
              <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-forest-900 dark:bg-forest-950 dark:ring-forest-900">
                {found.products.map((p) => (
                  <SearchResult key={`${p.store}:${p.id}`} p={p} query={found.query} list={list} />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function SearchResult({ p, query, list }: { p: Product; query: string; list: ShoppingList }) {
  const store = STORE_STYLE[p.store];
  const inList = list.has(entryKey(query, p));
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white p-1">
        {p.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- remote store images, no optimization needed
          <img src={p.imageUrl} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium leading-snug">{p.name}</p>
        <p className={`mt-0.5 flex items-center gap-1.5 text-xs font-semibold ${store.text}`}>
          <StoreLogo store={p.store} size="xs" />
          {store.label}
          <span className="font-normal text-stone-500">· {money.format(p.price)}</span>
        </p>
      </div>
      <AddButton inList={inList} disabled={!inList && list.full} onClick={() => list.add(query, p)} />
    </li>
  );
}

/** "Adicionar" / "Na lista" button, shared by the list panel and the search results. */
export function AddButton({ inList, disabled, onClick, compact }: { inList: boolean; disabled?: boolean; onClick: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? `A lista pode ter até ${MAX_LIST_ITEMS} produtos` : inList ? "Na lista: clique para somar mais um" : "Adicionar à minha lista"}
      aria-label={inList ? "Na lista: somar mais um" : "Adicionar à minha lista"}
      className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
        inList
          ? "bg-forest-100 text-forest-800 hover:bg-forest-200 dark:bg-forest-800 dark:text-white"
          : "bg-sun-400 text-forest-950 hover:bg-sun-300"
      }`}
    >
      {inList ? <CheckIcon className="h-3.5 w-3.5" /> : <PlusIcon className="h-3.5 w-3.5" />}
      {!compact && (inList ? "Na lista" : "Adicionar")}
    </button>
  );
}

/** The list itself: quantity and removal of each product. */
function ListEditor({ list }: { list: ShoppingList }) {
  // What "Limpar lista" removed, so it can be undone.
  const [cleared, setCleared] = useState<ListEntry[] | null>(null);

  function clear() {
    setCleared(list.clear());
  }

  function undo() {
    if (cleared) list.restore(cleared);
    setCleared(null);
  }

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-bold uppercase tracking-wider text-forest-700 dark:text-forest-300">
          Sua lista {list.items.length > 0 && <span className="text-stone-400">({list.items.length})</span>}
        </h3>
        {list.items.length > 0 && (
          <button
            onClick={clear}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-50 dark:text-red-300 dark:ring-red-900 dark:hover:bg-red-950"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Limpar lista
          </button>
        )}
      </div>

      {cleared && cleared.length > 0 && (
        <div role="status" className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-forest-900 px-4 py-2.5 text-sm text-white">
          <span>
            Lista limpa: {cleared.length} {cleared.length === 1 ? "produto removido" : "produtos removidos"}.
          </span>
          <span className="flex items-center gap-3">
            <button onClick={undo} className="font-semibold text-sun-400 hover:text-sun-300">
              Desfazer
            </button>
            <button onClick={() => setCleared(null)} aria-label="Fechar aviso" className="text-white/60 hover:text-white">
              <CloseIcon className="h-4 w-4" />
            </button>
          </span>
        </div>
      )}

      {list.items.length === 0 ? (
        <p className="mt-2 rounded-2xl border-2 border-dashed border-stone-200 px-4 py-8 text-center text-sm text-stone-500 dark:border-forest-900">
          Sua lista está vazia. Marque os produtos principais, busque outros acima, ou use o botão <strong>+</strong> nos
          resultados da busca.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-100 rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-forest-900 dark:bg-forest-950 dark:ring-forest-900">
          {list.items.map((e) => (
            <li key={e.key} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-tight">{e.label}</p>
                <p className="mt-0.5 truncate text-xs text-stone-500" title={e.example?.name}>
                  {e.example ? `ex.: ${e.example.name}` : "Produto principal · qualquer marca neste tamanho"}
                </p>
              </div>
              <div className="flex items-center rounded-lg ring-1 ring-stone-200 dark:ring-forest-800">
                <button
                  onClick={() => list.setQty(e.key, e.qty - 1)}
                  disabled={e.qty <= 1}
                  aria-label={`Diminuir quantidade de ${e.label}`}
                  className="p-1.5 text-stone-500 transition hover:text-forest-900 disabled:opacity-30 dark:hover:text-white"
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-label="Quantidade">
                  {e.qty}
                </span>
                <button
                  onClick={() => list.setQty(e.key, e.qty + 1)}
                  disabled={e.qty >= MAX_QTY}
                  aria-label={`Aumentar quantidade de ${e.label}`}
                  className="p-1.5 text-stone-500 transition hover:text-forest-900 disabled:opacity-30 dark:hover:text-white"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                onClick={() => list.remove(e.key)}
                aria-label={`Remover ${e.label}`}
                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
