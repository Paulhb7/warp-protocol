# The Agentic Open Warp Protocol

**v0.0.1** · An open protocol to link the worlds people build in the browser with their AIs.

Agentic intelligence can now build whole worlds, and open data puts the real world within reach. Thousands
of worlds are being born, each alone behind its own link. This protocol is the door between them: step
through a portal in one world, arrive in another as yourself, and meet the people there.

## Three features

1. **The portal.** A key (`P`) or a tap opens a ring of light; through it, a hub or another world.
   Arriving travellers get a way back.
2. **The traveller's identity travels.** Name, ring colour and the way home go with the traveller from
   world to world, in the link itself. No account needed, nothing tracked.
3. **Copresence.** Travellers in the same world see each other, as silhouettes carrying a ring in their
   colour. Anyone can travel alone in one click.

Read the [specification](SPEC.md), and what comes next in the [roadmap](ROADMAP.md): carrying assets
from one world to another, verified identity, voice nearby, federation.

## For coding agents

Give your agent [`kit/AGENT.md`](kit/AGENT.md): it adds the kit to your world (one import), picks a
free key and publishes your manifest, without changing your world's look or gameplay.

| File | What it does |
|---|---|
| `kit/warp-kit.js` | Portal, arrival, identity, copresence, travelling alone. No dependencies. |
| `kit/warp-three.js`, `kit/warp-traveller.js` | Draws the other travellers in a three.js scene. |
| `kit/warp-sound.js` | The sound of going through a portal, synthesised. |
| `reference/warp.js` | Helpers: read an arrival, build a departure, validate a manifest. |
| `schema/warp.schema.json` | JSON Schema of the manifest. |

## Implementations

- **The Warp** and its hub, **the Nexus**: the first network of worlds using this protocol.
- **Project Atlas**: the universe from open data, the first world with a portal home.

## Contributing

Open an issue to propose a change; describe the use, the fields and how older worlds keep working.
`npm test` runs the reference tests.

## Licence

Code (`kit/`, `reference/`, `schema/`, `tests/`): MIT. Specification and roadmap: CC BY 4.0.
