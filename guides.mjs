export const composio = {
  managed: 'https://docs.composio.dev/toolkits/managed-auth',
  custom: 'https://docs.composio.dev/docs/auth-configuration/custom-auth-configs',
  connect: 'https://docs.composio.dev/kb/guide/dashboard-auth-configs-navigation',
  migrate: 'https://docs.composio.dev/docs/migration-guide/managed-to-own-app'
};
const handoff = 'Use the exact redirect URI shown in the current auth configuration. Add the provider client ID and secret in the server-side auth config, then connect a test account. In your product, issue a connection link for the intended user and confirm the connection is active before running an action.';
const step = (title, detail, source, owner = 'You') => ({title, detail, source, owner});
const source = (title, url) => ({title, url});

export const guides = [
  {
    id:'github', name:'GitHub', domain:'github.com', category:'Developer tools', level:'Self-serve', tone:'green', time:'20–45 min', wait:'No provider queue', managed:true,
    summary:'Register a client and test a personal connection. Customer organizations can require owner approval for private resources.',
    next:'Start with a personal test account and a repository you can safely use.',
    console:'https://github.com/settings/developers',
    evidence:'Registration, scopes and organization policy checked against GitHub documentation. The registration page was inaccessible through the research browser. App creation, user consent and organization approval remain untested.',
    sources:[
      source('Register an OAuth app','https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app'),
      source('OAuth scopes','https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps'),
      source('Request access from an organization owner','https://docs.github.com/en/account-and-profile/how-tos/organization-membership/requesting-organization-approval-for-oauth-apps'),
      source('Authorize an OAuth app','https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/authorizing-oauth-apps')
    ],
    paths:[
      {name:'Personal account', wait:'No central review documented', detail:'Use a test repository and verify the exact action your agent needs.'},
      {name:'Customer organization', wait:'Depends on the organization owner', detail:'If the org restricts OAuth apps, request approval and rerun the test against a private repository in that org.'}
    ],
    steps:[
      step('Choose the minimum access','List your agent’s API actions. Public reads can work without scopes. Check scope requirements before requesting repo, which also grants broad write access. Consider a GitHub App when you need granular repository permissions.',1,'Agent can draft'),
      step('Register the OAuth app','In Settings → Developer settings → OAuth Apps, choose New OAuth App. Enter a name, homepage and authorization callback. Generate a client secret and store it in your secret manager.',0),
      step('Connect a test user',handoff,0),
      step('Test the target repository','Run one intended API operation against the repository the user needs. If the organization restricts OAuth apps, ask its owner to grant access. Confirm the user’s active SAML session if the organization enforces SSO.',2)
    ],
    blockers:[
      ['Personal connection works, private repo is missing','Check the token scope, the user’s repo access, the organization’s OAuth app policy and SAML session. In Authorized OAuth Apps, use Request access if available. The organization owner grants access.',2]
    ],
    packet:'Draft an approval request with the OAuth app name, install or authorization link, requested scopes with reasons, target organization, and the exact repository action you are testing.'
  },
  {
    id:'slack',name:'Slack',domain:'slack.com',category:'Communication',level:'Distribution gate',tone:'amber',time:'1–3 hours',wait:'Pilot: admin dependent',managed:true,
    summary:'Test in one workspace, run an unlisted pilot, then plan Marketplace review for commercial distribution.',
    next:'Set up a development workspace and decide whether the agent acts as a bot or as the user.',
    console:'https://api.slack.com/apps',
    evidence:'The app console required sign-in before creation. OAuth, distribution, workspace policy and review timing were checked in Slack’s docs. Installation and Marketplace submission remain untested.',
    sources:[
      source('Installing with OAuth','https://docs.slack.dev/authentication/installing-with-oauth/'),
      source('App lifecycle and distribution','https://docs.slack.dev/app-management/distribution/'),
      source('Marketplace review guide','https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide/'),
      source('Manage workspace app approvals','https://slack.com/help/articles/222386767-Manage-app-approval-for-your-workspace'),
      source('Marketplace submission criteria update','https://docs.slack.dev/changelog/2026/11/02/slack-marketplace-submission-criteria/'),
      source('Slack toolkit','https://docs.composio.dev/toolkits/slack')
    ],
    paths:[
      {name:'Unlisted pilot',wait:'No Marketplace review for the pilot',detail:'Activate public distribution for the install link. Get the pilot workspace’s installation policy confirmed first.'},
      {name:'Commercial launch',wait:'Up to 10 business days + up to 10 weeks',detail:'Slack lists these windows for preliminary and functional review of new apps. Allow extra time for pilot recruitment and fixes.'}
    ],
    steps:[
      step('Choose bot or user scopes','Map each action to the Slack permission it needs. In Composio use the Slack toolkit for user actions and Slackbot for bot actions.',5,'Agent can draft'),
      step('Create and test a Slack app','Create an app in a development workspace. Under OAuth & Permissions configure the scopes and exact HTTPS callback. Install it and run one intended API action.',0),
      step('Test in a second workspace','Under Manage Distribution complete the checklist and activate public distribution. Share the install link for the pilot and test using a fresh workspace once its owner approves if required.',1),
      step('Prepare the Marketplace submission','Check eligibility in the console and plan for 10 active workspace installations. Prepare a dummy test account and a short demo covering install, OAuth, core use and uninstall. The owner submits and responds to review.',2,'Agent can draft')
    ],
    blockers:[
      ['Customer workspace blocks the install','Ask a workspace owner or app manager for its policy and send the install link with scope rationale. Some workspaces restrict installation to Marketplace apps. Use an eligible pilot workspace while the customer reviews.',3],
      ['Submission fails the usage check','Check the console against the current Marketplace criteria. Track active installations during the pilot and allow time before resubmission.',4]
    ],
    packet:'Prepare the install and uninstall demo, scope-to-feature rationale, reviewer test workspace and dummy credentials through the provider’s approved channel, public support and policy pages, and active pilot install count.'
  },
  {
    id:'gmail',name:'Gmail',domain:'gmail.com',category:'Email',level:'Provider review',tone:'rose',time:'45–90 min',wait:'Public: 10 days–6 weeks',managed:true,
    summary:'Send-only and inbox access have different verification paths. Server-side restricted data can trigger an annual security assessment.',
    next:'Decide whether the agent needs to read the inbox or only send email.',
    console:'https://console.cloud.google.com/apis/credentials/consent',
    evidence:'The Google Cloud consent-screen URL redirected to Google sign-in. Scope classifications, testing limits and review timing were cross-checked against Google docs. Client creation, consent and verification remain untested.',
    sources:[
      source('Gmail scope classifications','https://developers.google.com/workspace/gmail/api/auth/scopes'),
      source('OAuth publishing and testing states','https://developers.google.com/identity/protocols/oauth2/production-readiness/overview'),
      source('Google verification time estimates','https://support.google.com/cloud/answer/13463817'),
      source('Sensitive scope verification','https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification'),
      source('Restricted scope verification','https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification')
    ],
    paths:[
      {name:'External testing',wait:'No production review to begin testing',detail:'Add test users. Google allows up to 100 and normally expires authorizations and associated refresh tokens after 7 days for Gmail scopes.'},
      {name:'Public send-only',wait:'About 10 business days for sensitive scopes',detail:'gmail.send is Sensitive. Google estimates 2–3 business days for brand verification. Budget for preparing the submission and answering follow-up.'},
      {name:'Public inbox access',wait:'About 6 weeks for restricted scopes',detail:'gmail.readonly is Restricted. Verify permitted use and budget for annual assessment when restricted data passes through a server.'}
    ],
    steps:[
      step('Map feature to scope','For a send-only feature start with gmail.send. For inbox reads, check restricted-use eligibility before committing to gmail.readonly. Check any additional action separately.',0,'Agent can draft'),
      step('Configure a test project','Enable Gmail API. In Google Auth Platform configure Branding, Audience and Data Access. For External Testing add the test users. Under Clients create a Web application and register the exact callback.',1),
      step('Connect and test with sample data',handoff + ' Use a test mailbox and one intended action. Check how the product handles reconnect when a test grant expires.',1),
      step('Prepare production verification','Publish branding and prepare a verified domain, public homepage and privacy policy, least-privilege rationale and a demo showing consent and each scope’s feature. The project owner submits in Verification Center and monitors follow-up.',3,'Agent can draft')
    ],
    blockers:[
      ['Tester cannot consent or gets logged out later','Check the test-user allowlist and Workspace admin policy. Seven-day expiry is normal for Gmail scopes in External Testing. Renew the consent for the test and plan production verification separately.',1],
      ['Inbox feature requires restricted data','Verify that your use is permitted and map where Gmail data is stored or transmitted. If restricted data is accessed from or through a server, plan the annual assessment. Reduce scope if the product can meet the need with send-only.',4]
    ],
    packet:'Draft scope-by-scope rationale, a consent and feature demo script, data-flow and deletion notes, and a list of domains, homepage and privacy-policy URLs to verify. Allow an estimated 2–4 hours if the feature and public pages already exist.'
  }
];

