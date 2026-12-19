# Build a portable scene from a description

1. Keep the requested subject, style and palette. Pick a focal point ahead at
   negative Z, add near landmarks for depth and give visitors a reason to turn
   around. Keep the path from the spawn to the return clear.
2. Start from the example below. Write the file as UTF-8. For repeated structures,
   generate the arrays offline and save only the data. Keep the original file safe.
3. Validate it and repair all errors. **Only have this guide?** Save the
   complete example below as `warp.json` in a new folder. Edit it, then use
   **Ouvrir → Choisir un fichier warp.json** in the [studio](https://oasis.paulbarbaste.com/kit/studio/).
   No download or account is required. The Python example below also makes
   a preview link offline.

With the [GitHub repository](https://github.com/Paulhb7/warp-protocol)
and Node.js 20+, run the following from the repository root. For a copied
skill, set `SKILL` to the directory containing its `SKILL.md`. The scripts
run offline with no dependency installation.

```sh
SKILL="skills/open-portals"
# Only for a blank project. Skip this command when warp.json exists.
node "$SKILL/scripts/world.mjs" new warp.json
# Edit warp.json to describe the requested world before continuing.
node "$SKILL/scripts/world.mjs" check warp.json
node "$SKILL/scripts/world.mjs" review warp.json
node "$SKILL/scripts/world.mjs" oasis warp.json
```

The optional `review` step reports near, middle and distant form counts,
level forms touching the ground and bright accents. Use these as clues.
The `oasis` step prints a preview URL for hosted data or the integration
tag for a standalone site. It submits nothing.

4. Give the user the original file and the complete test URL as a clickable
   link. A URL may be long. When practical, include the URL in a plain text
   file so it cannot be truncated. Open the link in a clean browser and check
   the title and appearance, try the blue gate and come back. Report what you
   actually tested, including whether the headset was simulated.
5. Nothing gets submitted to a public catalogue. Publishing a page, opening a
   public pull request and submitting a world are separate actions that require
   the creator's permission.

## A complete starter file

```json
{
  "warp":"0.0.2",
  "name":"First Light",
  "entry":"https://oasis.paulbarbaste.com/kit/studio/",
  "rating":"everyone",
  "arrival":{"returnPortal":true},
  "portal":{
    "profile":"scene-1",
    "floor":"#162f45",
    "horizon":"#ffc486",
    "zenith":"#101936",
    "forms":[
      {"kind":"ring","at":[0,3,-12],"size":[6,6,0.3],"color":"#f2ba5d","glow":0.55},
      {"kind":"crystal","at":[0,2.7,-12],"size":[1.7,3,1.7],"color":"#65f6fc","motion":"float"}
    ]
  }
}
```

- Limit the file to 65,536 bytes, 1–192 forms, a name of 1–60 characters and
  an accurate rating of `everyone` or `teen`. All colours use six hex digits with #.
  Use the studio entry for a local exercise. A published manifest needs the
  author's actual HTTPS entry on the same origin. Omit `arrival.xr` and
  `arrival.carry` for a file with no standalone implementation.
- Metres, +Y up, looking down −Z. For each shape, supply its centre `at` as
  [x,y,z] with x,z in [−240,240] and y in [0,80]. The three full dimensions in
  `size` must each be in [0.08,60]. Choose `box`, `sphere`, `cylinder`, `cone`,
  `ring` or `crystal` and set `color`. Optional `yaw` and `pitch` are degrees
  from −360 to 360, `glow` ranges from 0 to 1, and `motion` is one of
  `spin`, `float`, `breathe`. Omit motion for static forms.
  The reference host applies pitch about X first, then yaw about Y.
  Positive 90° yaw maps +X to −Z. Crystals are faceted, with highlights.
  The profile does not expose opacity, textures or a glass shader parameter.
- Leave the arrival and the portal behind it clear. For size [w,h,d] and pitch
  p in radians, compute r = hypot(w, |sin(p)| × h + |cos(p)| × d) / 2.
  Require hypot(x,z) ≥ r + 1.6 and hypot(x,z − 3.45) ≥ r + 2.25.
- These forms are decorative. A ring is geometry. The host supplies the
  working portal. No external models, scripts, physics or custom shaders are
  supported in the profile. Do not promise interactions or a live multiplayer
  service on the strength of the scene alone.

## Create a preview link without Node.js

Check the format against [section 7.1](https://oasis.paulbarbaste.com/SPEC.md).
When online, open [the Oasis studio](https://oasis.paulbarbaste.com/kit/studio/) and use **Ouvrir →
Choisir un fichier warp.json**. Fix any errors, then **Partager**. You can
also create the same kind of preview link offline with standard Python 3.
Only use this for a checked scene. The studio validates it again when opened.

```python
import base64, json, pathlib, zlib
studio = "https://oasis.paulbarbaste.com/kit/studio/"
file = pathlib.Path("warp.json")
if file.stat().st_size > 65536:
    raise ValueError("The original warp.json exceeds the file limit")
world = json.loads(file.read_text(encoding="utf-8"))
if world.get("portal", {}).get("profile") != "scene-1":
    raise ValueError("For a standalone site use the module tag")
copy = {k: world[k] for k in ("warp", "name", "rating", "color", "portal") if k in world}
copy.update(entry=studio, arrival={"returnPortal": True})
raw = json.dumps(copy, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
code = base64.urlsafe_b64encode(zlib.compress(raw, 9)).decode().rstrip("=")
if len(raw) > 65536 or len(code) > 20000:
    raise ValueError("Send the file directly instead of a link")
print(studio + "#scene=" + code)
```

A share link contains a copy of the scene. Keep private data out. Saved gates
belong to one browser and one origin. To copy a world from an earlier address,
open it there and choose **Partager**. Follow the generated link to the
[new studio](https://oasis.paulbarbaste.com/kit/studio/) and try the scene to
save it on this device. You can also download and import its `warp.json`.
Opening it shows the studio. Select **Essayer dans la plaine**. On screen,
wait for **Trouver une porte** and the blue gate bearing the world's name.
An early key press during loading can be missed. Click the gate or press
Enter. Check that the view changes to the world you created. Use H for
the avatar, F for the blade and P to return. On a headset, choose
**Entrer en VR** and point at the gate. In
**XR · Chez moi**, start in your room, use B or Y to select **The Expanse**,
then **Trouver une porte** and the scene name. The virtual scene fills the
view once entered. B or Y also offers **Chez moi**. The host handles both
eyes and tracked input when the device, browser and permissions allow it.
The check does not measure frame times or physical comfort.
