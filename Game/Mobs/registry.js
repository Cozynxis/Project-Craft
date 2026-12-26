// Register mob definitions here when mobs are implemented.
export const mobRegistry = Object.freeze({});
export const getMob = id => mobRegistry[id] ?? null;
export const listMobs = () => Object.values(mobRegistry);
