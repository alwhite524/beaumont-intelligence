# Council meeting cards

When adding or updating a Council meeting card, use the December 15, 2026 card as the model. Compare the rendered card, its briefing, and its interactive agenda against `docs/council-intelligence.html`, `docs/briefings/2026-12-15.html`, and `docs/briefings/2026-12-15-sources.html`. Match their shared navigation, typography, section hierarchy, expandable consent calendar, item layout, and document-viewer behavior, while adapting the substance to the meeting's actual record. Do not invent a vote, outcome, document, or timestamp to fill a template.

For each new video or agenda packet, provide a briefing, interactive agenda, and transcript when the sources permit, and review the meeting for updates to relevant Intelligence Centers. Clearly identify unavailable material and unverified attachment boundaries. Verify the meeting card and linked pages in the app, and run relevant tests before handoff.

# Commit handoff

Whenever a task leaves files changed and ready to commit, include a **Commit summary** and **Commit description** in the final response without waiting for a request. Put each field in its own plain-text code block so it can be copied separately into GitHub. Use Markdown labels outside the blocks and plain commit text inside them.

Treat `commit sdc` as shorthand for supplying the copyable summary and description. The user normally commits through GitHub. Run `git commit` only when the user explicitly asks you to create a Git commit.

Before writing the fields, review the full Git working tree against HEAD. Summarize the accumulated changes across staged, unstaged, and untracked files that are ready to commit, including changes from earlier turns and changes made by the user. Exclude files or changes only when the user sets a narrower commit scope.
