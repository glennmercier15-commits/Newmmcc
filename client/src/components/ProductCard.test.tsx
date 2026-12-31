import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { ProductCard } from "./ProductCard";

afterEach(() => {
  cleanup();
});

const baseProduct = {
  id: 101,
  name: "Visa Signature Card",
  description: "High-balance signature card",
  image: "https://example.com/visa.png",
  category: "Cards",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

describe("ProductCard component", () => {
  it("renders product name, image, and encoded product link", () => {
    const product = {
      ...baseProduct,
      variants: [
        {
          id: 1,
          productId: 101,
          name: "Standard",
          price: 2500,
          comparePrice: null,
          stockCount: 5,
          minQuantity: 1,
          warranty: null,
          createdAt: new Date(),
        },
      ],
    };

    render(<ProductCard product={product} />);

    expect(screen.getByTestId("card-product-101")).toBeTruthy();
    expect(screen.getByText("Visa Signature Card")).toBeTruthy();
    expect(screen.getByText("$25.00")).toBeTruthy();

    const img = screen.getByRole("img", { name: "Visa Signature Card" });
    expect(img.getAttribute("src")).toBe("https://example.com/visa.png");

    const link = screen.getByTestId("card-product-101").closest("a");
    expect(link?.getAttribute("href")).toBe("/product/Visa%20Signature%20Card");
  });

  it("selects and displays the lowest price across multiple variants", () => {
    const product = {
      ...baseProduct,
      variants: [
        {
          id: 1,
          productId: 101,
          name: "Gold",
          price: 4500,
          comparePrice: null,
          stockCount: 2,
          minQuantity: 1,
          warranty: null,
          createdAt: new Date(),
        },
        {
          id: 2,
          productId: 101,
          name: "Starter",
          price: 1299,
          comparePrice: 1999,
          stockCount: 8,
          minQuantity: 1,
          warranty: null,
          createdAt: new Date(),
        },
        {
          id: 3,
          productId: 101,
          name: "Pro",
          price: 2999,
          comparePrice: null,
          stockCount: 4,
          minQuantity: 1,
          warranty: null,
          createdAt: new Date(),
        },
      ],
    };

    render(<ProductCard product={product} />);

    expect(screen.getByText("$12.99")).toBeTruthy();
    expect(screen.getByText("$19.99")).toBeTruthy();
  });

  it("hides comparePrice when it is less than or equal to the lowest price", () => {
    const product = {
      ...baseProduct,
      variants: [
        {
          id: 1,
          productId: 101,
          name: "Equal Compare",
          price: 2000,
          comparePrice: 2000,
          stockCount: 3,
          minQuantity: 1,
          warranty: null,
          createdAt: new Date(),
        },
      ],
    };

    render(<ProductCard product={product} />);

    const prices = screen.getAllByText("$20.00");
    expect(prices).toHaveLength(1);
  });

  it("handles products with an empty variants array without crashing", () => {
    const product = {
      ...baseProduct,
      variants: [],
    };

    render(<ProductCard product={product} />);

    expect(screen.getByText("Visa Signature Card")).toBeTruthy();
    expect(screen.getByText("Buy Now")).toBeTruthy();
    expect(screen.queryByText(/\$/)).toBeNull();
  });

  it("renders uppercase initial fallback when image URL is empty or fails to load", () => {
    const productWithBrokenImg = {
      ...baseProduct,
      name: "mastercard elite",
      variants: [],
    };

    render(<ProductCard product={productWithBrokenImg} />);

    const img = screen.getByRole("img", { name: "mastercard elite" });
    fireEvent.error(img);

    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("M")).toBeTruthy();
  });

  it("URL-encodes special characters in product names for navigation links", () => {
    const product = {
      ...baseProduct,
      id: 202,
      name: "Chase & Amex #1 / Pack",
      image: "",
      variants: [],
    };

    render(<ProductCard product={product} />);

    const link = screen.getByTestId("card-product-202").closest("a");
    expect(link?.getAttribute("href")).toBe(
      "/product/Chase%20%26%20Amex%20%231%20%2F%20Pack"
    );
  });
});
