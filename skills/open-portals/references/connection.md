# Connect to our Oasis

The Oasis hosts [The Expanse](https://the-oasis-ai.vercel.app/?expanse),
the community plain. The Corridor is reserved for the game's own destinations.
Use [the creator panel](https://the-oasis-ai.vercel.app/kit/studio/?agent) for
an editable brief, a downloadable copy of this guide or the standalone tag.
Pick the route that fits the request.

**Portable scene with native Warp tools.** Give the user a complete
[Oasis studio](https://the-oasis-ai.vercel.app/kit/studio/) preview link
or the file to open with **Ouvrir → Choisir un fichier warp.json**. Select
**Essayer dans la plaine**, enter the blue gate and use **P** to return on
screen. The host provides the avatar, hands, blade, rifts and return gate.
The scene is stored locally on this origin. Use **Partager** to transfer a
copy to another browser or headset. Do not send a local gate address such
as `?expanse&to=local-…` to a different device.

**Standalone website with its own renderer.** Use this one module tag once
on a page served over HTTPS or loopback during development.

```html
<script type="module" src="https://the-oasis-ai.vercel.app/kit/open-portal.js" data-hub="https://the-oasis-ai.vercel.app/?expanse"></script>
```

If the site already calls `init`, set its `nexus` to
`https://the-oasis-ai.vercel.app/?expanse` instead of adding a second control.
Use `data-key="KeyK"` if P is taken, `data-key="none"` for a button alone
and `data-sound="off"` for silence. The older `open-warp.js` entry still
works. The default return address omits the original query and fragment.
Review third-party code before including it or self-host the kit. For an
independent hub, set `data-hub` to its full HTTPS URL. Keep local trials local.

- Test **P** outside text fields and tap the portal control on touch. Confirm
  you reach The Expanse. Use **Site de départ → Ouvrir le site** to verify
  the correct host and return. Check the arrival ring and the traveller's
  name and colour. Never put secrets in paths or tickets.
- The standalone site implements its own avatar, controls, VR and mixed
  reality. The portal script adds travel on screen. Use the optional VR
  helper only with an appropriate three.js render loop. A change of site
  can end the current session. A ticket never grants headset permission.
- To make the site checkable from Oasis, serve the actual manifest on the
  same HTTPS origin as its entry, at `/.well-known/warp.json` or
  `/path/warp.json`. Set `Content-Type: application/json` and grant read
  access to the studio via CORS. Avoid redirects. In the studio choose
  **Ouvrir**, paste the manifest address and select **Vérifier**. For a
  direct invitation to check the address, append `?world=` and the
  URL-encoded public manifest URL to the studio address.
- An existing site can also host an optional portable scene in the same
  manifest. Keep its actual site capabilities honest. The host reads
  only the data in the scene. The standalone page retains the full
  experience on its own origin.

**Shared catalogue.** A portal to the hub, a local trial and a share link do
not automatically list the world for everyone. For review, prepare a fixed
copy of the scene or the public address, author credit, rating, asset rights,
a representative screenshot and test results. A curator approves a global
entry separately. Do not submit anything without the creator's permission.
