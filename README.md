# The Agentic Open Warp Protocol

**v0.0.2** · An open protocol to link the worlds people build in the browser with their AIs.

[Create a world](#create-a-world-with-an-agent) · [Get the skill](skills/open-portals) · [Read the guide](kit/AGENT.md)

Agentic intelligence can now build whole worlds, and open data puts the real world within reach. Thousands
of worlds are being born, each alone behind its own link. This protocol is the door between them: step
through a portal in one world, arrive in another as yourself, and meet the people there.

## What a world gets

1. **The portal, always at hand.** A visible ⟁ button (`⟁ Oasis` in The Warp) on every screen, and `P`: a ring of light opens;
   through it, a hub or another world. Arriving travellers get a way back.
2. **The arrival.** Nobody just appears: a ring in the traveller's colour opens onto the world, the
   world already visible inside it. One line of the kit, over any page.
3. **The traveller's identity travels.** Name, ring colour and the way home go with the traveller from
   world to world, in the link itself. No account needed, nothing tracked.
4. **The Traveller.** A hooded body, rigged and animated, its trim in the traveller's colour, that any
   world can lend its visitors, so they explore as the same figure everywhere. Or a world keeps its own.
5. **Copresence, if the world chooses it.** Travellers in the same world see each other, through the
   world's own relay on Cloudflare (one command on a free account). Anyone can travel alone in one click.
6. **VR.** Worlds can open in a headset with WebXR; crossing a portal in VR carries the session on
   where the browser allows it.

Read the [specification](SPEC.md), and what comes next in the [roadmap](ROADMAP.md): carrying assets
from one world to another, verified identity, voice nearby, federation.

## Create a world with an agent

With only a chat window, send your agent the
[complete guide](https://raw.githubusercontent.com/Paulhb7/warp-protocol/main/kit/AGENT.md)
and describe your world. If your agent cannot read links, attach the guide
as a file. You can also use [the online creator](https://the-oasis-ai.vercel.app/kit/studio/?agent).

For a coding agent, [download the repository](https://github.com/Paulhb7/warp-protocol/archive/refs/heads/main.zip)
or clone it to use the [Open Portals skill](skills/open-portals/SKILL.md).
It can build a new 3D world, create a portable `warp.json`, or add travel
to an existing site. For a new design, it asks about optional references
before deciding how the place should look.

> $open-portals Create a lighthouse above a stormy sea. Let the foam glow
> at night. Show me the view from the gallery and give me a way home.

Open this repository in **Codex** and type `$open-portals`, or in
**Claude Code** and type `/open-portals`. The two project directories
point to the same skill. No registry login is needed.

For an existing game, copy the entire [skill folder](skills/open-portals)
into the appropriate location in that project. Keep the scripts and
references together. If your checkout does not support symbolic links,
use a regular copy.

| Agent | Project location |
|---|---|
| Codex | `.agents/skills/open-portals/` |
| Claude Code | `.claude/skills/open-portals/` |
| Agents that take a single file | [Open the full guide](https://raw.githubusercontent.com/Paulhb7/warp-protocol/main/kit/AGENT.md) and attach it to the conversation. |

The skill works on its own. From the project root, a copied skill can
validate a portable file and print a preview link with Node.js 20+.

```sh
node .agents/skills/open-portals/scripts/world.mjs check warp.json
node .agents/skills/open-portals/scripts/world.mjs review warp.json
node .agents/skills/open-portals/scripts/world.mjs oasis warp.json
```

Open the link, choose **Essayer dans la plaine**, enter the blue ring,
then return with **P**. Anyone with a link can see that copy. Saving it
adds a gate on your device. A public catalogue entry requires separate
review. The host provides hands, blade, avatar and rifts for a portable
scene. Independent sites implement their own WebXR controls and sessions.

## Repository guide

| File | What it does |
|---|---|
| `kit/warp-kit.js` | Portal control, arrival portal, identity, copresence, travelling alone. No dependencies. |
| `kit/warp-three.js` | Draws the other travellers in a three.js scene; VR (`warpXR`). |
| `kit/warp-traveller.js`, `kit/traveller.glb`, `kit/traveller-moves.glb` | The Traveller: model, moves and the three.js code to walk as it. See [kit/ASSETS.md](kit/ASSETS.md). |
| `kit/warp-sound.js` | The sound of going through a portal, synthesised. |
| `skills/open-portals/SKILL.md` | The skill and its offline checks. Run `npm run build:skill` to assemble `kit/AGENT.md`. |
| `reference/warp.js` | Helpers: read an arrival, build a departure, validate a manifest. |
| `relay/` | The reference relay for copresence: Cloudflare Workers and Durable Objects, `npx wrangler deploy`. |
| `schema/warp.schema.json` | JSON Schema of the manifest. |

## Implementations

- **The Warp** and its hub, **the Oasis**: the first network of worlds using this protocol.
- **Project Atlas**: the universe from open data, the first world with a portal home.

## Contributing

Come and talk on the Oasis's Discord: https://the-oasis-ai.vercel.app/discord. Open an issue to propose a change; describe the use, the fields and how older worlds keep working.
`npm test` runs the reference tests.

## Licence

Code (`kit/`, `reference/`, `schema/`, `tests/`): MIT. Specification and roadmap: CC BY 4.0.
