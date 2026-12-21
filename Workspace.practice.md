- change a manifest entry: A workspace.json change adds or removes exactly one current repository, never twice and never an archived one.
  when: edit workspace.json
  step: ask the user first: creating or deleting a manifest entry is a hard boundary in AGENTS.md
  step: search workspace.json for the repository before adding it, and confirm on GitHub that it is not archived
  step: do not copy the repository's visibility into AGENTS.md, where the list goes stale
  step: run bun run workspace:validate
    leaves: workspace:validate exits 0
  pitfall: company was added to the manifest twice, in #46 and #48, and a later pull request had to remove the duplicate (d93724f)
  pitfall: wazoo-anatomy stayed in the manifest after its repository was archived (4bd9fa3)
  pitfall: private members were copied into a list in AGENTS.md, and that list went stale whenever a repository's visibility changed, which took follow-up pull requests (eb4b0ba, d8ba92e, 5f18db2)
  learned: d93724f, 4bd9fa3, eb4b0ba, d8ba92e, c4eae90, 068f1e5
  because: manifest edits are the most frequent change in this repository, and each slip above took its own follow-up pull request
