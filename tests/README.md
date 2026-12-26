# World Generation V2

- Run `node --test tests/world.test.mjs` for deterministic terrain, negative coordinates, migration, mesh winding/culling, swept player collision and ray traversal.
- Serve the project from localhost and open `tests/storage.html` in a browser to exercise the real IndexedDB implementation, including repeated migration, reloading, air edits and world deletion.
- Manual smoke test: create a new world, walk several chunks in each direction, cross negative coordinates, enter a cave, break and place blocks on chunk borders, save & exit, reopen, and check edits/player position. Change Video → Render Distance while paused and resume. Repeat with an old save.

Worlds have horizontal 16×16 chunks with 128 vertical voxel layers. Only per-voxel changes are persisted; the seed and generator version recreate unchanged terrain. Legacy worlds preserve their original 96×96 region, with a transition to new terrain beyond. Legacy columns above the height limit are rejected rather than silently truncated. Browser storage is local to the origin and can be cleared; it is not a cloud backup.
