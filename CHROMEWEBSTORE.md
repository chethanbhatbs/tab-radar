# Chrome Web Store Listing — Tab Radar

> Last Updated: 2026-12-02

This is the single source of truth for the Chrome Web Store listing. Paste each field into the
Developer Dashboard. The Web Store does not render markdown, so the detailed description uses
plain lines.

## Store Listing

**Extension Name** [REQUIRED]

Tab Radar

**Short Description** [REQUIRED]

A keyboard-first command center for finding, switching, cleaning, and focusing Chrome tabs.

<!-- 91 characters. Same as manifest.json "description". -->

**Detailed Description** [REQUIRED]

```text
Tab Radar is a keyboard-first command center for your tabs. It lives in Chrome's side panel, so it is always one click or one shortcut away.

FIND AND SWITCH
Search every open tab by title or address, even with typos.
Press Cmd/Ctrl+K for a quick-switch palette.
See all your windows and tab groups in one list.

CLEAN UP
Find and close duplicate tabs in one click. Different views of the same Google Doc or Sheet count as duplicates.
Select many tabs at once and close them together.
Put background tabs to sleep to free up memory.
Close tabs you have not used for a while, on a timer you choose, with a list of sites to always keep.
Reopen tabs you closed by mistake.
Add notes to tabs and name your windows.

FOCUS
Focus Mode keeps you on the tabs you pick. Other tabs are tucked away in a collapsed group, never closed, and come back when you finish.

ACTIVITY
See which sites you visit most and how much time you actively spend on each. Time only counts while a tab is in front of you and you are at your computer.

OPTIONAL: SWITCH CHROME PROFILES
Turn this on from the Profiles panel to see your Chrome profiles and jump between them. It needs a small helper app that you install yourself, and Chrome asks for your permission first. It is off by default.

HOW TO USE
1. Click the Tab Radar icon, or press Cmd/Ctrl+Shift+E, to open the side panel.
2. Type to search, or press Cmd/Ctrl+K in the panel for the quick-switch palette.
3. Use the menu for duplicates, auto-close, Focus Mode, and Activity.

PRIVACY
Everything stays on your computer. Tab Radar has no servers, no accounts, no analytics, and no tracking.
It cannot read or change the pages you visit.
Site icons come from Chrome's own saved copies, so your tab list is not sent to any icon service.
Full privacy policy: https://github.com/chethanbhatbs/tab-radar/blob/main/PRIVACY.md

SUPPORT
Tab Radar is open source. Report a problem or ask a question at https://github.com/chethanbhatbs/tab-radar/issues
```

**Category** [REQUIRED]

Productivity → Tools

**Single Purpose** [REQUIRED]

Tab Radar is a side-panel tab manager that helps you find, switch between, clean up, and focus on your open Chrome tabs and windows.

**Primary Language** [REQUIRED]

English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | extension/tabpilot/icons/icon128.png |
| Screenshot 1 [REQUIRED] | 1280×800 | 🟡 Needs update (check it matches the revamped UI) | docs/store/01-overview.png |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 4 | 1280×800 or 640×400 | ⬜ Not created | |
| Screenshot 5 | 1280×800 or 640×400 | ⬜ Not created | |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Not created | |

### Screenshot Notes

1. Overview: the side panel next to a normal page, showing the tab list grouped by window.
2. Quick-switch palette (Cmd/Ctrl+K) with a search typed in.
3. Duplicates panel finding duplicate tabs.
4. Focus Mode turned on, with the chosen tabs listed.
5. Activity: most-visited sites and time per site.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| tabs | permissions | Tab Radar's main job is to list, search, switch to, move, pin, mute, and close the user's open tabs. It needs each tab's title and address to show and search them. |
| tabGroups | permissions | Shows the user's tab groups in the list, and Focus Mode tucks non-focus tabs into a collapsed group instead of closing them. |
| sidePanel | permissions | The whole interface lives in Chrome's side panel, so it stays open beside the page while the user works. |
| storage | permissions | Saves the user's settings, tab notes, window names, favorite tabs, Focus Mode state, and time-per-site totals on their own computer. |
| sessions | permissions | Lets the user reopen tabs and windows they closed by mistake. |
| history | permissions | Builds the Activity view (which sites the user visits most, and when) from their own browsing history, on their computer only. |
| favicon | permissions | Shows each site's icon from Chrome's own saved copies, so no icon service is asked about the user's tabs. |
| idle | permissions | Pauses the time-per-site counter when the user steps away, so Activity only counts time they actually spent. |
| alarms | permissions | Runs the auto-close timer, the time-per-site counter, and the Focus Mode check every minute or so, even while the side panel is closed. |
| nativeMessaging (optional) | optional_permissions | Only asked for if the user turns on Chrome profile switching. It lets Tab Radar talk to a small helper app the user installs themselves, which lists their Chrome profiles and opens Chrome in the profile they pick. Nothing is requested unless the user turns this on. |

Tab Radar has no host permissions and no content scripts.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

Tab Radar reads tabs, history, and (if profile switching is on) Chrome profile names and the
signed-in account name and email, but only to show them inside the side panel (the current profile's details are kept in local storage for that). Nothing is sent
to the developer or anyone else; there are no servers. Keep every box below unchecked in the
dashboard.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | Optional profile switcher shows profile account name/email locally | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | — | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | Activity view, computed and shown locally | No |
| User activity | No | No | Time-per-site, stored locally for about 35 days | No |
| Website content | No | No | — | No |

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]

https://github.com/chethanbhatbs/tab-radar/blob/main/PRIVACY.md

<!-- Live once the revamp branch is merged to main. Open it in a browser before submitting. -->

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]

<!-- Owner to fill in: the name on the Chrome Web Store developer account. -->

**Contact Email** [REQUIRED]

<!-- Owner to fill in: a monitored address. Google sends takedown and policy notices here. -->

**Support URL / Email** [RECOMMENDED]

https://github.com/chethanbhatbs/tab-radar/issues

**Homepage URL** [RECOMMENDED]

https://github.com/chethanbhatbs/tab-radar

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.3.0 | 2026-12-02 | First Web Store submission. Revamped side panel, Focus Mode that never closes content tabs, time-per-site insights, background auto-close, optional profile switcher. | Draft |

## Review Notes

### Known Issues / Limitations

- Profile switching needs a separate helper app (in `native-host/`) that the user installs; the Web Store package does not include it. The `nativeMessaging` permission is optional and only requested when the user turns the feature on.
- If Chrome cannot load a site icon from its own saved copies, the panel falls back to the icon address Chrome reports for that tab, which is loaded from the site itself.
- The Focus Mode background check runs every 30 seconds (Chrome's shortest timer); tab and window events enforce Focus Mode immediately.

### Rejection History

None yet.
