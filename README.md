# The Agentic Open Warp Protocol

**v0.0.2** · An open protocol to link the worlds people build in the browser with their AIs.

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

## For coding agents: the skill

The protocol ships as an **Agent Skill**, [`skills/open-warp`](skills/open-warp/SKILL.md): your coding agent
downloads the kit, adds it to your world (one import), picks a free key and publishes your manifest,
without changing your world's look or gameplay. To install it for Claude Code, copy the folder into your
skills (for this project only, use `.claude/skills/` in it instead):

```sh
git clone https://github.com/Paulhb7/warp-protocol
mkdir -p ~/.claude/skills && cp -r warp-protocol/skills/open-warp ~/.claude/skills/
```

Then ask: *"Add the Open Warp Protocol to this world."* Other agents can read the same file, or
[`kit/AGENT.md`](kit/AGENT.md), the guide it is built from.

| File | What it does |
|---|---|
| `kit/warp-kit.js` | Portal control, arrival portal, identity, copresence, travelling alone. No dependencies. |
| `kit/warp-three.js` | Draws the other travellers in a three.js scene; VR (`warpXR`). |
| `kit/warp-traveller.js`, `kit/traveller.glb`, `kit/traveller-moves.glb` | The Traveller: model, moves and the three.js code to walk as it. See [kit/ASSETS.md](kit/ASSETS.md). |
| `kit/warp-sound.js` | The sound of going through a portal, synthesised. |
| `skills/open-warp/SKILL.md` | The skill for coding agents, built from `kit/AGENT.md` (`npm run build:skill`). |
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
