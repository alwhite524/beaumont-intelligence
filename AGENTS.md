# Commit handoff

Whenever a task leaves files changed and ready to commit, include a **Commit summary** and **Commit description** in the final response without waiting for a request. Put each field in its own plain-text code block so it can be copied separately into GitHub. Use Markdown labels outside the blocks and plain commit text inside them.

Treat `commit sdc` as shorthand for supplying the copyable summary and description. The user normally commits through GitHub. Run `git commit` only when the user explicitly asks you to create a Git commit.

Base the fields on the pending changes and keep unrelated work out of the description unless the user indicates it belongs in the same commit.
