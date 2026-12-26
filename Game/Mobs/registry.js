// Project Craft — Mobs Registry
// IDs start at 1 within this category. Never reuse removed IDs.
// Entries: { numericId, id, name, ...properties }
export const MOBS = Object.freeze([
  // Future mob definitions go here.
]);

export const mobRegistry = Object.freeze(Object.fromEntries(MOBS.map(entry => [entry.id, entry])));
export const getMob = id => MOBS.find(entry => entry.id === id || entry.numericId === id) ?? null;
export const listMobs = () => [...MOBS];
