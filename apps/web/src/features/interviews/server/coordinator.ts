import "server-only";
import { CodexError } from "@job-board/ai-codex";
import { readProfile } from "@/features/profile/server/service";
import {
  isSourceAuthorized,
  readEvidence,
  SourceError,
  surveySource,
  type ResearchChoice,
} from "@/features/sources/server/service";
import {
  hiddenRepositoryNames,
  isRepositoryHidden,
} from "@/features/sources/server/hidden-repositories";
import { checkResearchReserve } from "@/features/usage/server/reserve";
import { admit, inputFor, interview, responseSchema, type Evidence } from "./interviewer";
import {
  attach,
  leaseMs,
  owned,
  record,
  researchOf,
  startResearch,
  updateSession,
  type Claim,
  type Database,
  type Research,
  type Session,
  type Store,
} from "./store";

const production = {
  generate: interview,
  survey: surveySource,
  read: readEvidence,
  reserve: checkResearchReserve,
};
type Services = typeof production;
const released = { owner: null, leaseUntil: null };
const waiting = { ...released, state: "waiting", task: null, detail: null } as const;

function pause(db: Store, row: Session, research: Research, reason: string) {
  updateSession(db, row.id, { ...waiting, research: { ...research, paused: reason } });
}
function checkpoint(db: Store, row: Session, research: Research, detail: string) {
  updateSession(db, row.id, { research, detail, leaseUntil: Date.now() + leaseMs });
}

function keyOf(choice: ResearchChoice) {
  return choice.sourceId + "/" + choice.key;
}

function advance(plan: Research, choice: ResearchChoice, preferred?: string | null): Research {
  const choices = plan.choices.filter((item) => keyOf(item) !== keyOf(choice));
  if (preferred) choices.sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred));
  return {
    ...plan,
    choices,
    reviewedKeys: [...plan.reviewedKeys, keyOf(choice)],
    reviewed: plan.reviewed + 1,
  };
}

async function survey(
  db: Database,
  claim: Claim,
  services: Services,
  plan: Research,
  sourceId: string,
  signal: AbortSignal,
) {
  let choices: ResearchChoice[] = [];
  let issue = "";
  try {
    choices = await services.survey(db, sourceId, signal, plan.steering);
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    issue = error.message;
  }
  signal.throwIfAborted();
  db.transaction(
    (tx) => {
      const row = owned(tx, claim);
      if (!row) return;
      const latest = researchOf(row);
      if (!latest || latest.steering !== plan.steering) return;
      if (!isSourceAuthorized(tx, sourceId)) {
        choices = [];
        issue = "This source was disconnected.";
      }
      const hidden = new Set(hiddenRepositoryNames(tx));
      const next = choices.filter(
        (choice) =>
          !hidden.has(choice.key.toLowerCase()) && !plan.reviewedKeys.includes(keyOf(choice)),
      );
      const [first] = next;
      const message =
        issue ||
        (first
          ? "Prioritizing " + first.label + " · " + first.reason
          : "No further contributions found for this source.");
      record(tx, row, "progress", message);
      const ordered = [...latest.choices, ...next].sort((a, b) => {
        const matches = (value: string) =>
          latest.steering.toLowerCase().includes(value.toLowerCase());
        return Number(matches(b.key)) - Number(matches(a.key));
      });
      checkpoint(
        tx,
        row,
        { ...latest, pending: latest.pending.slice(1), choices: ordered },
        message,
      );
    },
    { behavior: "immediate" },
  );
}

function skip(db: Store, row: Session, plan: Research, choice: ResearchChoice, reason: string) {
  const message = choice.label + " · " + reason;
  record(db, row, "progress", message);
  // Mark the choice as attempted so it cannot loop, without counting it as reviewed.
  checkpoint(db, row, { ...advance(plan, choice), reviewed: plan.reviewed }, message);
}

