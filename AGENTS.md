# Council meeting cards

When adding or updating a Council meeting card, match the entire December 15, 2026 meeting experience: the expandable card and each of its linked pages, not just the card's exterior. Use `docs/council-intelligence.html`, `docs/briefings/2026-12-15.html`, and `docs/briefings/2026-12-15-sources.html` as the models. Match their visual style, typography, spacing, headers, navigation, controls, consent-calendar treatment, and item and document layouts.

The meeting card must include the same buttons as the December 15 card whenever the corresponding sources exist: **View the briefing**, **Interactive agenda**, **Full YouTube video**, **Read transcript**, and **Agenda packet PDF**. Use the shared card renderer and preserve the model's button labels, order, and behavior. If a source is unavailable, do not create a broken link; accurately identify the missing source.

The briefing must contain its own item-specific packet/document links that open the relevant source in the document viewer and return to the same briefing item. Include item-specific video links with visible timestamps where reliably supported; do not replace these links with links that merely jump to an item in the interactive agenda. The interactive agenda must match the December 15 model's expandable item and document-row presentation and open its documents in the same in-page viewer. Use separate item-number and item-title elements in the model's grid layout: keep the number in its own column, with the same spacing and alignment as December 15, whether the meeting uses identifiers such as `I.1` or `1`. Check that numbers and titles never run together or overlap at desktop and mobile widths; do not substitute a single combined number-and-title text element. Verify the actual rendered card and both linked pages, including opening representative packet links and video timestamps and checking return navigation, against the December model. Do not invent a vote, outcome, document, attachment boundary, or timestamp to fill the template.

For each new video or agenda packet, provide a briefing, interactive agenda, and transcript when the sources permit, and review the meeting for updates to relevant Intelligence Centers. Clearly identify unavailable material and unverified attachment boundaries. Verify the meeting card and linked pages in the app, and run relevant tests before handoff.

# Commit handoff

Whenever a task leaves files changed and ready to commit, include a **Commit summary** and **Commit description** in the final response without waiting for a request. Put each field in its own plain-text code block so it can be copied separately into GitHub. Use Markdown labels outside the blocks and plain commit text inside them.

Treat `commit sdc` as shorthand for supplying the copyable summary and description. The user normally commits through GitHub. Run `git commit` only when the user explicitly asks you to create a Git commit.

Before writing the fields, review the full Git working tree against HEAD. Summarize the accumulated changes across staged, unstaged, and untracked files that are ready to commit, including changes from earlier turns and changes made by the user. Exclude files or changes only when the user sets a narrower commit scope.
