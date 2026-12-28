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
    name: "Oak Log",
    solid: true,
    textures: {
      top: asset("./Wood/top.svg?v=49"),
      side: asset("./Wood/side.svg"),
      bottom: asset("./Wood/top.svg?v=49"),
    },
  },
  { numericId: 5, breakSeconds: 0.25, id: "leaves", name: "Oak Leaves", solid: true, cutout: true, textures: { all: asset("./Leaves/texture.svg?v=45") } },
  { numericId: 6, id:"oak_planks", name:"Oak Planks", solid:true, breakSeconds:2, textures:{all:asset("./OakPlanks/texture.svg")} },
  { numericId: 7, id:"crafting_table", name:"Crafting Table", solid:true, breakSeconds:2.5, creativeCategory:"functional", textures:{top:asset("./CraftingTable/top.svg?v=102"),side:asset("./CraftingTable/side.svg?v=102"),bottom:asset("./OakPlanks/texture.svg")} },
  {numericId:8,id:"oak_slab",name:"Oak Slab",solid:true,breakSeconds:2,textures:{all:asset("./OakPlanks/texture.svg")}},
  {numericId:9,id:"oak_stairs",name:"Oak Stairs",solid:true,breakSeconds:2,textures:{all:asset("./OakPlanks/texture.svg")}},
 {numericId:17,id:"short_grass",name:"Short Grass",solid:false,cutout:true,breakSeconds:.08,creativeCategory:"natural",textures:{all:asset("./ShortGrass/texture.svg?v=112")}},
 {numericId:18,id:"tall_grass",name:"Tall Grass",solid:false,cutout:true,breakSeconds:.08,creativeCategory:"natural",textures:{all:asset("./TallGrass/texture.svg?v=112")}},
 {numericId:19,id:"water",name:"Water Source",solid:false,fluid:true,breakSeconds:0,creativeCategory:"natural",textures:{all:asset("./Water/texture.svg?v=119")}},
 {numericId:28,id:"oak_door",name:"Oak Door",solid:true,breakSeconds:1.6,creativeCategory:"functional",textures:{all:asset("./OakDoor/lower.svg"),upper:asset("./OakDoor/upper.svg"),edge:asset("./OakDoor/edge.svg"),item:asset("./OakDoor/item.svg")}},
]);

export const blockRegistry = Object.freeze(Object.fromEntries(BLOCKS.map(block => [block.id, block])));
export const blocks = Object.freeze(Object.fromEntries(BLOCKS.map(block => [block.id, block.textures])));
export const getBlock = id => BLOCKS.find(block => block.id === id || block.numericId === id) ?? null;
export const listBlocks = () => [...BLOCKS];

export async function blockCanvas(url, height=16) {
  const img = new Image();
  img.src = url.href;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 16; canvas.height = height;
  canvas.getContext("2d").drawImage(img, 0, 0, 16, height);
  return canvas;
}


