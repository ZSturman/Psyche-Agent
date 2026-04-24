# Asset Guide

This folder contains README media and notes for updating it.

## Current Screenshots

The README currently references:

| File | What it shows |
| --- | --- |
| `screenshots/home-chat.png` | Chat-first home screen with premade personas and a saved local persona option. |
| `screenshots/add-data.png` | Add Data screen with a 16P type-code import and modular assessment cards. |
| `screenshots/profile-dashboard.png` | Profile dashboard with measured, default-only, and not-yet-taken counts. |
| `screenshots/agent-workbench.png` | Agent workbench with known modules, blueprint mode, contributing fields, and export controls. |

The screenshots were captured from the built app running locally at `http://localhost:3000`. They use a small local demo profile based on an `INTJ-A` type-code import. That import is intentionally placeholder data.

## Refreshing Screenshots

1. Build the app.

```bash
npm run build
```

2. Start the production server.

```bash
npm run start
```

3. Open [http://localhost:3000](http://localhost:3000).

4. Create a lightweight demo profile:

- Open `/import`.
- Enter `INTJ-A` in the 16P type-code field.
- Import it.
- Save the profile.

5. Capture the screenshots:

| File | Route |
| --- | --- |
| `screenshots/home-chat.png` | `/` |
| `screenshots/add-data.png` | `/import` |
| `screenshots/profile-dashboard.png` | `/profile` |
| `screenshots/agent-workbench.png` | `/agent` |

6. Check the README after replacing the images.

## Capture Notes

- Capture from production mode when possible, so development overlays do not appear in the images.
- Keep sample data minimal and clearly non-personal.
- Do not include real API keys, private chats, or personal assessment exports in screenshots.
- If a hosted demo is added later, the same shot list can be captured from that deployment.
