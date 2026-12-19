// Offline only. This command never publishes a file, requests a URL or imports world code.
import { realpathSync } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { inspectWorld, MAX_MANIFEST_BYTES } from './warp.mjs';

const studio = 'https://the-warp.vercel.app/kit/studio/';
const oasisStudio = 'https://the-oasis-ai.vercel.app/kit/studio/';
export const oasisScript = '<script type="module" src="https://the-oasis-ai.vercel.app/kit/open-portal.js" data-hub="https://the-oasis-ai.vercel.app/?expanse"></script>';
const example = name => new URL('../assets/' + name + '.json', import.meta.url);

export async function readWorld(file) {
  const info = await stat(file);
  if (!info.isFile() || info.size > MAX_MANIFEST_BYTES) throw Error('Expected a file of at most 65,536 bytes.');
  const bytes = await readFile(file);
  if (bytes.length > MAX_MANIFEST_BYTES) throw Error('Manifest too large.');
  const world = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const result = inspectWorld(world);
  if (result.issues.length) throw Error(result.issues.slice(0, 6).join('\n'));
  if (!['everyone', 'teen'].includes(world.rating)) throw Error('The Expanse accepts everyone or teen.');
  return { world, ...result };
}

export function previewLink(world, {oasis = false} = {}) {
  const target = oasis ? oasisStudio : studio;
  const result = inspectWorld(world);
  if (result.issues.length) throw Error(result.issues[0]);
  if (!result.hosted || !['everyone', 'teen'].includes(world.rating)) {
    throw Error('Preview requires a scene-1 world rated everyone or teen.');
  }
  // An editor copy has no need for the site, ticket, descriptive metadata or relay.
  const {warp, name, rating, color, portal} = world;
  const copy = {warp, name, rating, color, entry: target, arrival: {returnPortal: true}, portal};
  const source = Buffer.from(JSON.stringify(copy));
  if (source.length > MAX_MANIFEST_BYTES) throw Error('Copy exceeds 65,536 bytes. Send warp.json instead.');
  const code = deflateSync(source, {level: 9}).toString('base64url');
  if (code.length > 20000) throw Error('Copy too large for a link. Send warp.json instead.');
  return target + '#scene=' + code;
}

// Geometry gives clues for a visual review. These observations are not
// validity rules. Intentionally abstract and weightless worlds remain valid.
export function artReview(forms) {
  let near = 0, middle = 0, far = 0, behind = 0, glow = 0, moving = 0;
  let grounded = 0, level = 0;
  for (const f of forms) {
    const [x,y,z] = f.at;
    const d = Math.hypot(x,z);
    if (z >= 0) behind++;
    else if (d < 6) near++;
    else if (d < 30) middle++;
    else far++;
    if (f.glow > .31 && Math.min(f.size[0], f.size[1]) > .17) glow++; // halo threshold in the current host
    if (f.motion) moving++;
    if (!f.pitch && !f.motion) {
      level++;
      if (Math.abs(y - f.size[1]/2) <= .03) grounded++;
    }
  }
  return {near,middle,far,behind,grounded,level,glow,moving};
}
function visualNotes(forms) {
  const {near,middle,far,behind,grounded,level,glow,moving}=artReview(forms);
  console.log('Form centres forward · under 6 m %d · 6–30 m %d · 30 m and beyond %d · side or rear %d', near,middle,far,behind);
  console.log('Level still forms touching ground within 3 cm: %d of %d · halo candidates %d · moving forms %d', grounded,level,glow,moving);
  if (!near) console.log('Review near scale. Can the visitor judge size from the ground or a familiar object?');
  if (!behind) console.log('Check the reverse view from the entrance and the line of sight to the exit.');
  if (level && !grounded) console.log('Check supports and ground contact. Elevated and deeply embedded forms can be intentional.');
  if (glow * 3 > forms.length) console.log('Inspect highlights in the headset. Try keeping glow on practical light sources.');
  console.log('Art review only. Inspect the render and compare the eye-level view to a reference.');
}
export async function run(command, path, ...extras) {
  if (extras.length || !['new', 'check', 'link', 'oasis', 'review', 'demo'].includes(command) || (command === 'demo' && path)) {
    throw Error('Usage: node scripts/world.mjs new|check|link|oasis|review [warp.json]   or   node scripts/world.mjs demo');
  }
  const file = command === 'demo' ? example('three-moons') : path || 'warp.json';
  if (command === 'new') {
    await writeFile(file, await readFile(example('first-light')), {flag: 'wx'});
    console.log('Created', file);
    return;
  }
  const {world, hosted, xr, carry} = await readWorld(file);
  if (command === 'review') {
    if (!hosted) throw Error('Review needs a scene-1 file. Inspect standalone materials and geometry in the renderer.');
    visualNotes(world.portal.forms);
    return;
  }
  if (command === 'oasis' && !hosted) {
    console.log(oasisScript);
    console.error('Add once to the page. Test the portal, then choose Site de départ to come back. No public listing created.');
    return;
  }
  if (command !== 'check') {
    console.log(previewLink(world, {oasis:command !== 'link'}));
    return;
  }
  if (hosted) {
    console.log('OK scene-1 · %d shapes · host supplies %s', world.portal.forms.length, carry.join(', '));
    console.log('Test on screen, then in supported VR and mixed reality modes. No public listing created.');
  } else {
    console.log('OK external link · XR claims: %s · capabilities claimed: %s', xr.join(', ') || 'none', carry.join(', ') || 'none');
    console.log('The site supplies the rendering and sessions. No hosted scene.');
  }
  console.log('Local checks only. Test hosting, permissions, controller input, both eyes, comfort and return separately.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  run(...process.argv.slice(2)).catch(error => {
    console.error(error.code === 'EEXIST' ? 'File exists. Choose a new path to keep your work.' : error.message);
    process.exitCode = 1;
  });
}
