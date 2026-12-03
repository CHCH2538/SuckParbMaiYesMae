# Issue tracker: Jira

Issues and specs for this repo live in Jira project **`SUC`** (SuckParbMaiYesMae) on `pongpubateagainsttheworld.atlassian.net`. Use the Atlassian MCP Jira tools for every operation. The code itself lives on GitHub, but GitHub Issues are **not** used.

- **cloudId** (required by every Atlassian MCP call): `756e8221-2020-426a-ac0f-4b3299a8a886`
- **Project type**: team-managed (next-gen). Children link to an epic through the `parent` field, not an "Epic Link" field.
- **Issue types**: `Epic`, `Story`, `Task`, `Bug`, `Subtask`. Default to `Task` for tickets and `Bug` for defects.

## Conventions

- **Create an issue**: `createJiraIssue` with `cloudId`, `projectKey: "SUC"`, `issueTypeName`, `summary`, `description` (markdown). Labels go in `additional_fields: { labels: [...] }`; a parent goes in the top-level `parent` param as a key string (`"SUC-7"`).
- **Read an issue**: `getJiraIssue` with the key (e.g. `SUC-12`). Comments come back with it.
- **List / search issues**: `searchJiraIssuesUsingJql`, e.g. `project = SUC AND statusCategory != Done AND labels = "needs-triage" ORDER BY created ASC`.
- **Make an issue a child of a parent**: `parent: "SUC-<n>"` on `createJiraIssue`, or `editJiraIssue` with `fields: { parent: { key: "SUC-<n>" } }` afterwards. A parent must be an `Epic` for `Story`/`Task`/`Bug` children; use `Subtask` only for pieces of a single ticket.
- **Comment on an issue**: `addCommentToJiraIssue`.
- **Apply / remove labels**: `editJiraIssue` with `fields: { labels: [...] }`, the full new array (read the current labels first; the edit replaces, it doesn't merge). Jira labels can't contain spaces and need no up-front creation.
- **Close**: `getTransitionsForJiraIssue`, then `transitionJiraIssue` to the transition whose target status category is Done. For `wontfix`, comment the reason first.
- **Assign**: `atlassianUserInfo` gives the current user's account id; assign with `editJiraIssue` `fields: { assignee: { accountId: "<id>" } }`.

Triage state is a Jira **label** from `triage-labels.md`. Workflow statuses stay at the project defaults (To Do / In Progress / Done).

## Pull requests as a triage surface

**PRs as a request surface: no.** Issues are triaged in Jira only.

## When a skill says "publish to the issue tracker"

Create a Jira issue in `SUC` (see **Create an issue**).

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue**. The user normally passes the key (`SUC-12`); a bare number means `SUC-<number>`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is an epic; its **child** issues are the tickets.

- **Map**: an `Epic` in `SUC` labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body in its description.
- **Child ticket**: a `Task` with `parent` = the map epic, the question in the description, and a `wayfinder:<type>` label (`research`/`prototype`/`grilling`/`task`).
- **Blocking**: `createIssueLink` with link type `Blocks` (`inwardIssue` = the blocker, `outwardIssue` = the blocked ticket). A ticket is unblocked when every "is blocked by" issue is in status category Done.
- **Frontier query**: `searchJiraIssuesUsingJql` with `parent = SUC-<map> AND statusCategory != Done AND assignee IS EMPTY ORDER BY key ASC`, then drop any with an open "is blocked by" link. First remaining wins.
- **Claim**: assign the ticket to the current user (see **Assign**), the session's first write.
- **Resolve**: `addCommentToJiraIssue` with the answer, transition to Done, then append a context pointer (gist + link) to the map epic's Decisions-so-far.
