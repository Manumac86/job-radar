# Spec Delta

## ADDED Requirements

### Requirement: App icon in the browser
The web UI SHALL have its own icon: the radar mark from the visual system, in chalk on the night-sky tile with its one vermilion object, so it reads on light and dark browser tabs. Every page SHALL link a favicon, larger icons and a web app manifest. The web app SHALL serve each of them itself, from the same address as the pages. Loading them SHALL make no request to another host, and the app SHALL register no service worker.

#### Scenario: Browser tab
- **WHEN** the owner opens any Job Radar page in a browser
- **THEN** the tab shows the Job Radar icon, and no request for an icon or the manifest fails

#### Scenario: Dark browser theme
- **WHEN** the browser uses a dark theme
- **THEN** the tab icon reads as clearly as in a light theme, because it carries its own night-sky tile

#### Scenario: Nothing leaves the machine
- **WHEN** a page and every icon and manifest it links are loaded
- **THEN** no request goes to another host, and no service worker is registered
