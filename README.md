# OAuth Runway

OAuth launch guides for developers building agent integrations. The curated library covers three different launch gates: GitHub organization approval, Slack workspace and Marketplace distribution, and Gmail scope-sensitive verification. The live research agent accepts a provider name or public HTTPS docs URL and streams the stages of its investigation.

## Run locally

Requires Node.js 22 or later and internet access for live research. No dependencies or API key are required.

```sh
npm start
```

Open [the local site](http://localhost:4173). To reproduce the demo, open GitHub, Slack, and Gmail to compare launch paths. Enter **Linear** or **https://linear.app/developers/oauth-2-0-authentication** under Research an app. Open the resulting guide, download its Markdown, and reopen its copied link in another tab. Try an invented provider name to see how the tool reports missing evidence. An optional server-side `BRAVE_SEARCH_API_KEY` improves discovery.

`npm run build` produces the Sites-compatible Worker at `dist/server/index.js`. `node --check dist/server/index.js` checks the generated module.

## Product decisions

- The provider OAuth app registers the client. An auth configuration stores the client's settings and scopes. Each user authorizes and receives a separate connection. Check Composio-managed OAuth first when the defaults fit. Plan a reconnect if you later replace the client.
- Show the first useful connection separately from the launch gate. Tell developers which waits come from providers, which depend on customer administrators, and which are planning estimates. Start with one action and the least scope that supports it.
- The curated and generated guides use the same shape. A 100-app library would add one reusable record per app and a source recheck cadence for volatile rules such as review timing, scope classifications, and install limits. Live drafts stay independently shareable until someone verifies them for the library.
- The live agent is a keyless, deterministic research workflow. It discovers public developer pages through search, sitemaps and docs paths, matches the provider identity, retrieves candidate pages, then extracts evidence for registration, callbacks, access, and review. It streams observed progress and records source URLs. There is no language-model API dependency. Generated snapshots travel in the URL fragment and Markdown downloads. Checklist state is local to each browser.
- The tool reads public docs. Developers own provider sign-in, app creation, secrets, user consent, and review submissions. The guides give them the next action and a draft outline to prepare.

## Evidence audit

Checked on December 8, 2026. Three research agents independently worked through the public documentation and attempted the provider console entry points.

| Provider | Observed | What changed in the guide |
| --- | --- | --- |
| GitHub | Registration URL could not be opened by the research browser. The official docs describe registration and the org request path. | A personal connection does not tell you whether a customer org permits the app. Test against a private repo in the target org and involve its owner when needed. [Registration](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) · [Org access request](https://docs.github.com/en/account-and-profile/how-tos/organization-membership/requesting-organization-approval-for-oauth-apps) |
| Slack | App console required sign-in. Distribution and queue timings were checked in Slack's docs. | Split unlisted pilots from Marketplace distribution. Include customer admin policy, active pilot installs, and Slack's published review stages. [Distribution](https://docs.slack.dev/app-management/distribution/) · [Review](https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide/) |
| Gmail | Following the Google Cloud consent link redirected to Google sign-in. Scope classes and review estimates were checked in Google docs. | Send-only and inbox access have different paths. Show 7-day test authorizations and size the public review against the feature. [Scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) · [OAuth states](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview) · [Timing](https://support.google.com/cloud/answer/13463817) |
| Composio | Current docs describe both default and explicitly configured callback versions. | Copy the exact URI from the current auth configuration. The dashboard test connection and a connection for a real application user serve different purposes. [Custom setup](https://docs.composio.dev/docs/auth-configuration/custom-auth-configs) · [Dashboard handoff](https://docs.composio.dev/kb/guide/dashboard-auth-configs-navigation) |

## Demo checks

- Searched for Linear by name and Notion by documentation URL. Both produced new guides with provider citations. Linear’s user-consent language initially triggered a review match. The extraction rules now look for distribution, submission, or review language and leave the wait open without a supporting passage.
- An invented provider produced a guide marked Needs verification. A non-public URL was rejected.
- In headless Chrome, exercised the launch-path tabs, checklist persistence, live form, snapshot reload, and Markdown download control. Both the library and guide fit a 390 px viewport.

No signed-in apps, live OAuth grants, or provider approvals were created. Generated results depend on accessible, server-rendered public docs and may omit conditions or cross-domain sources. Name collisions can require the exact developer docs URL. Unverified timing is left open. Generated link snapshots can be long. Share the Markdown where link-length limits apply.
