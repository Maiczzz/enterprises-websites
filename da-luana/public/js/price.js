// Used by both the server and the booking page, so the two always agree.

/** Price in cents of one chosen extra, or null if the owner has not set a price. */
export function extraAmount({ price, perPerson = true }, chosen) {
  if (price === null) return null;
  const people = perPerson ? chosen.people ?? 1 : 1;
  return price * people * (chosen.mornings ?? 1) * (chosen.days ?? 1) * (chosen.quantity ?? 1);
}
