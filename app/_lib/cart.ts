import { create } from "zustand";

export type CartLine = {
  slug: string;
  quantity: number;
};

type CartState = {
  lines: CartLine[];
  add: (slug: string, quantity?: number) => void;
  setQuantity: (slug: string, quantity: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()((set) => ({
  lines: [],
  add: (slug, quantity = 1) =>
    set((state) => {
      const existing = state.lines.find((line) => line.slug === slug);
      if (existing) {
        return {
          lines: state.lines.map((line) =>
            line.slug === slug
              ? { ...line, quantity: Math.min(line.quantity + quantity, 9) }
              : line,
          ),
        };
      }
      return { lines: [...state.lines, { slug, quantity }] };
    }),
  setQuantity: (slug, quantity) =>
    set((state) => ({
      lines:
        quantity < 1
          ? state.lines.filter((line) => line.slug !== slug)
          : state.lines.map((line) =>
              line.slug === slug
                ? { ...line, quantity: Math.min(quantity, 9) }
                : line,
            ),
    })),
  remove: (slug) =>
    set((state) => ({
      lines: state.lines.filter((line) => line.slug !== slug),
    })),
  clear: () => set({ lines: [] }),
}));
