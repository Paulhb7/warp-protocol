# The Traveller's assets

| File | What it is |
|---|---|
| `traveller.glb` | The Traveller: a hooded figure in a long cloak, rigged (24 joints), about 12,000 triangles, Draco-compressed, WebP textures. |
| `traveller-moves.glb` | Its moves, on the same skeleton: three idles, walks, runs, jump, wave, look, dance. |
| `warp-traveller.js` | three.js code that loads both, tints the embroidered trim in the traveller's colour, moves the cloak in the wind and plays the right move for the speed. |

| `runner-f.glb`, `runner-m.glb` | The Runner, a second body in two versions: a black suit traced with lines of light, a visor helmet, lit soles. Same skeleton as the Traveller, so it plays the same moves (`traveller-moves.glb`); about 12,000 triangles each. |
| `oasis-sting.mp3` | The Oasis's five-second theme, played on arrival: an excerpt of "Origin", the Warp's own track, synthesised by our code (audio/convergence.js in The Warp). |
| `oasis-view.jpg` | The Oasis seen through its portal (`oasisPortal` in warp-three.js): the Milky Way over the sea. |

The models and moves were generated with Higgsfield (image to 3D, then its animation library) for The
Warp by Paul Barbaste, and reduced and assembled in Blender.

**Licence: to be confirmed** for the Traveller, the Runner and `oasis-view.jpg` (its source is being checked); the sting is ours, like the code. The code in this repository is MIT. The terms under which the Traveller's
model and moves may be reused by other worlds will be stated here before this repository is public;
until then, use them only to try the protocol.
