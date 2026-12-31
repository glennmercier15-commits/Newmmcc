import React, { type ReactNode } from "react";
import {
  render,
  screen,
  fireEvent,
  cleanup,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Layout } from "./Layout";

const mockLogout = vi.fn().mockResolvedValue(undefined);
let mockLocation = "/";
let mockUser: {
  id: number;
  username: string;
  email: string;
  role: string;
  balance: number;
  isWorker?: boolean;
} | null = null;

vi.mock("wouter", async () => {
  const actual = await vi.importActual<typeof import("wouter")>("wouter");
  return {
    ...actual,
    useLocation: () => [mockLocation, vi.fn()],
    useSearch: () => "",
  };
});

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: mockUser,
    logout: mockLogout,
    isLoading: false,
  }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
    dismiss: vi.fn(),
    toasts: [],
  }),
}));

function renderWithQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("Layout component", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockLocation = "/";
    mockUser = null;
    mockLogout.mockClear();
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("renders children directly without topbar or drawer on public routes (/auth, /terms, /privacy)", () => {
    mockLocation = "/auth";

    renderWithQueryClient(
      <Layout>
        <div data-testid="auth-child">Public Auth Content</div>
      </Layout>
    );

    expect(screen.getByTestId("auth-child")).toBeTruthy();
    expect(screen.queryByTestId("btn-menu")).toBeNull();
  });

  it("displays Log in and Sign up links when the user is unauthenticated on protected routes", () => {
    mockLocation = "/";
    mockUser = null;

    renderWithQueryClient(
      <Layout>
        <div>Home Dashboard</div>
      </Layout>
    );

    expect(screen.getByText("Log in")).toBeTruthy();
    expect(screen.getByText("Sign up")).toBeTruthy();
    expect(screen.queryByTestId("button-open-support-chat")).toBeNull();
  });

  it("formats user balance in dollars, computes avatar initials, and opens/closes navigation drawer", () => {
    mockLocation = "/";
    mockUser = {
      id: 12,
      username: "nexus_admin",
      email: "admin@nexuscc.com",
      role: "admin",
      balance: 25450,
    };

    renderWithQueryClient(
      <Layout>
        <div>Admin Home</div>
      </Layout>
    );

    // $254.50 balance
    expect(screen.getByText("$254.50")).toBeTruthy();
    // Initials "NE" for "nexus_admin"
    expect(screen.getByRole("button", { name: "Open account menu" }).textContent).toBe("NE");

    // Open navigation drawer
    const menuBtn = screen.getByTestId("btn-menu");
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute("aria-expanded")).toBe("true");

    // Close navigation drawer via Escape key
    fireEvent.keyDown(window, { key: "Escape" });
    expect(menuBtn.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens the SupportChat slide-in panel when clicking the topbar Support button", () => {
    mockLocation = "/";
    mockUser = {
      id: 19,
      username: "buyer",
      email: "buyer@nexuscc.com",
      role: "user",
      balance: 5000,
    };

    renderWithQueryClient(
      <Layout>
        <div>Buyer View</div>
      </Layout>
    );

    const panel = screen.getByTestId("panel-support-chat");
    expect(panel.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(screen.getByTestId("button-topbar-support-chat"));
    expect(panel.getAttribute("aria-hidden")).toBe("false");
  });
});
