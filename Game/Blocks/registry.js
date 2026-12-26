// Project Craft — Block Registry
// Numeric IDs are permanent. Never reuse an ID from a removed block.
// 0 is reserved for air.
const asset = path => new URL(path, import.meta.url);

export const BLOCKS = Object.freeze([
  {
    numericId: 1, breakSeconds: 0.75,
    id: "grass",
    name: "Grass Block",
    solid: true,
    textures: {
      top: asset("./Grass/top.svg"),
      side: asset("./Grass/side.svg"),
      bottom: asset("./Dirt/texture.svg"),
    },
  },
  {
    numericId: 2, breakSeconds: 0.65,
    id: "dirt",
    name: "Dirt",
    solid: true,
    textures: { all: asset("./Dirt/texture.svg") },
  },
  {
    numericId: 3, breakSeconds: 5,
    id: "stone",
    name: "Stone",
    solid: true,
    textures: { all: asset("./Stone/texture.svg") },
  },
  {
    numericId: 4, breakSeconds: 2.5,
    id: "wood",
    name: "Wood Log",
    solid: true,
    textures: {
      top: asset("./Wood/top.svg?v=49"),
      side: asset("./Wood/side.svg"),
      bottom: asset("./Wood/top.svg?v=49"),
    },
  },
  { numericId: 5, breakSeconds: 0.25, id: "leaves", name: "Oak Leaves", solid: true, cutout: true, textures: { all: asset("./Leaves/texture.svg?v=45") } },
]);

export const blockRegistry = Object.freeze(Object.fromEntries(BLOCKS.map(block => [block.id, block])));
export const blocks = Object.freeze(Object.fromEntries(BLOCKS.map(block => [block.id, block.textures])));
export const getBlock = id => BLOCKS.find(block => block.id === id || block.numericId === id) ?? null;
export const listBlocks = () => [...BLOCKS];

export async function blockCanvas(url) {
  const img = new Image();
  img.src = url.href;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  canvas.getContext("2d").drawImage(img, 0, 0, 16, 16);
  return canvas;
}
