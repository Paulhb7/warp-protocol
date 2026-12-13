// Builds skills/open-warp/SKILL.md from kit/AGENT.md, so the skill and the agent guide never drift apart.
// Run: npm run build:skill (the tests check the skill is up to date).
import { readFileSync, writeFileSync } from "node:fs";

const KIT = "https://raw.githubusercontent.com/Paulhb7/warp-protocol/main/kit";
const OASIS = "https://the-oasis-ai.vercel.app/warp/";

export function buildSkill(agent) {
  const body = agent.replace(/^# .*\n+/, "");   // the guide's own title gives way to the skill's
  return `---
name: open-warp
description: Add the Agentic Open Warp Protocol to a browser world (three.js or any engine) so it joins The Warp, a network of worlds linked by rings. Adds a portal control and key that open a ring to the Oasis hub, an arrival ring with a way back, the traveller's name and colour carried from world to world, the /.well-known/warp.json manifest, and optionally copresence, the shared Traveller body and VR. Use when the user wants their world on The Warp or in the Oasis, asks for warp portals between worlds, or mentions the Open Warp Protocol.
---

# The Agentic Open Warp Protocol

Spec, kit and reference relay: https://github.com/Paulhb7/warp-protocol (v0.0.2).

## 0. Get the kit

Download the files next to the world's code (a \`warp/\` folder is fine), from \`${KIT}\`:

- Every world: \`warp-kit.js\`, \`warp-sound.js\`, \`oasis-sting.mp3\`.
- three.js worlds, also: \`warp-three.js\`, \`oasis-view.jpg\`, and for the Traveller \`warp-traveller.js\`,
  \`traveller.glb\`, \`traveller-moves.glb\`.

\`\`\`sh
mkdir -p warp && cd warp
for f in warp-kit.js warp-sound.js oasis-sting.mp3; do curl -fsSLO "${KIT}/$f"; done
\`\`\`

Where the ring leads (\`NEXUS_URL\` below): the hub the user names, or by default the Oasis, \`${OASIS}\`.

${body}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(new URL("../skills/open-warp/SKILL.md", import.meta.url), buildSkill(readFileSync(new URL("../kit/AGENT.md", import.meta.url), "utf8")));
  console.log("skills/open-warp/SKILL.md written");
}
