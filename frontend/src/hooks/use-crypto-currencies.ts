import { useQuery } from "@tanstack/react-query";

export const DEFAULT_CRYPTO_CURRENCIES: string[] = [
  "btc",
  "eth",
  "ltc",
  "usdttrc20",
  "usdterc20",
  "sol",
  "trx",
  "doge",
  "bnb",
  "xmr",
  "bch",
];

export function useCryptoCurrencies() {
  return useQuery<string[]>({
    queryKey: ["/api/payments/crypto/currencies"],
    queryFn: async (): Promise<string[]> => {
      try {
        const response = await fetch("/api/payments/crypto/currencies", {
          credentials: "include",
        });
        if (!response.ok) {
          return DEFAULT_CRYPTO_CURRENCIES;
        }
        const payload = await response.json().catch(() => ({}));
        if (Array.isArray(payload?.currencies) && payload.currencies.length > 0) {
          return payload.currencies as string[];
        }
        return DEFAULT_CRYPTO_CURRENCIES;
      } catch {
        return DEFAULT_CRYPTO_CURRENCIES;
      }
    },
    initialData: DEFAULT_CRYPTO_CURRENCIES,
    staleTime: 5 * 60 * 1000,
  });
}
