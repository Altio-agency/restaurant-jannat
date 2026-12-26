import { formatPrice } from "./price";
import { WHATSAPP_NUMBER } from "./site";

export type BookingRequest = {
  name: string;
  /** yyyy-mm-dd, from <input type="date">. */
  date: string;
  /** hh:mm, from <input type="time">. */
  time: string;
  guests: number;
  note?: string;
};

/** The text sent to the restaurant on WhatsApp. Pure, so it can be tested. */
export function bookingMessage({ name, date, time, guests, note }: BookingRequest) {
  const day = new Date(`${date}T00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return [
    "Bonjour Espace Jannat 👋",
    `Je souhaite réserver une table pour ${guests} personne${guests > 1 ? "s" : ""}.`,
    `📅 ${day} à ${time}`,
    `👤 ${name.trim()}`,
    note?.trim() && `📝 ${note.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** A wa.me link that opens WhatsApp with `text` already typed, for `number` (the owner's setting). */
export function whatsappLink(text: string, number: string = WHATSAPP_NUMBER) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** The text sent when a guest taps "Commander" on a dish. */
export function orderMessage(item: { number: string; name: string; price: number }) {
  return ["Bonjour Espace Jannat 👋", `Je voudrais commander : n°${item.number} ${item.name} (${formatPrice(item.price)} dh).`].join("\n");
}
