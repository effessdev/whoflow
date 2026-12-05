# 🛸 WHOFLOW

**Find out who you follow on GitHub that doesn't follow you back.**

https://effessdev.github.io/whoflow

WHOFLOW is a single-file, no-backend web app. Point it at a GitHub username and it compares that account's following and followers lists, then shows you exactly who isn't following back — cached locally and rechecked at most once an hour.

---

## Features

- **One-click scan** — pulls your `following` and `followers` lists from the public GitHub API and diffs them client-side.
- **Local-only storage** — the tracked username and every scan result live in your browser's `localStorage`. Nothing is sent to a server; there is no server.
- **Rate-limit friendly** — GitHub allows 60 unauthenticated API requests per hour. WHOFLOW re-scans at most once per hour and gives no way to force an early refresh, so you stay comfortably under the limit.
- **Locked identity** — the username is set once. Changing it later requires typing a confirmation phrase, so it can't be reset by accident.
- **Zero dependencies** — plain HTML, CSS, and JavaScript in one file. No build step, no npm install.

## Usage

1. Open `whoflow.html` in any modern browser (or visit the hosted link).
2. Enter the GitHub username you want to track and lock it in.
3. WHOFLOW scans immediately, then shows anyone you follow who doesn't follow back.
4. Come back after an hour for the next scan — the countdown on screen tells you when it unlocks.

To track a different account, use **Release** and confirm by typing `RELEASE`. This clears the saved username and all cached results on that device.

## How it works

```
GET https://api.github.com/users/{username}/following
GET https://api.github.com/users/{username}/followers
```

Both lists are paginated at 100 per page (capped at 1,000 users per list). WHOFLOW builds a set of follower logins and filters the following list down to anyone not in that set — that's your result.

Everything — the fetch, the diff, the countdown, the storage — runs in the browser. There is no backend, no API key, and no tracking.

## Tech

- HTML / CSS / vanilla JavaScript — no framework, no build tools
- [GitHub REST API](https://docs.github.com/en/rest) (unauthenticated, public endpoints only)
- Fonts: [Baloo 2](https://fonts.google.com/specimen/Baloo+2) and [Space Mono](https://fonts.google.com/specimen/Space+Mono) via Google Fonts

## Limitations

- Only checks **public** following/followers relationships (no auth token, so private data isn't accessible).
- Accounts with very large following/follower counts are capped at 1,000 entries per list to limit API calls.
- Rate limiting is shared with anything else on your network using the GitHub API unauthenticated — a busy network could still occasionally hit a `403`.

## Credits

- Built by [EffessDev](https://effessdev.github.io) ([@effessdev](https://github.com/effessdev))
- Style inspired by [nyaomaru](https://github.com/nyaomaru)

## License

[GPLv3](https://www.gnu.org/licenses/gpl-3.0.en.html) — see `LICENSE` for the full text.
