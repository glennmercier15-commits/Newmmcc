import React from "react";
import {
  render,
  screen,
  fireEvent,
  renderHook,
  act,
  cleanup,
} from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { CaptchaChallenge, useCaptcha } from "./CaptchaChallenge";
import { SpiderBrand, SpiderFooter } from "./AuthChrome";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CaptchaChallenge and useCaptcha", () => {
  it("generates a 5-character alphanumeric verification code without ambiguous characters", () => {
    const { result } = renderHook(() => useCaptcha());

    expect(result.current.code).toHaveLength(5);
    expect(result.current.code).toMatch(/^[A-HJ-NP-Zabcdefghjkmnpqrstuvwxyz2-9]{5}$/);
    expect(result.current.tick).toBe(0);
  });

  it("refreshes the captcha code and increments tick when refresh is called", () => {
    const { result } = renderHook(() => useCaptcha());
    const initialTick = result.current.tick;

    act(() => {
      result.current.refresh();
    });

    expect(result.current.code).toHaveLength(5);
    expect(result.current.tick).toBeGreaterThan(initialTick);
  });

  it("renders each character of the captcha code in the SVG and handles user input and refresh", () => {
    const onChange = vi.fn();
    const onRefresh = vi.fn();

    render(
      <CaptchaChallenge
        code="NX789"
        tick={1}
        value=""
        onChange={onChange}
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByRole("img", { name: "Verification code" })).toBeTruthy();
    for (const char of ["N", "X", "7", "8", "9"]) {
      expect(screen.getByText(char)).toBeTruthy();
    }

    const input = screen.getByTestId("input-captcha");
    fireEvent.change(input, { target: { value: "NX789" } });
    expect(onChange).toHaveBeenCalledWith("NX789");

    const refreshBtn = screen.getByTestId("btn-refresh-captcha");
    fireEvent.click(refreshBtn);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("disables the captcha input when disabled prop is true", () => {
    render(
      <CaptchaChallenge
        code="AB234"
        tick={0}
        value="AB"
        onChange={() => {}}
        onRefresh={() => {}}
        disabled
      />
    );

    const input = screen.getByTestId("input-captcha") as HTMLInputElement;
    expect(input.disabled).toBe(true);
  });
});

describe("AuthChrome components (SpiderBrand & SpiderFooter)", () => {
  it("renders SpiderBrand with looping muted video logo linking to /auth", () => {
    const { container } = render(<SpiderBrand />);

    const link = screen.getByRole("link", { name: /AnonymousRoad\.cc home/i });
    expect(link.getAttribute("href")).toBe("/auth");

    const video = container.querySelector("video");
    expect(video).toBeTruthy();
    expect(video?.getAttribute("src")).toContain(".mp4");
    expect(video?.hasAttribute("autoplay")).toBe(true);
    expect(video?.hasAttribute("loop")).toBe(true);
  });

  it("renders SpiderFooter with Privacy Policy and Terms of Service links", () => {
    render(<SpiderFooter className="custom-footer" />);

    const privacyLink = screen.getByRole("link", { name: "Privacy Policy" });
    const termsLink = screen.getByRole("link", { name: "Terms of Service" });

    expect(privacyLink.getAttribute("href")).toBe("/privacy");
    expect(termsLink.getAttribute("href")).toBe("/terms");
  });
});
