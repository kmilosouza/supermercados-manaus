import { CloseIcon, SearchIcon } from "./icons";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  /** "hero": large, on the dark banner. "header": compact, in the top bar. */
  variant?: "hero" | "header";
  autoFocus?: boolean;
}

export function SearchForm({ value, onChange, onSubmit, loading, variant = "header", autoFocus }: Props) {
  const hero = variant === "hero";
  const canSubmit = value.trim().length >= 2 && !loading;
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className={`flex w-full items-center gap-2 bg-white transition focus-within:ring-4 dark:bg-forest-950 ${
        hero
          ? "rounded-2xl p-2 pl-5 shadow-2xl shadow-black/20 focus-within:ring-sun-400/40"
          : "rounded-xl border border-white/10 p-1 pl-3 focus-within:ring-sun-400/30"
      }`}
    >
      <SearchIcon className={`shrink-0 text-forest-500 ${hero ? "h-6 w-6" : "h-4 w-4"}`} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={hero ? "O que você vai comprar hoje?" : "Buscar produto…"}
        aria-label="Produto a buscar"
        autoFocus={autoFocus}
        className={`min-w-0 flex-1 bg-transparent text-forest-950 outline-none placeholder:text-stone-400 dark:text-white ${
          hero ? "py-3 text-lg sm:text-xl" : "py-1.5 text-sm"
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpar busca"
          className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-forest-900 dark:hover:bg-forest-900 dark:hover:text-white"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
      <button
        type="submit"
        disabled={!canSubmit}
        className={`shrink-0 bg-sun-400 font-display font-semibold text-forest-950 transition hover:bg-sun-300 disabled:cursor-not-allowed disabled:opacity-50 ${
          hero ? "rounded-xl px-7 py-3.5 text-base" : "rounded-lg px-4 py-1.5 text-sm"
        }`}
      >
        {loading ? "Buscando…" : "Buscar"}
      </button>
    </form>
  );
}
