# Zephium Android

Phone client for [Zephium](https://github.com/Dev-Yoko/Zephium). The desktop app is a Rust and Tauri browser for macOS and Windows. This repository is only the Android surface: no Cargo workspace, no Tauri shell, no WebView2 or WebKit desktop crates, and no Gradle project.

The sources below are the phone UI that is running in the Zephium Android preview. They are TypeScript and React, not a system WebView. Pages open in a reader. Ask and Work call Grok only when you send them, and only if a server key is configured. Nothing is posted, paid, or merged from here. An approval is a local yes or no.

## What you can do

- Sky new tab, with the clock, the day's figures, and spaces
- Tabs, back, forward, and an address field
- Reader for public pages, with the blocker counted on the page
- Ask, which reads the open page and can restyle it as calm cards
- Work, where helpers browse in the open and wait before anything is sent
- Tasks, notes, time, and focus
- Private tabs, Kept pages, a launcher, and a quick-settings shade

## Android extras

- Edge swipe back
- Quick settings shade: blocker, private, night sky, focus
- Kept, for pages saved on the phone
- Focus shield for sites you shut during a round, with a five-minute allowance
- Recents-style tab switcher and sleeping tabs
- Tablet rail on a wide screen, bottom bar on a phone
- Natural-language tasks, such as call Anna tomorrow at 3

History, tasks, notes, and time stay on the device.

## Layout

```
src/lib/zephium/model.ts            types, skills, sample sky, task parser
src/lib/zephium/store.ts            tabs, tasks, notes, work, focus
src/lib/zephium/browse.functions.ts reader, Wikipedia, Hacker News, search
src/lib/zephium/ai.functions.ts     Ask and Work
src/components/zephium/shell.tsx    sky, reader, toolbar, status
src/components/zephium/panels.tsx   tasks, notes, time, ask, work, settings
src/styles.css                      ink, paper, sea, clay, day and night sky
src/routes/index.tsx                home route
public/favicon.svg                  mark
brand/site.json                     share card title and color
```

Imports use the `@/` alias from the app shell (`@/lib/zephium/...`, `@/components/zephium/...`). Ask, Work, and the reader are server functions. They are not a second copy of the Rust agent.

## What is not here

The desktop tree stays in [Dev-Yoko/Zephium](https://github.com/Dev-Yoko/Zephium). Native WebKit and WebView2 do not run as an Android system webview in this client, so a full APK is not in this repo. Chrome extensions are represented as on-phone toggles (dark reader, sponsor skip, reading cards), not as unpacked CRX files.
