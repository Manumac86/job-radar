# Spec Delta

## ADDED Requirements

### Requirement: App icon
The macOS app SHALL show the Job Radar icon, the same mark as the web app, in the Dock, the Finder, the app switcher and its disk image, instead of Electron's default icon. The icon SHALL come from files in the repository: building the app SHALL download nothing to make it.

#### Scenario: Dock and app switcher
- **WHEN** the owner opens the installed app and presses Command-Tab
- **THEN** the Dock and the app switcher show the Job Radar icon

#### Scenario: Disk image and Finder
- **WHEN** the owner opens the release disk image and then the Applications folder after installing
- **THEN** both show Job Radar with its own icon, including in the Finder's list view at its smallest size
