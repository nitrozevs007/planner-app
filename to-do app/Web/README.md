# My Planner for web

Run from the project directory with Node.js.

```sh
node Web/serve.mjs
```

Open [My Planner](http://localhost:4173/). The demo workspace is separate from your own planner. Use **Create profile** to start with an empty plan.

The web app stores plans, history, preferences, and the timer in your browser. Use **Profile & settings → Backup** to export or merge a JSON backup. After the first successful load, the app can open offline on the same browser. In-page reminders and optional browser notifications are checked while the planner is open.

## Plan a week

- Select **Plan next week → Copy from last week** to choose individual one-time tasks and weekly goals. Recurring plans appear automatically. A copied checklist starts unchecked.
- In day view, type a task and press Enter to add an anytime count task. Use the clock for scheduling, minutes, reminders and checklist steps.
- Select the task name to check off steps or **Move** it. On desktop, drag an open task onto a date. Use **Undo** immediately after moving or deleting.
- Under **Weekly goals**, select an activity or enter a task name and choose minutes or count. A goal applies to one week and matches the task name and tracking type.
- **Weekly progress** tracks tasks by scheduled date. **Stats** and goals track the confirmed completion date. Select a bar in **Daily activity** to see the entries.

Run the model checks with `node --test Web/model.test.mjs`.

## Navigation and controls

- On a phone, swipe the day strip to change weeks. On desktop, use the small calendar to jump to any day.
- **Sort tasks** changes the order inside each day. Completed tasks stay below open tasks. Count tasks have zero duration.
- Select a title to expand its details. The three-dot button opens the actions menu. Drag the grip to a weekday or tap it for the date picker.
- Press **⌘ K** or **Ctrl K** to search. Use the arrow keys and Enter to open a matching task.
- **Focus → Focus mode** hides navigation until you choose **Exit focus** or press Escape. The timer keeps running when you leave focus mode.
- The interface follows the system's reduced-motion preference. Hover effects are limited to fine pointers.

## Share a temporary demo from this Mac

1. Double-click **Share My Planner.command** in the project folder. The launcher uses Node at `/usr/local/bin/node` and the Cloudflare client at `.build/preview/cloudflared`. If the client is missing, extract the official [macOS Apple silicon build](https://developers.cloudflare.com/tunnel/downloads/) there.
2. Copy the HTTPS link printed in Terminal. The current link is also in `.build/preview/current-link.txt`. Anyone with the link can view the preview. Each browser has its own demo and local data.
3. Keep the computer awake, connected to the internet and the sharing process running. Double-click **Stop Sharing.command** to stop serving the preview, or press Control+C in its Terminal window. An already cached copy may still open offline.
4. Start again to get a new address or to share updated files. Each launch serves a snapshot of only the web assets. It runs independently of the development server on port 4173.

[Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) are intended for temporary tests.
