# Doday — your daily to-do list

A simple daily to-do app you can install on your computer and phone. It's plain HTML, CSS and JavaScript with no build step and no accounts. Your tasks are saved on your device.

## What it does

- **Today**: everything due today. Anything you didn't finish rolls over automatically and is tagged with how long it has been carried (for example "↻ 2 days ago"). One tap moves it all to today or reschedules it.
- **Flag important tasks**: flagged tasks get an orange marker and stay at the top of every list.
- **Tick to complete**: with a little celebration. Undo is always one tap away.
- **Quick add**: type naturally, for example `Dentist friday 4pm #health !`
  - Dates: today, tonight, tomorrow, friday, next week, this weekend, in 3 days, dec 24
  - Times: 6pm, 18:30, at 7, noon
  - Lists: `#work`, `#personal`, …
  - Important: `!`
- **Due dates and reminders**: on the day, 1 hour before, or **1 day before**. Tasks you schedule for a later day get a "1 day before" reminder automatically (you can turn this off in Settings).
- **Easy rescheduling**: the calendar button on a task, right-click (on a computer), long-press (on a phone), or swipe left on a phone.
- **Lists, subtasks and notes**: open any task to add details.
- **Upcoming**: the next two weeks at a glance.
- **Light and dark mode** with five accent colors.
- Keyboard shortcuts: press `?` inside the app.

## Run it on your computer

Any static file server works. With Python:

```powershell
python -m http.server 5173
```

Then open http://localhost:5173.

## Install it as an app

- **Windows or Mac (Chrome or Edge):** open the app and click **Install app** in the sidebar, or use the install icon in the address bar.
- **Android (Chrome):** menu ⋮ → **Install app** (or **Add to Home screen**).
- **iPhone or iPad (Safari):** Share button → **Add to Home Screen**.

Phones can only install it from an **https://** address. To get one, put this folder on any free static host:

- **Netlify Drop**: drag the folder onto app.netlify.com/drop.
- **GitHub Pages**: push the folder to a repository and turn on Pages.
- **Cloudflare Pages** also works.

Your tasks stay on each device either way; nothing is sent to the host.

## Reminders: what to expect

- On a computer, reminders pop up as notifications while the app (or its browser) is running.
- On phones, browsers only let web apps notify you while the app is open. Missed reminders show the next time you open it.
- For alerts that fire on your phone **even when the app is closed**, open a task and tap **Add to calendar**. It saves a calendar event with matching alarms, including the 1-day-before one.

## Your data

Everything is stored in your browser's local storage on that device. To move tasks between your phone and computer, or to keep a backup, use **Settings → Export backup / Import backup**.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell |
| `styles.css` | All styling (light and dark themes, phone layout) |
| `app.js` | The app: views, quick-add parser, reminders, gestures, settings |
| `manifest.webmanifest` | App name, icons and colors used when installing |
| `sw.js` | Service worker: offline support and notification taps |
| `icons/` | App icons |

To rename the app, change "Doday" in `manifest.webmanifest`, the `<title>` in `index.html`, and the brand text in `app.js`.
