# Second Seat

The home base for VAs with clients across time zones: one desk per client, shift clocks, tasks and Kanban, shift wraps, daily logs, invoices and reports, files, and a personalised hub.

This is a front-end prototype. Accounts and data are saved in the visitor's own browser (localStorage), not on a server.

## Files

- `index.html` — the hub (sign-up, log-in and the full app)
- `login.html` — the standalone login page design
- `favicon.svg` — the mascot tab icon
- `engine/` — React and the small page engine that renders the hub

## Publish on GitHub Pages

1. Create a new public repository on GitHub, e.g. `second-seat`.
2. Upload everything in this folder (keep the `engine` folder as it is).
3. Go to **Settings → Pages**, set **Source** to *Deploy from a branch*, pick `main` and `/ (root)`, and save.
4. After a minute or two the site is live at `https://<your-username>.github.io/second-seat/`.
