/** GraphQL queries for the board audit. Read-only. */

const ITEM_FIELDS = `
  isArchived
  fieldValues(first: 30) {
    nodes {
      ... on ProjectV2ItemFieldSingleSelectValue {
        name
        field { ... on ProjectV2SingleSelectField { name } }
      }
    }
  }
  content {
    __typename
    ... on Issue {
      url state updatedAt
      closedByPullRequestsReferences(
        first: 20, includeClosedPrs: true
      ) { nodes { url state } }
    }
    ... on PullRequest { url state updatedAt }
  }
`;

/** Every project in the organization, with its live single-select fields. */
export const PROJECTS_QUERY = `
query($after: String) {
  organization(login: "wazootech") {
    projectsV2(first: 50, after: $after) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        id number title url closed readme
        fields(first: 50) {
          nodes {
            ... on ProjectV2SingleSelectField {
              name options { name }
            }
          }
        }
      }
    }
  }
}`;

/** One page of a project's items, found by project number. */
export const ITEMS_QUERY = `
query($number: Int!, $after: String) {
  organization(login: "wazootech") {
    projectV2(number: $number) {
      items(first: 100, after: $after) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes { ${ITEM_FIELDS} }
      }
    }
  }
}`;

/** Open milestones of every repository in the organization. */
export const MILESTONES_QUERY = `
query($after: String) {
  organization(login: "wazootech") {
    repositories(first: 50, after: $after) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        isArchived
        milestones(first: 50, states: [OPEN]) {
          totalCount
          nodes {
            number title url
            open: issues(states: OPEN) { totalCount }
            closed: issues(states: CLOSED) { totalCount }
            issues(first: 100, states: OPEN) {
              totalCount
              nodes { url updatedAt }
            }
          }
        }
      }
    }
  }
}`;

export const RECENT_ISSUES_QUERY = `
query($search: String!, $after: String) {
  search(query: $search, type: ISSUE, first: 100, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on Issue {
        url title createdAt
        repository { name }
        labels(first: 20) { nodes { name } }
      }
    }
  }
}`;
