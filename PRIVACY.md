# Tab Radar Privacy Policy

Last updated: 2026-12-02

## Summary

Tab Radar runs entirely inside your browser. It collects nothing, transmits nothing, and has no servers.

## What Tab Radar accesses, and why

Tab Radar reads your open tabs, windows, and tab groups to display and manage them (that is the product). With your use of specific features it also stores, locally only:

- Settings, tab notes, window names, and favorite tabs (`chrome.storage.local`)
- Focus Mode state (`chrome.storage.local`)
- Per-domain active time, measured while a tab is focused and you are not idle, kept for about 35 days (`chrome.storage.local`)
- Browsing history summaries, read via the `history` permission, only to render the Activity heatmap inside the panel
- Short-lived working values (the site currently being timed, the last time a Focus Mode notice was shown), kept in `chrome.storage.session`, which Chrome clears when the browser closes
- If you turn on profile switching: a random ID used only to tell which Chrome profile Tab Radar is running in, your choice of profile, any profiles you hid, and the current profile's name, account email, and picture so the panel can show them instantly (`chrome.storage.local`)

## What Tab Radar does NOT do

- No data ever leaves your machine. Tab Radar has no servers and sends your data nowhere. Favicons are read from Chrome's local favicon cache via Chrome's built-in `_favicon` API, so the domains of your tabs are not sent to any favicon service. In the rare case that the local icon fails to load, the panel shows the icon address Chrome already reports for that tab, which comes from the site itself.
- No analytics, no telemetry, no error reporting, no tracking of any kind.
- No content scripts and no host permissions: Tab Radar cannot read or modify the web pages you visit.
- No accounts, no sign-in, no cookies.

## Optional profile switching (native messaging)

The Chrome profile switcher is off by default. If you enable it, Tab Radar asks Chrome for the optional `nativeMessaging` permission and talks to a small helper script that you install yourself from this repository. The helper reads Chrome's local profile list from Chrome's `Local State` file: profile names, avatars, and the Google account name and email signed in to each profile, so the panel can label them. To work out which profile it is running in, it searches each profile's copy of Tab Radar's own saved data for that random ID, checks each profile's `Preferences` file for Tab Radar's extension ID, and looks at the command lines of running Chrome processes to see which profile each one uses. It can launch Chrome with a chosen profile. The helper itself saves nothing. Tab Radar shows this information in the panel and keeps only the current profile's details listed above in its local storage; it is never sent anywhere. The helper reads no passwords, history, or browsing data, and makes no network requests. Decline the permission or uninstall the helper at any time (`native-host/uninstall.sh`).

## Data removal

All data lives in `chrome.storage.local` and `chrome.storage.session` on your computer. Uninstalling the extension deletes it.

## Contact

Questions or concerns: open an issue at https://github.com/chethanbhatbs/tab-radar/issues
