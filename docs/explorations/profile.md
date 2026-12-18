# Profile interview design notes

[Profile and interviews](../profile.md) describes the implemented workflow. The examples below explain what makes a contribution useful when exploring [tailored applications](applications.md). Employer research currently uses an explicitly supplied public page. Discovering employers’ pages from a candidate’s work history remains a possible extension.

## Interview examples

**Illustrative interview**

> **Agent** — I found several changes to the checkout cache during your time on the payments team. What was going wrong before that work?
>
> **Candidate** — During sales, people sometimes had to refresh the page to see the right total.
>
> **Agent** — Which part of the fix did you work on?
>
> **Candidate** — I changed when we invalidated the cached total. Another engineer handled the browser update.
>
> **Agent** — How did you know the change worked?

If the candidate remembers a support issue that stopped recurring, that can be a useful result. A precise percentage is optional. The agent can research supporting details without asking the candidate to prove each statement.

## Editing during an interview

For example, the interviewer asks how the candidate built an offline search index. The candidate edits **Search** to explain that they designed the offline experience and a teammate built the index. The interviewer can now ask, “How did you show people which results they could still open offline?”

## Future applications

- Capture the candidate's explicit statements automatically. The agent can suggest interpretations without requiring approval for every sentence. Keep uncertainty visible and avoid presenting guesses as facts.
- Preserve real job titles, individual responsibility and team credit. Describe mentoring or architectural decisions under the person's actual title, even when they demonstrate leadership. Never invent outcomes or metrics to strengthen a description.
- Treat personal wording as context. A blunt comment about previous colleagues might prompt a question about what good collaboration looks like. Write the resulting preference in language appropriate for that employer. Preserve the meaning and avoid copying private remarks into answers.
- Use one body of candidate context without asking people to classify every detail into disclosure levels.

When an [application section needs context](applications.md#review-an-application), let the candidate add it there and regenerate that section. Reusable facts from the conversation can enrich the profile for future applications.

Use maintained facts for new applications. Leave [existing applications](applications.md#profile-changes-and-saved-applications) intact when a candidate updates their profile.

## Interview history references

The [implementation](../../openspec/architecture.md#profile-workspace-and-application-packages) uses bounded local history and one completed reply per turn. The following references informed the paging and rendering decisions.

T3 Code [writes messages by thread](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/server/src/orchestration-v2/ProjectionStore.ts#L3619-L3646) in its [SQLite database](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/server/src/persistence/Sqlite.ts#L130-L181). It [limits the opening page by turns, items and bytes](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/server/src/orchestration-v2/threadHistoryPaging.ts#L20-L50) and [loads earlier pages on scroll](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/web/src/components/chat/MessagesTimeline.tsx#L1232-L1264).

[Streaming text updates the assistant's row](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/web/src/components/chat/ThreadTimeline.tsx#L14-L20). [Recycling offscreen rows](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/apps/web/src/components/chat/MessagesTimeline.tsx#L2070-L2075) reduces rendering work, but [loading older pages can still grow memory use](https://github.com/pingdotgg/t3code/blob/9ae849054188f9e9c10a08e207f339dc38f08046/packages/client-runtime/src/state/threads.ts#L178-L189).

## Writing references

These examples illustrate the kind of detail the agent should uncover. They are references for writing and interviewing, separate from a candidate's own evidence.

- [Vlad Moroz on Radix Colors](https://vladmoroz.com/) describes a tool he built to adjust many color scales together. Ask about useful internal work a customer would never see.
- [Rauno Freiberg on the Next.js website](https://rauno.me/craft/nextjs) explains how inconsistent rendering led him to rebuild an illustration in code. Ask what constraint shaped the choice and why the detail mattered.
- [Gavin Nelson on Linear Search](https://nelson.co/work/linear-search) separates a mobile navigation problem, his design and prototyping work, and the search infrastructure built by another team. The [application examples](applications.md#same-work-different-emphasis) show how the same work can support different roles.
