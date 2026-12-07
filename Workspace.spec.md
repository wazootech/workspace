# Workspace

The Wazoo workspace harness: federates checkouts through workspace.json and keeps the scripts the harness needs.
owners: @EthanThatOneKid

## trust levels

- operator (outside): an npm org owner at a real terminal, naming release-candidate tarballs to publish
- npm-registry (outside): what registry.npmjs.org answers about published versions
- npm: the public npm registry the first publish writes to
