# Zephium Android

Phone client for [Zephium](https://github.com/Dev-Yoko/Zephium). The desktop app is a Rust and Tauri browser for macOS and Windows. This repository is only the Android surface: no Cargo workspace, no Tauri shell, no WebView2 or WebKit desktop crates.

## What is here

- Sky new tab, with the clock, the day's figures, and spaces
- Tabs, back, and an address field
- Reader for public pages, with the blocker counted on the page
- Ask, which reads the open page
- Work, where helpers browse in the open and wait before anything is sent
- Tasks, notes, time, and focus
- Private tabs, Kept pages, a launcher, and a quick-settings shade

## What is not here

The desktop tree stays in Dev-Yoko/Zephium. Native WebKit and WebView2 do not run as an Android system webview inside this client, so pages open in a reader. Ask and Work use Grok when a key is configured on the server. Nothing is sent until you ask.

## Android extras

- Edge swipe back
- Quick settings shade: blocker, private, night sky, focus
- Kept, for pages saved on the phone
- Focus shield for sites you shut during a round
- Recents-style tab switcher
- Tablet rail on a wide screen, bottom bar on a phone

History, tasks, notes, and time stay on the device.
