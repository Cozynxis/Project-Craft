// Register item definitions here when items are implemented.
export const itemRegistry = Object.freeze({});
export const getItem = id => itemRegistry[id] ?? null;
export const listItems = () => Object.values(itemRegistry);
