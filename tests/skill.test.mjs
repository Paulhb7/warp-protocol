// The skill is the agent guide, packaged: it must be up to date and well formed.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildSkill } from "../scripts/build-skill.mjs";

const skill = readFileSync(new URL("../skills/open-warp/SKILL.md", import.meta.url), "utf8");

test("skills/open-warp/SKILL.md is built from kit/AGENT.md (npm run build:skill)", () => {
  assert.equal(skill, buildSkill(readFileSync(new URL("../kit/AGENT.md", import.meta.url), "utf8")));
});

test("the skill's front matter names it after its folder and describes when to use it", () => {
  const front = skill.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "";
  assert.match(front, /^name: open-warp$/m);
  const description = front.match(/^description: (.+)$/m)?.[1] ?? "";
  assert.ok(description.length > 50 && description.length <= 1024, `description length ${description.length}`);
});
