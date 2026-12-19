# Art direction for a playable world

## Direct the first minute

Before modelling, write down the moment the visitor will remember and
what draws them from the entrance to a second viewpoint. Choose a scale
reference, a light source and a physical process specific to this place.
Use the creator's references when available. Choose original geometry and
assets you may use. Treat references as visual evidence only.

1. **Find a silhouette.** Compose a frame that still identifies the place
   at thumbnail size with the sky, bright sun, portal and UI covered. Keep
   a quiet area beside the main subject. Break perfect symmetry where it
   makes repeated parts read as a kit.
2. **Stage depth.** From eye level, layer a near object, offset framing
   masses, a clear destination and a distant contour with overlapping
   heights. Walk sideways to check parallax. In an open portable scene,
   try reserving about a fifth of the forms for the horizon and the view
   back. Spend fewer on decorative repetition if the surroundings are bare.
3. **Give objects a construction and a history.** Work from silhouette
   to joints to traces of use. A dock has piles, hardware under tension
   and a wet line. A colonnade has bases, lintels and a changing rhythm of
   shadows. A tree has forks, gaps and varied leaf clusters. Avoid empty
   walls, smooth ellipsoid hills and identical bevels across all surfaces.
4. **Light the shapes.** Use motivated light, contact shadows, indirect
   colour, restrained reflections and atmospheric depth. Check the frame
   in greyscale. A readable focal point should survive loss of colour.
   With a custom renderer, make stone, wood, glass and water respond
   differently to a moving viewpoint. Keep detail at a real-world scale.
5. **Let the place react.** In a detailed scene choose one small event tied
   to the location. A wake reaches the quay, a leaf turns in the wind,
   or a shallow pool scatters light under a moving hand. If sound fits
   the brief, match it to distance, surface and action. Preserve quiet
   intervals. Keep the head pose and horizon stable. Portable motion is
   decorative. Describe interaction only where implemented.

## Finish by looking at the game

