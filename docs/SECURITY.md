# Security

This repository, its plugins and the catalog site are public. Hooks and MCP servers run on users' machines with their
permissions and outside the sandbox, so review them as code.

## Never put in a plugin

- Passwords, API keys, tokens or other secrets, including in examples and evals. If a plugin needs one, name the
  environment variable and let the user set it.
- Client names, client code or personal data.
- Absolute paths and other details of your computer. `validate.py` finds home folders, but it doesn't look for secrets.

If a secret was pushed, revoke it first. Removing it from the files isn't enough, because it stays in the git history.

## What reviewers check

- **Hooks, scripts and MCP servers:** what runs, when, and what it can read, change or send.
- **Commands from the user's repository:** a hook must not run them. It starts without a permission prompt, so a cloned
  repository could run code unseen.
- **Agents:** `tools` has only what the job needs.
- **`allowed-tools` in skills:** no broad permission such as all of Bash.
- **Copied content:** the source, commit and license are recorded.

The hooks that limit this marketplace's agents check the text of commands. They prevent mistakes and aren't a sandbox.

## Report a problem

Open an [issue](https://github.com/AndriiKostenko/dev-digest-ai-marketplace/issues) that names the plugin and says you
found a security problem. Issues are public, so leave out the details and any secrets. The owner will arrange a private
way to share them.

## After a dangerous release

1. **Warn users.** Open an issue with the plugin, the versions and this command, which turns the plugin off. A plugin that
   others depend on can't be turned off alone, so name those plugins too.

   ```bash
   claude plugin disable <plugin>@dev-digest-ai-marketplace --scope project
   ```

2. **Release a fix with a higher version**, even if the fix only restores the old files. Installed copies don't change
   until users update, and an update needs a higher version.
3. **Delete the dangerous version's tag** after the fix is tagged, so that no version range can choose it. Never point an
   existing tag at another commit.
4. **Tell users to update**, and what to check on their machine if the release could have changed or sent something.
5. **Record it** in the plugin's changelog, and add a check or an eval that would have caught it.

If there is no quick fix, users can [go back to an earlier version](RELEASES.md#go-back-to-an-earlier-version).
