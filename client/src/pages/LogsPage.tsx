import { useProducts } from "@/hooks/use-products";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ShieldX, Search, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";

const COUNTRY_OPTIONS = [
  { code: "US", label: "USA", match: /\b(?:US|USA|UNITED STATES)\b/i },
  { code: "GB", label: "UK", match: /\b(?:UK|GB|GREAT BRITAIN|UNITED KINGDOM)\b/i },
  { code: "CA", label: "CA", match: /\b(?:CA|CANADA)\b/i },
  { code: "AU", label: "AUS", match: /\b(?:AU|AUS|AUSTRALIA)\b/i },
] as const;

function getProductCountry(product: any) {
  const searchable = [
    product.name,
    product.description,
    ...(product.variants ?? []).map((variant: any) => variant.name),
  ].join(" ");
  return COUNTRY_OPTIONS.find((country) => country.match.test(searchable));
}

function LogProductCard({ product }: { product: any }) {
  const [imgError, setImgError] = useState(false);
  const lowestVariant = product.variants?.length
    ? product.variants.reduce((lowest: any, variant: any) => lowest.price < variant.price ? lowest : variant)
    : null;
  const lowestPrice = lowestVariant?.price ?? 0;
  const country = getProductCountry(product);

  return (
    <Link href={`/product/${encodeURIComponent(product.name)}`}>
      <div
        className="gui-panel flex h-full cursor-pointer flex-col justify-between overflow-hidden p-3 transition-transform hover:-translate-y-0.5"
        data-testid={`card-log-product-${product.id}`}
      >
        <div className="relative flex aspect-[1.586/1] w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border-[2.5px] border-[#232931] bg-[#eef2f6]">
          {product.image && !imgError ? (
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <span className="gui-badge-coin gui-badge-coin-gold h-12 w-12">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
          <p className="line-clamp-2 min-h-[2.5rem] text-center font-display text-base font-bold leading-snug text-[#232931]">
            {product.name}
          </p>
          <div className="gui-btn gui-btn-orange h-10 w-full px-3 text-xs tabular-nums">
            {country && <span className="shrink-0 uppercase">{country.label}</span>}
            {country && <span aria-hidden="true" className="opacity-70">·</span>}
            <span className="truncate">Purchase</span>
            <span aria-hidden="true" className="opacity-70">|</span>
            <span className="shrink-0">{lowestPrice > 0 ? `$${(lowestPrice / 100).toFixed(2)}` : "Free"}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function LogsPage() {
  const { user } = useAuth();
  const { data: products, isLoading, isError } = useProducts();
  const { data: features } = useQuery<{ logs: boolean }>({
    queryKey: ["/api/settings/features"],
  });
  const [search, setSearch] = useState("");
  const [activeCountry, setActiveCountry] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const countryOptions = useMemo(() => {
    const available = new Set((products ?? []).map((product: any) => getProductCountry(product)?.code));
    return COUNTRY_OPTIONS.filter((country) => available.has(country.code));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let result = products ?? [];
    if (activeCountry !== "all") {
      result = result.filter((product: any) => getProductCountry(product)?.code === activeCountry);
    }
    const query = search.trim().toLowerCase();
    if (!query) return result;
    return result.filter((product: any) =>
      product.name.toLowerCase().includes(query) ||
      product.description?.toLowerCase().includes(query) ||
      product.variants?.some((variant: any) => variant.name.toLowerCase().includes(query)) ||
      getProductCountry(product)?.label.toLowerCase().includes(query),
    );
  }, [products, activeCountry, search]);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const visibleProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const changeCountry = (value: string) => {
    setActiveCountry(value);
    setPage(1);
  };

  if (isLoading) {
    return <div className="flex h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-white" /></div>;
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="gui-alert gui-alert-error justify-center">Failed to load logs. Please refresh.</div>
      </div>
    );
  }

  if (features?.logs === false) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center">
        <div className="gui-panel p-8">
          <div className="gui-badge-coin gui-badge-coin-gold mx-auto h-12 w-12">
            <FileText className="h-6 w-6" />
          </div>
          <p className="mt-3 font-display text-lg font-bold text-[#232931]">Logs are currently unavailable</p>
          <p className="mt-1 text-xs font-medium text-[#5c6672]">Please check back later.</p>
        </div>
      </div>
    );
  }

  if (user?.isBanned) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <div className="gui-alert gui-alert-error flex-col gap-2 p-6 text-center">
          <ShieldX className="h-8 w-8" />
          <p className="font-display text-lg font-bold">Account Restricted</p>
          <p className="text-xs font-medium">Your account has been restricted. Contact support if you believe this is an error.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-5 sm:px-6">
      <header className="gui-panel-gold mb-5 p-5 sm:p-6">
        <h1 className="font-display text-3xl font-bold text-[#232931]">Logs Shop</h1>
        <p className="mt-1 text-sm font-semibold text-[#5c3d00]">Browse and filter available log inventory.</p>
      </header>

      <div className="gui-search-wrap mb-4 h-12">
        <input
          type="search"
          placeholder="Search for a product..."
          value={search}
          onChange={(event) => changeSearch(event.target.value)}
          className="gui-search-input text-sm"
          data-testid="input-search-logs"
          aria-label="Search logs"
        />
        <span className="gui-search-icon-slot" aria-hidden="true">
          <Search className="h-5 w-5" />
        </span>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" aria-label="Filter logs by country">
        <button
          type="button"
          onClick={() => changeCountry("all")}
          className={`gui-btn h-9 px-4 text-xs ${activeCountry === "all" ? "gui-btn-orange" : "gui-btn-yellow"}`}
          aria-pressed={activeCountry === "all"}
        >
          All
        </button>
        {countryOptions.map((country) => (
          <button
            key={country.code}
            type="button"
            onClick={() => changeCountry(country.code)}
            className={`gui-btn h-9 px-4 text-xs ${activeCountry === country.code ? "gui-btn-orange" : "gui-btn-yellow"}`}
            aria-pressed={activeCountry === country.code}
          >
            {country.label}
          </button>
        ))}
      </div>

      <section id="log-products" aria-live="polite">
        <div className="mb-4 flex items-center gap-2">
          <span className="font-display text-sm font-bold text-white">Total Found:</span>
          <span className="gui-counter-blue px-2.5 py-0.5 text-xs">{filteredProducts.length}</span>
        </div>
        {filteredProducts.length === 0 ? (
          <div className="gui-panel px-6 py-14 text-center">
            <div className="gui-badge-coin gui-badge-coin-gold mx-auto h-12 w-12">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 font-display text-lg font-bold text-[#232931]">No logs found</p>
            <p className="mt-1 text-xs font-medium text-[#5c6672]">Try another search or check back when inventory is available.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {visibleProducts.map((product: any) => (
                <LogProductCard key={product.id} product={product} />
              ))}
            </div>
            <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Product pages">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="gui-btn gui-btn-yellow h-9 px-3 text-xs"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <span className="gui-btn gui-btn-orange h-9 min-w-9 px-3 text-xs">
                {page}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="gui-btn gui-btn-blue h-9 px-3 text-xs"
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}