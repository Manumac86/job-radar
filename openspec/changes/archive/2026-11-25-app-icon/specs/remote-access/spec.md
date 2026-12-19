# Spec Delta

## ADDED Requirements

### Requirement: Home screen on the phone
When the owner adds Job Radar to the iPhone home screen from its tailnet address, the home screen SHALL offer the Job Radar icon and the name "Job Radar", whatever page it was added from. Opened from that icon, Job Radar SHALL open its dashboard on the same address, as a web app without the browser bar, and every page and action SHALL work as in Safari. Requests for the icons and the manifest SHALL get the same refusal through a public tunnel as every other request.

#### Scenario: Add to Home Screen
- **WHEN** the owner opens `https://my-mac.tailnet-name.ts.net/offers` in Safari on the iPhone and chooses Share → Add to Home Screen
- **THEN** the sheet shows the Job Radar icon, not a screenshot of the page, and suggests the name "Job Radar"

#### Scenario: Open from the home screen
- **WHEN** the owner opens Job Radar from that home-screen icon
- **THEN** the dashboard opens on `https://my-mac.tailnet-name.ts.net/`, and shortlisting an offer works as it does in Safari

#### Scenario: Icon through a public tunnel
- **WHEN** a request for the manifest or an icon reaches the web app carrying `Tailscale-Funnel-Request: ?1`
- **THEN** the response is 403 with an empty body