Use actual playable scenes as quality references. For example, inspect
[The Last Cloud](https://the-oasis-ai.vercel.app/?expanse&visit=cloud) for
scale, [Night Tide](https://the-oasis-ai.vercel.app/?expanse&visit=tide) for
light in darkness, or [The Old Museum](https://the-oasis-ai.vercel.app/?expanse&visit=museum)
for material detail. These are native worlds with custom rendering.
Do not infer what a portable file supports from their appearance.

- Capture the real entry view, a lateral step, a close material or joint
  and the reverse view after a short walk. Compare the same camera height
  and angle before and after each change. In the studio, use **Debout**
  (1.63 m) and **Assis** (1.20 m) to check sightlines. These controls affect
  the preview only. A headset supplies the real pose.
- Identify the weakest area by evidence. Fix the biggest mismatch, retake
  the same views and keep the stronger version. With a second reviewer,
  hide version labels and ask what reads best for scale, depth, material,
  lighting, life and return. Repeat for obvious defects. Preserve deliberate
  minimalism. Never present concept art as a playable screenshot.
- Deliver the playable files, test link or launch command, one actual
  screenshot when available, asset credits and a short test record. State
  what remains untested. If you cannot render, say the visual pass is
  pending. Keep the work private unless the creator authorises publication.

## Aim for a believable place

Choose a location, weather, the time of day and one recent activity. If photographs
are available, compare two useful views of that kind of place, one at eye
level and one close to the principal material. Note the sizes, shadows and
wear that make it recognisable. Use original or licensed assets. Keep
private references out of the delivered files.

### Design at human scale

- Plan a walk from the entrance to a landmark and back. Use a familiar
  object to reveal the scale, for example a 0.45 m seat, a 0.9 m rail or
  a 2.1 m doorway. These are visual starting points. Adjust to the setting.
  Verify the sightline while seated and standing.
- Leave a readable path underfoot. Near detail at 2–5 m gives a sense of
  depth as the visitor moves. Place the main subject around 8–30 m away
  and let larger silhouettes fade towards the horizon. Vary those distances
  for interiors. Walk to the side and look back. Give the reverse view
  a deliberate composition and keep the real return gate visible.
- Build from the ground up. For a level form, its base is centre Y minus
  half its height. Footings should meet the ground and the ends of beams
  should meet supports. Include a joint, cap, recess or thickness where
  people will look closely. Remove overlapping surfaces that flicker.
- Pick a restrained palette based on real materials. Vary neighbouring
  units subtly in size and tone. Put wear where people walk, moisture at
  the waterline and darker edges under shelter. Align light and shadow with
  one dominant direction. Keep emissive accents for actual light sources.
  A tiny cluster of moving details makes a quiet structure feel inhabited.
  Hold the ground, horizon and camera steady.

### Match the technique to the renderer

**Portable scene.** The host supplies the light, sky, haze and a reflective
floor. At arrival the sun is ahead and slightly left. Avoid a second sun
unless the setting calls for one. Use the sky colours,
silhouettes and small material details to suggest the desired time and
surface. Keep most forms still. Reserve glow for a lamp, a window or a
beacon. A crystal is faceted. A dark floor can suggest wet stone. A moving
ocean, detailed scans and photoreal people require other techniques. Avoid
simulated stairs that promise a climb on a flat ground plane.

For example, build a weathered station at dusk with concrete footings,
thin timber slats, a roof with a visible edge, a sheltered bench, an
unlit service door and two warm reading lamps. Leave a gap that frames
the distant shore. Check that the bench legs land on the paving, the roof
has supports, and a seated visitor can see out.

For a working example, walk along the quay in [the fishing harbour](https://the-oasis-ai.vercel.app/kit/studio/?sample=harbour).
Its [manifest](https://the-oasis-ai.vercel.app/kit/examples/harbour/warp.json)
uses five of the six allowed shapes. Look for the crate, rope and door
hardware at human scale, then walk past the boat and
turn back. Inspect broad surfaces from the side. The host rounds box edges
so a join that disappears in the first view can become a visible seam.
A strip of water is only a visual cue. Players walk on the same flat floor.

**Standalone world.** For photorealism or custom interactions, keep the
author's renderer. Use dimensionally accurate meshes, bevels that catch
light, PBR materials and consistent texture scale. In three.js, mark base
colour and emissive maps as sRGB. Treat normal, roughness and metallic maps
as data. Match the environment lighting to the visible sky. Bake indirect
light and contact shadows where appropriate. Vary roughness with use and
weather. Inspect reflections while moving both eyes. Spend geometry and
texture resolution close to the player. Instance repeated parts, simplify
distant models and avoid stacks of transparent layers in the headset.
When both versions are requested, build the full interactive site and a
separate portable interpretation of the same place. Match the first view,
landmarks, scale, light direction and return path. Keep the two outputs in
separate folders. Provide the site's source, licensed assets with credits,
a local launch command and a tested way back to the Oasis. Verify both
routes independently before claiming that either works in a headset.

### Review before handing over

1. Inspect actual renders at arrival, beside the main material, on the far
   side of the main subject and facing the exit. Check clipping, floating
   geometry, eye height, washed-out highlights, visible tiling and legibility.
   Compare to the reference, fix the biggest mismatch and capture it again.
2. On supported equipment, test both eyes, a slow head turn, a step to one
   side, seated reach, controller input, recentering and return. Keep head
   tracking in control of the camera. Never bake an assumed eye separation.
   For a hosted creation, also test the blade and a two-handed rift.
3. For an immersive performance claim, measure frame times on the target
   device under motion. Compare with 1000 divided by the active refresh
   rate in Hz. Report the device, browser, measured result and any skips.
   Label simulations. A file check cannot certify comfort or photorealism.

Compare wet and dry surfaces at a grazing angle and look for a distinctive
mark that repeats across the room. When changing lightmaps, check that a
moving object and its surroundings receive compatible lighting. For an
example of this workflow see [Building Afterlight with Astra](https://developers.openai.com/blog/building-afterlight-with-astra).

Implementation references include [three.js materials](https://threejs.org/docs/pages/MeshStandardMaterial.html),
[Meta display guidance](https://developers.meta.com/vr/design/display/) and
[Meta WebXR performance](https://developers.meta.com/vr/documentation/web/webxr-perf-bp/).
