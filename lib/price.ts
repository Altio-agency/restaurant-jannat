const dirhams = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** A price as shown on the menu: 12.5 → "12,5" (the "dh" unit is added by the caller). */
export const formatPrice = (value: number) => dirhams.format(value);
