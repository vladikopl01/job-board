import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { text } from "node:stream/consumers";

const [, , command, ...args] = process.argv;
assert.equal(command, "exec");
const schema = JSON.parse(readFileSync(args[args.indexOf("--output-schema") + 1], "utf8"));
const prompt = JSON.parse((await text(process.stdin)).replace(/^user: /u, ""));
let reply;
if (prompt.selectedSources.length) {
  assert.equal(args[args.indexOf("--model") + 1], "selected-model");
  assert.ok(args.includes('model_reasoning_effort="high"'));
  const linkedin = prompt.selectedSources.find(
    (source) => source.label === "https://www.linkedin.com/in/sam/",
  );
  assert.ok(linkedin);
  assert.equal(prompt.history.at(-1).text, "Please check my LinkedIn profile for my job titles.");
  assert.equal(prompt.evidence?.text ?? null, prompt.researchDirection ? "Engineer" : null);
  reply = {
    reply: prompt.evidence ? "You worked as an engineer." : "Checking LinkedIn.",
    readyToFinish: false,
    nextChoice: null,
    scopeComplete: false,
    changes: [],
    ...(!prompt.evidence && { requestedSources: [linkedin.number] }),
  };
} else {
  assert.equal(prompt.evidence, null);
  assert.deepEqual(prompt.profile, []);
  const quote = "I built the recovery tool.";
  assert.deepEqual(prompt.history, [{ role: "candidate", text: quote }]);
  reply = {
    reply: "Who used the recovery tool?",
    readyToFinish: false,
    nextChoice: null,
    scopeComplete: false,
    changes: [
      {
        action: "add",
        section: "Projects",
        group: null,
        title: null,
        statementId: null,
        startDate: null,
        endDate: null,
        text: "Built the recovery tool.",
        basis: "explicit",
        quote,
      },
    ],
  };
  assert.deepEqual(
    schema.properties.changes.items.required.toSorted(),
    Object.keys(reply.changes[0]).toSorted(),
  );
}
assert.deepEqual(schema.required.toSorted(), Object.keys(reply).toSorted());
for (const event of [
  { type: "turn.started" },
  { type: "item.completed", item: { type: "agent_message", text: JSON.stringify(reply) } },
  { type: "turn.completed" },
])
  process.stdout.write(JSON.stringify(event) + "\n");
