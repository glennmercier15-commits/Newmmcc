import React, { type ReactNode } from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SupportChat } from "./SupportChat";

const mockToast = vi.fn();
let mockAuthUser: { id: number; username: string; email: string; role: string } | null = {
  id: 7,
  username: "nexus_buyer",
  email: "buyer@nexuscc.com",
  role: "user",
};

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: mockToast,
    dismiss: vi.fn(),
    toasts: [],
  }),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: mockAuthUser,
    isLoading: false,
  }),
}));

import { getQueryFn } from "@/lib/queryClient";

function renderWithQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        queryFn: getQueryFn({ on401: "throw" }),
        retry: false,
        gcTime: Infinity,
      },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("SupportChat component", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockToast.mockClear();
    mockAuthUser = {
      id: 7,
      username: "nexus_buyer",
      email: "buyer@nexuscc.com",
      role: "user",
    };
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns null when the user is not authenticated", () => {
    mockAuthUser = null;
    const { container } = renderWithQueryClient(
      <SupportChat open={true} onClose={vi.fn()} />
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders empty state when user has no support tickets and calls onClose on Escape key or close button", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/support") {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/orders") {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    });

    const onClose = vi.fn();
    renderWithQueryClient(<SupportChat open={true} onClose={onClose} />);

    await waitFor(() =>
      expect(screen.getByText("No support tickets yet")).toBeTruthy()
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("button-close-support-chat"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("displays existing tickets with status badges and staff reply indicator, and opens thread view", async () => {
    const sampleTickets = [
      {
        id: 501,
        userId: 7,
        orderId: "ORD-9001",
        subject: "Card Order Issue / Replacement",
        description: "Card declined on first check.",
        imageUrl: "",
        status: "resolved",
        adminMessage: "We have credited a replacement to your account.",
        createdAt: "2026-10-30T08:00:00.000Z",
      },
      {
        id: 502,
        userId: 7,
        orderId: "GENERAL",
        subject: "Deposit & Balance Inquiry",
        description: "Waiting on BTC confirmation.",
        imageUrl: "",
        status: "open",
        adminMessage: null,
        createdAt: "2026-10-30T09:00:00.000Z",
      },
    ];

    globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/support") {
        return new Response(JSON.stringify(sampleTickets), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderWithQueryClient(<SupportChat open={true} onClose={vi.fn()} />);

    await waitFor(() =>
      expect(screen.getByTestId("support-chat-ticket-501")).toBeTruthy()
    );

    expect(screen.getByText("Staff Replied")).toBeTruthy();
    expect(screen.getByText("Resolved")).toBeTruthy();
    expect(screen.getByText("1 open")).toBeTruthy();

    fireEvent.click(screen.getByTestId("support-chat-ticket-501"));

    expect(screen.getAllByText("Ticket #501").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText("We have credited a replacement to your account.")
    ).toBeTruthy();
  });

  it("validates empty message before submitting and submits valid ticket to POST /api/support", async () => {
    const createdTicket = {
      id: 777,
      userId: 7,
      orderId: "ORD-1234",
      subject: "Card Replacement Request",
      description: "Need replacement for order ORD-1234.",
      imageUrl: "",
      status: "open",
      adminMessage: null,
      createdAt: "2026-10-30T10:00:00.000Z",
    };

    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/support" && init?.method === "POST") {
        return new Response(JSON.stringify(createdTicket), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/support") {
        return new Response(JSON.stringify([createdTicket]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/orders") {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              orderId: "ORD-1234",
              totalPrice: 3500,
              createdAt: "2026-10-29T12:00:00.000Z",
              items: [{ product: { name: "Visa Gold" } }],
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    globalThis.fetch = fetchMock;

    renderWithQueryClient(<SupportChat open={true} onClose={vi.fn()} />);

    fireEvent.click(screen.getByTestId("tab-support-new-ticket"));

    // Attempt submit with empty message
    fireEvent.click(screen.getByTestId("button-submit-support-chat"));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Message required",
        variant: "destructive",
      })
    );

    // Fill out form and submit
    fireEvent.change(screen.getByTestId("input-support-chat-subject"), {
      target: { value: "Card Replacement Request" },
    });
    fireEvent.change(screen.getByTestId("textarea-support-chat-message"), {
      target: { value: "Need replacement for order ORD-1234." },
    });

    fireEvent.click(screen.getByTestId("button-submit-support-chat"));

    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Ticket sent to Support Staff",
        })
      )
    );

    await waitFor(() =>
      expect(screen.getAllByText("Ticket #777").length).toBeGreaterThanOrEqual(1)
    );
  });
});
