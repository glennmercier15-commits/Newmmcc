import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Check, ChevronDown, Columns3, Search, WalletCards } from "lucide-react";

type Deposit = {
  id: string;
  orderId?: string | null;
  type: "crypto" | "cashapp" | "venmo" | "chime" | "zelle" | "applepay";
  amount: number;
  status: string;
  paymentId?: string;
  checkoutUrl?: string;
  paymentNote?: string;
  createdAt: string;
};

const COLUMNS = [
  { id: "orderId", label: "Order ID" },
  { id: "depositId", label: "Deposit ID" },
  { id: "amount", label: "Amount" },
  { id: "status", label: "Status" },
  { id: "txnId", label: "Txn ID" },
  { id: "createdAt", label: "Created At" },
] as const;

type ColumnId = (typeof COLUMNS)[number]["id"];
const INITIAL_COLUMNS: Record<ColumnId, boolean> = {
  orderId: true,
  depositId: true,
  amount: true,
  status: true,
  txnId: true,
  createdAt: true,
};

function money(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dateLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    completed: "Paid",
    fulfilled: "Paid",
    delivering: "Paid",
    waiting_payment: "Waiting",
    unpaid: "Waiting",
    pending: "Pending",
    underpaid: "Underpaid",
    failed: "Failed",
    expired: "Expired",
    refunded: "Refunded",
    cancelled: "Cancelled",
    manual_accept: "Manual Accept",
  };
  return labels[status.toLowerCase()] ?? status.replace(/[_-]/g, " ");
}

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (["completed", "fulfilled", "delivering", "paid"].includes(normalized)) {
    return "border-[#232931] bg-[#f7be2b] text-[#232931]";
  }
  if (["failed", "expired", "refunded", "cancelled"].includes(normalized)) {
    return "border-[#232931] bg-[#f05d30] text-white";
  }
  if (normalized === "underpaid") return "border-[#232931] bg-[#2ca6ea] text-white";
  return "border-[#232931] bg-[#ffdc66] text-[#232931]";
}

