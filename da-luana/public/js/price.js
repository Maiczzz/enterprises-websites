// Used by both the server and the booking page, so the two always agree.

/** Price in cents of one chosen extra, or null if the owner has not set a price. */
export function extraAmount({ price }, chosen) {
  if (price === null) return null;
  return price * (chosen.people ?? 1) * (chosen.mornings ?? 1) * (chosen.days ?? 1) * (chosen.quantity ?? 1);
}
