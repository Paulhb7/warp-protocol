// Bundle the skill as a single portable guide for agents without skill support.
import {readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const read = file => readFileSync(new URL('../skills/open-portals/' + file, import.meta.url), 'utf8').trim();
export function buildGuide() {
  const skill = read('SKILL.md');
  const start = skill.indexOf('# Open Portals\n');
  const end = skill.indexOf('## Choose a path');
  if (start < 0 || end < start) throw Error('Missing open-portals introduction.');
  const intro = skill.slice(start, end).trim();
  const routes = `## Choose the deliverable

- For a new world, build a playable 3D site and an editable portable companion
  with the same route, scale, landmarks and light, unless only one is wanted.
  Start from the creator's visual brief. The site can use custom assets,
  interaction, realistic materials and sound. Keep the two outputs separate.
- For a portable-only request, use the scene-1 format below. The host
  supplies travel, hands, the avatar and the glass blade.
- For an existing site, preserve its design and controls. Go directly to
  the connection section and test the round trip. The portal button alone
  cannot provide WebXR sessions for an independent renderer.

Keep the creation private until its creator asks to publish it. Include a
test record that distinguishes simulations, device tests and open questions.`;
  const refs = ['art-direction','connection','portable','integration'].map(name =>
    read('references/' + name + '.md')
      .replace(/^# /, '## ')
      .replace('use the commands in SKILL.md or run the commands below','run the commands below'));
  return [intro,routes,...refs].join('\n\n')+'\n';
}
if(process.argv[1] && import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
  writeFileSync(new URL('../kit/AGENT.md',import.meta.url),buildGuide());
}
