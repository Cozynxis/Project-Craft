# Source architecture

Keep new systems in focused modules. game.js coordinates lifecycle and world state; main.js coordinates menus. Player/FirstPersonArm.js owns viewmodel rendering, Inventory/ItemDrops.js owns dropped items, World/BlockCracks.js owns damage artwork. Pass dependencies explicitly; dispose resources on world exit. Extract further systems incrementally, preserving behavior.
