import { Link } from "wouter";
import { useState } from "react";
import type { Product, Variant } from "@shared/schema";

interface ProductWithVariants extends Product {
  variants: (Variant & { stockCount: number })[];
}

export function ProductCard({ product }: { product: ProductWithVariants }) {
  const lowestPriceVariant = product.variants.length > 0
    ? product.variants.reduce((a, b) => a.price < b.price ? a : b)
    : null;
  const lowestPrice = lowestPriceVariant?.price ?? 0;
  const comparePrice = lowestPriceVariant?.comparePrice ?? null;
  const [imgError, setImgError] = useState(false);

  return (
    <Link href={`/product/${encodeURIComponent(product.name)}`}>
      <div
        className="gui-panel group flex h-full cursor-pointer flex-col justify-between overflow-hidden p-2.5 transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 min-[380px]:p-3 sm:p-3.5"
        data-testid={`card-product-${product.id}`}
      >
        <div className="relative aspect-[1.586/1] w-full shrink-0 overflow-hidden rounded-xl border-[2px] border-[#232931] bg-[#fff4d4]">
          {product.image && !imgError ? (
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="font-display text-3xl font-bold text-[#c99616]">{product.name?.charAt(0)?.toUpperCase()}</span>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-1 flex-col justify-between gap-2 pt-0.5">
          <p className="line-clamp-2 flex min-h-[2.25rem] items-center justify-center text-center font-display text-xs font-bold leading-snug text-[#232931] min-[380px]:text-sm">
            {product.name}
          </p>

          <button
            type="button"
            className="gui-btn gui-btn-orange flex min-h-10 w-full items-center justify-between gap-2 px-3 text-xs tabular-nums"
          >
            <span className="truncate">Buy Now</span>
            <span className="flex shrink-0 items-center gap-1.5">
              {comparePrice && comparePrice > lowestPrice && (
                <span className="text-[10px] line-through opacity-75">${(comparePrice / 100).toFixed(2)}</span>
              )}
              {lowestPrice > 0 && <span>${(lowestPrice / 100).toFixed(2)}</span>}
            </span>
          </button>
        </div>
      </div>
    </Link>
  );
}
