// Project Craft — Items Registry
// IDs start at 1 within this category. Never reuse removed IDs.
// Entries: { numericId, id, name, ...properties }
export const ITEMS = Object.freeze([
  // Future item definitions go here.
]);

export const itemRegistry = Object.freeze(Object.fromEntries(ITEMS.map(entry => [entry.id, entry])));
export const getItem = id => ITEMS.find(entry => entry.id === id || entry.numericId === id) ?? null;
export const listItems = () => [...ITEMS];