export default function MyDepositsPage() {
  const { data: pageSettings } = useQuery<{ pages?: Record<string, boolean> }>({
    queryKey: ["/api/settings/features"],
    staleTime: 30000,
  });
  const { data: deposits, isLoading, isError, refetch } = useQuery<Deposit[]>({
    queryKey: ["/api/deposits"],
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columns, setColumns] = useState(INITIAL_COLUMNS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const statuses = useMemo(
    () => Array.from(new Set((deposits ?? []).map((deposit) => deposit.status))).sort((a, b) => a.localeCompare(b)),
    [deposits],
  );
  const filteredDeposits = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (deposits ?? []).filter((deposit) => {
      const matchesSearch = !query
        || deposit.id.toLowerCase().includes(query)
        || deposit.orderId?.toLowerCase().includes(query)
        || deposit.paymentId?.toLowerCase().includes(query);
      const matchesStatus = statusFilter === "all" || deposit.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [deposits, search, statusFilter]);
  const visibleColumns = COLUMNS.filter((column) => columns[column.id]);
  const allVisibleSelected = filteredDeposits.length > 0
    && filteredDeposits.every((deposit) => selectedIds.includes(deposit.id));

  function toggleRow(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleAllRows() {
    if (allVisibleSelected) {
      const visible = new Set(filteredDeposits.map((deposit) => deposit.id));
      setSelectedIds((current) => current.filter((id) => !visible.has(id)));
    } else {
      setSelectedIds((current) => Array.from(new Set([...current, ...filteredDeposits.map((deposit) => deposit.id)])));
    }
  }

  function cellValue(deposit: Deposit, column: ColumnId) {
    switch (column) {
      case "orderId":
        return <span className="font-mono text-xs font-bold text-[#232931]">{deposit.orderId || deposit.id}</span>;
      case "depositId":
        return <span className="font-mono text-xs text-[#4b5563]">{deposit.paymentId || "—"}</span>;
      case "amount":
        return <span className="font-display font-bold tabular-nums text-[#232931]">{money(deposit.amount)}</span>;
      case "status":
        return <span className={`inline-flex whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-xs font-bold ${statusTone(deposit.status)}`}>{statusLabel(deposit.status)}</span>;
      case "txnId":
        return <span className="font-mono text-xs text-[#6b7280]">—</span>;
      case "createdAt":
        return <span className="whitespace-nowrap text-xs font-medium text-[#4b5563]">{dateLabel(deposit.createdAt)}</span>;
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 pb-12 pt-6 sm:px-6">
      <header className="mb-6">
        <h1 className="gui-canvas-title text-3xl font-bold">My Deposits</h1>
        <p className="gui-canvas-subtitle mt-1 text-sm font-medium">View and manage your deposit history</p>
      </header>

      <section aria-label="Deposit history">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(220px,1fr)_200px]">
            <label className="block min-w-0">
              <span className="mb-1 block font-display text-xs font-bold uppercase text-white">Search</span>
              <span className="gui-search-wrap h-11">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by order ID..."
                  className="gui-search-input text-sm"
                />
                <span className="gui-search-icon-slot">
                  <Search className="h-4 w-4" />
                </span>
              </span>
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block font-display text-xs font-bold uppercase text-white">Status</span>
              <span className="relative block">
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="gui-input h-11 w-full appearance-none px-3 pr-9 text-sm font-semibold"
                >
                  <option value="all">All Statuses</option>
                  {statuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#232931]" />
              </span>
            </label>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setColumnsOpen((open) => !open)}
              aria-expanded={columnsOpen}
              className="gui-btn gui-btn-yellow h-11 px-4 text-xs"
            >
              <Columns3 className="h-4 w-4" />
              Columns
              <ChevronDown className={`h-4 w-4 transition-transform ${columnsOpen ? "rotate-180" : ""}`} />
            </button>
            {columnsOpen && (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-10 cursor-default"
                  aria-label="Close columns menu"
                  onClick={() => setColumnsOpen(false)}
                />
                <div className="gui-panel-gold absolute right-0 top-[calc(100%+6px)] z-20 min-w-[175px] p-1.5">
                  {COLUMNS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setColumns((current) => ({ ...current, [id]: !current[id] }))}
                      className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-bold text-[#232931] hover:bg-white/60"
                      aria-pressed={columns[id]}
                    >
                      <span className="grid h-4 w-4 place-items-center rounded border-2 border-[#232931] bg-[#2f3742] text-[#ffdc66]">
                        {columns[id] && <Check className="h-3 w-3" />}
                      </span>
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="gui-panel overflow-hidden">
          {isLoading ? (
            <div className="space-y-0" aria-label="Loading deposits">
              <div className="h-12 animate-pulse border-b-[2.5px] border-[#232931] bg-[#f7be2b]/50" />
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-12 animate-pulse border-b border-neutral-200 bg-white" />
              ))}
            </div>
          ) : isError ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
              <p className="font-display text-lg font-bold text-[#232931]">Deposits could not be loaded</p>
              <p className="mt-1 text-xs font-medium text-[#5c6672]">Please try again in a moment.</p>
              <button type="button" onClick={() => void refetch()} className="gui-btn gui-btn-orange mt-4 h-9 px-5 text-xs">
                Retry
              </button>
            </div>
          ) : filteredDeposits.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
              <div className="gui-badge-coin gui-badge-coin-gold mb-3 h-12 w-12">
                <WalletCards className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#232931]">
                {(deposits ?? []).length === 0 ? "No deposits found" : "No matching deposits"}
              </h2>
              <p className="mt-1 max-w-md text-xs font-medium text-[#5c6672]">
                {(deposits ?? []).length === 0
                  ? "You haven't made any deposits yet."
                  : "Try adjusting your search or status filter."}
              </p>
              {(deposits ?? []).length === 0 && pageSettings?.pages?.deposit !== false && (
                <Link href="/deposit" className="gui-btn gui-btn-orange mt-4 h-10 px-5 text-xs">
                  Create a Deposit
                </Link>
              )}
            </div>
          ) : visibleColumns.length === 0 ? (
            <div className="flex min-h-[200px] items-center justify-center px-6 text-center text-xs font-semibold text-[#5c6672]">
              Choose at least one column to view your deposit records.
            </div>
          ) : (
            <div className="max-w-full overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="h-12 border-b-[2.5px] border-[#232931] bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] font-display text-xs font-bold uppercase text-[#232931]">
                    <th className="w-12 px-4">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllRows}
                        aria-label="Select all visible deposits"
                        className="h-4 w-4 cursor-pointer accent-[#f05d30]"
                      />
                    </th>
                    {visibleColumns.map(({ id, label }) => (
                      <th key={id} className="whitespace-nowrap px-4 py-2">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredDeposits.map((deposit) => (
                    <tr key={deposit.id} className="h-12 border-b border-[#e5e9f0] last:border-b-0 hover:bg-[#fffdf5]">
                      <td className="px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(deposit.id)}
                          onChange={() => toggleRow(deposit.id)}
                          aria-label={`Select deposit ${deposit.id}`}
                          className="h-4 w-4 cursor-pointer accent-[#f05d30]"
                        />
                      </td>
                      {visibleColumns.map(({ id }) => (
                        <td key={id} className="max-w-[300px] whitespace-nowrap px-4 py-2.5">{cellValue(deposit, id)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {!isLoading && !isError && filteredDeposits.length > 0 && (
          <div className="mt-3 flex items-center justify-between gap-3 text-xs font-bold text-white">
            <span>{filteredDeposits.length} {filteredDeposits.length === 1 ? "deposit" : "deposits"}</span>
            {selectedIds.length > 0 && <span>{selectedIds.length} selected</span>}
          </div>
        )}
      </section>
    </main>
  );
}