async function takeStep(
  db: Database,
  claim: Claim,
  services: Services,
  signal: AbortSignal,
  adapting: boolean,
  startedAt: number,
) {
  const start = owned(db, claim);
  if (!start) return false;
  const plan = start.task === "research" ? researchOf(start) : null;
  let evidence: Evidence | undefined;
  let pending: ResearchChoice[] = [];
  if (plan) {
    // A resumed queue may predate the user's exclusions.
    const hidden = new Set(hiddenRepositoryNames(db));
    plan.choices = plan.choices.filter((choice) => !hidden.has(choice.key.toLowerCase()));
    if (!plan.pending.length && !plan.choices.length) {
      // Even if the last source is unavailable, close the run with a visible
      // result and keep the individual access messages in its activity.
      const summary = plan.reviewed
        ? "Research complete. Reviewed " +
          plan.reviewed +
          (plan.reviewed === 1 ? " item." : " items.")
        : start.detail && plan.sources.length === 1
          ? "Couldn’t review the source. " + start.detail
          : "No sources could be reviewed. See activity for details.";
      record(db, start, "progress", summary, { durationMs: Math.max(0, Date.now() - startedAt) });
      updateSession(db, start.id, { ...waiting, research: null });
      return false;
    }
    const reason = await services.reserve(db, signal, claim.options?.model);
    signal.throwIfAborted();
    const active = owned(db, claim);
    if (!active) return false;
    if (active.version !== start.version) return true;
    if (reason) {
      pause(db, start, plan, reason);
      return false;
    }
    const next = plan.pending[0];
    if (next) {
      await survey(db, claim, services, plan, next, signal);
      return true;
    }
    const [choice, ...remaining] = plan.choices;
    if (!choice) return false;
    if (isRepositoryHidden(db, choice.key)) return true;
    checkpoint(db, start, plan, "Investigating " + choice.label + " · " + choice.reason);
    try {
      const material = await services.read(db, choice, signal);
      evidence = { choice, material };
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      const row = owned(db, claim);
      if (row && researchOf(row)?.steering === plan.steering)
        skip(db, row, plan, choice, error.message);
      return true;
    }
    const reserved = await services.reserve(db, signal, claim.options?.model);
    signal.throwIfAborted();
    const row = owned(db, claim);
    if (!row) return false;
    if (researchOf(row)?.steering !== plan.steering) return true;
    const exclusions = new Set(hiddenRepositoryNames(db));
    if (exclusions.has(choice.key.toLowerCase())) return true;
    pending = remaining.filter((item) => !exclusions.has(item.key.toLowerCase()));
    plan.choices = [choice, ...pending];
    if (!isSourceAuthorized(db, choice.sourceId)) {
      skip(db, row, plan, choice, "Source disconnected.");
      return true;
    }
    if (reserved) {
      pause(db, row, plan, reserved);
      return false;
    }
  }
  const row = owned(db, claim);
  if (!row) return false;
  const input = inputFor(db, row, evidence, claim.sourceIds);
  const reply = responseSchema.parse(
    await services.generate(input, pending, signal, claim.options),
  );
  if (!reply.reply.trim() || reply.reply.length > 8000 || reply.changes.length > 12)
    throw new CodexError("invalid-response");
  signal.throwIfAborted();
  return db.transaction(
    (tx) => {
      const active = owned(tx, claim);
      if (!active) return false;
      if (evidence && plan) {
        if (researchOf(active)?.steering !== plan.steering) return true;
        // Hiding a repository during an in-flight turn also suppresses its reply and suggestions.
        if (isRepositoryHidden(tx, evidence.choice.key)) return true;
        if (!isSourceAuthorized(tx, evidence.choice.sourceId)) {
          skip(tx, active, plan, evidence.choice, "Source disconnected.");
          return true;
        }
      }
      const changed = readProfile(tx).lastManualRevision > input.profile.revision;
      // Resolve only positions from this turn's selection. Never follow a URL supplied
      // by the model or let an evidence pass expand the original authorization.
      if (
        !plan &&
        input.candidate &&
        "requestedSources" in reply &&
        reply.requestedSources.length
      ) {
        const ids = reply.requestedSources
          .map((number) => input.sources[number - 1]?.id)
          .filter((id): id is string => !!id && isSourceAuthorized(tx, id));
        if (!ids.length || changed || active.research) {
          const message = active.research
            ? "Research is paused. Resume it or choose Research sources to start a new review."
            : "Your profile or sources changed. Check your selection and ask again.";
          record(tx, active, "interviewer", message);
          updateSession(tx, active.id, waiting);
          return false;
        }
        updateSession(tx, active.id, {
          task: "research",
          detail: "Reviewing sources…",
          research: startResearch(ids, input.candidate, input.profile.revision),
          leaseUntil: Date.now() + leaseMs,
        });
        return true;
      }
      const changes = admit(tx, active, input, reply);
      const revision = readProfile(tx).revision;
      if (changed) {
        // A stream of edits must not repeatedly spend the candidate's allowance on one question.
        if (adapting) {
          const reason = "Your profile changed again. Continue when you’re ready.";
          if (plan) pause(tx, active, plan, reason);
          else updateSession(tx, active.id, { ...waiting, detail: reason });
          return false;
        }
        record(tx, active, "progress", "Profile updated. Continuing with your correction.", {
          profileRevision: revision,
        });
        updateSession(tx, active.id, {
          detail: "Using your latest changes…",
          leaseUntil: Date.now() + leaseMs,
        });
        return "adapt" as const;
      }
      if (evidence?.material.warning) record(tx, active, "progress", evidence.material.warning);
      const remaining = plan && evidence ? advance(plan, evidence.choice, reply.nextChoice) : null;
      const more =
        !!remaining?.choices.length && !(input.prompt.researchDirection && reply.scopeComplete);
      record(tx, active, more ? "progress" : "interviewer", reply.reply, {
        changes,
        profileRevision: revision,
        ...(!more && { durationMs: Math.max(0, Date.now() - startedAt) }),
      });
      updateSession(tx, active.id, {
        ...(more ? { leaseUntil: Date.now() + leaseMs } : waiting),
        ...(plan ? { research: more ? remaining : null } : {}),
        readyToFinish: !more && reply.readyToFinish,
        profileRevision: revision,
      });
      return more;
    },
    { behavior: "immediate" },
  );
}

export async function runInterview(db: Database, claim: Claim, services: Services = production) {
  if (!owned(db, claim)) return;
  const controller = new AbortController();
  const detach = attach(claim.id, controller);
  try {
    // One authorized run can cross multiple repositories. Leave the cursor available at the boundary.
    const startedAt = Date.now();
    let adapting = false;
    for (let step = 0; step < 40; step++) {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(leaseMs - 10000)]);
      const result = await takeStep(db, claim, services, signal, adapting, startedAt);
      if (!result) return;
      adapting = result === "adapt";
    }
    const row = owned(db, claim);
    const plan = row && researchOf(row);
    if (row && plan && row.task === "research") {
      pause(db, row, plan, "Research paused after a large batch. Resume to continue.");
    } else throw new CodexError("timeout");
  } catch (error) {
    const row = owned(db, claim);
    if (!row) return;
    const message =
      error instanceof CodexError
        ? error.message
        : "This reply was interrupted. Check Codex and retry.";
    const plan = researchOf(row);
    if (
      plan &&
      row.task === "research" &&
      error instanceof CodexError &&
      error.code === "exhausted"
    ) {
      pause(db, row, plan, message);
    } else {
      updateSession(db, row.id, { ...released, state: "interrupted", detail: message });
    }
  } finally {
    detach();
  }
}
