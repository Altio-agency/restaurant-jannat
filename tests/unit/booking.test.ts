import { describe, expect, it } from "vitest";
import { bookingMessage, orderMessage, whatsappLink } from "@/lib/booking";
import { formatPrice } from "@/lib/price";
import { WHATSAPP_NUMBER } from "@/lib/site";

describe("bookingMessage", () => {
  it("lists every detail the restaurant needs", () => {
    const text = bookingMessage({ name: "  Salma ", date: "2026-12-24", time: "20:30", guests: 4, note: " Anniversaire " });
    expect(text.split("\n")).toEqual([
      "Bonjour Espace Jannat 👋",
      "Je souhaite réserver une table pour 4 personnes.",
      "📅 jeudi 24 décembre à 20:30",
      "👤 Salma",
      "📝 Anniversaire",
    ]);
  });

  it("uses the singular for one guest and skips an empty note", () => {
    const text = bookingMessage({ name: "Omar", date: "2026-12-25", time: "09:00", guests: 1, note: "   " });
    expect(text).toContain("pour 1 personne.");
    expect(text).not.toContain("📝");
  });
});

describe("orderMessage", () => {
  it("names the dish, its number and price", () => {
    expect(orderMessage({ number: "113", name: "Jus de mangue", price: 25 })).toBe(
      "Bonjour Espace Jannat 👋\nJe voudrais commander : n°113 Jus de mangue (25 dh).",
    );
  });
});

describe("whatsappLink", () => {
  it("encodes the text for the restaurant's number", () => {
    const link = whatsappLink("Salut & merci ?");
    expect(link).toBe(`https://wa.me/${WHATSAPP_NUMBER}?text=Salut%20%26%20merci%20%3F`);
  });
});

describe("formatPrice", () => {
  it("uses the French decimal comma and no trailing zeros", () => {
    expect(formatPrice(15)).toBe("15");
    expect(formatPrice(12.5)).toBe("12,5");
  });
});
