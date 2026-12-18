# Applying to jobs

**Exploration in progress.** Today [Apply opens the employer's form](../jobs.md#read-the-details-and-apply). The app has no mode switch, application workspace, generation, form filling or submission automation. The [existing roadmap](../../openspec/roadmap.md#application-packages) covers application packages and manual tracking. This exploration extends that scope to optional automated submission.

## Agreed direction

Someone reviewing Inbox or Jobs can start an application from the posting and continue browsing. Manual use stays available without onboarding or an AI subscription. A user who chooses AI can have the agent prepare a distinct application for each opening in the background.

### Application modes

**Manual is the default.** Show the active mode so people know what clicking Apply will do before they incur AI usage or send anything. The placement of that indicator and the final wording of the optional modes are still open.

During application generation, the candidate should be able to check the same [Usage popover](../settings.md#agent-usage) available in Profile and Settings.

| Working name | What Apply does                                                                        | Who initiates submission                                     |
| ------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Manual       | Open the employer's application page directly. No generation or profile required.      | The candidate on the employer's site                         |
| Draft        | Prepare materials. The candidate can ask the agent to fill the form and send it later. | The candidate requests the action in the app                 |
| Confirm      | Prepare the application and fill the form automatically.                               | The candidate confirms before the agent submits              |
| Automatic    | Prepare, fill and submit the application for the opening the candidate chose.          | The agent, following the user's explicit choice of this mode |

### Prepare for this employer

Start with the actual application form. Discover its sections, questions, constraints, required documents and answer limits. An employer might request a portfolio and two short answers. Another might require a resume and a cover letter. The form determines what to produce.

Use the job description to understand what the person would be expected to accomplish. Research the company's product, stated values, working practices and expectations for applicants. Its visual identity can inform presentation where the requested format allows it.

Select relevant contributions from the [candidate's profile](../profile.md). Keep claims faithful to what the person did. Explain the problem, their decisions and the value of the result in terms a recruiter for this role can understand. A technical detail earns its place when it helps explain the contribution.

### Same work, different emphasis

These illustrative summaries draw on [Gavin Nelson's account of Linear Search](https://nelson.co/work/linear-search). They demonstrate how the same project can answer different hiring needs.

**For a product design opening**

> Designed a search control that let people jump straight to issues and projects from anywhere in Linear's mobile app. The team could address repeated backtracking while keeping the existing toolbar.

**For a design engineering opening**

> Prototyped the mobile search overlay in SwiftUI and Origami Studio. Tuned how it followed a drag and used haptic feedback to signal when releasing would dismiss it.

The original role and contribution stay the same. A candidate who used Rust on a blockchain project could describe the relevant systems work in a Rust application while keeping that project's actual domain clear. A design application might instead draw from an entirely different project.

## Review an application

Work through the employer's form section by section. Show each question alongside its answer and provide sections for requested documents. **Keep preparing the rest of the application** when an answer needs attention. Mark the specific question or section and explain what is missing.

| Section result | Example                                                                                                                    | Effect on Automatic                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Answer ready   | The candidate's employment dates are known.                                                                                | Can submit.                                                  |
| **Suggestion** | The answer describes a real improvement. A measured result could make it stronger.                                         | Can submit the existing answer.                              |
| **Warning**    | The form asks about work authorization in a country the candidate has never discussed. The agent cannot answer accurately. | Require the candidate to review and submit this application. |

Suggestions are optional. A single warning blocks automatic submission for that application, even if every other answer is ready. Draft and Confirm still let the candidate fill available answers, complete gaps themselves or choose to proceed where the employer's form allows it. Manual continues to open the employer's page directly.

The candidate can keep a usable answer, **Regenerate** just that section with instructions, or **Add context** to open a [focused profile conversation](../profile.md#start-an-optional-interview). After a change, reassess that section and leave unrelated answers and documents intact.

### After a warning

Once a warning interrupts Automatic, **resolving it does not resume submission**. Regenerate the affected answer with the new context and show it to the candidate. When all warnings are resolved, let the candidate check the revised answers and choose **Submit application**. This applies to this opening only. The candidate's default mode stays the same.

### Profile changes and saved applications

Editing, moving, adding or deleting profile statements leaves existing drafts and submitted applications unchanged. For an unsubmitted draft, the candidate can explicitly regenerate a selected section using the latest profile. There is no background rewrite of other drafts.

Preserve exactly what was sent, whether the candidate confirmed submission or Automatic completed it. Later profile edits never change the submitted answers or documents. See the [application history design](../../openspec/architecture.md#manual-application-progress).

## Open questions

- Where should the active mode appear, and how should a candidate override it for one job?
- What level of information may the agent send to the employer while preparing a form in Confirm mode?
- If the employer allows a question to be skipped, when should the agent leave it blank without a warning?
- What should the candidate see if submission cannot be confirmed?
- How should a user compare regenerated versions or protect a manually edited answer?
