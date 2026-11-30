/**
 * One compact search page: enough metadata to classify an item without paying
 * for every comment in the org. `--detail` loads the whole thread separately.
 *
 * `first: 100` is GitHub's page maximum. The `last:` and `first:` caps bound
 * each candidate; the last 10 thumbs-up are enough to spot an acknowledgement
 * without pulling every reactor. A thread's reactions are read from its last
 * comment only, which pays for reading the 20 newest threads.
 */
const THUMBS =
  "thumbs: reactions(content: THUMBS_UP, last: 10) { nodes { user { login } } }";

export const SEARCH_QUERY = `
query Balls($search: String!, $after: String) {
  search(query: $search, type: ISSUE, first: 100, after: $after) {
    nodes {
      __typename
      ... on Issue {
        number title body url createdAt updatedAt closed
        repository { nameWithOwner isArchived }
        author { login __typename }
        assignees(first: 10) { nodes { login } }
        ${THUMBS}
        comments(last: 5) {
          nodes {
            author { login __typename }
            body createdAt
            ${THUMBS}
          }
        }
      }
      ... on PullRequest {
        number title body url createdAt updatedAt closed merged mergeable isDraft
        repository { nameWithOwner isArchived }
        author { login __typename }
        assignees(first: 10) { nodes { login } }
        ${THUMBS}
        headRefOid
        commits(last: 1) { nodes { commit { committedDate } } }
        reviewRequests(first: 10) {
          nodes {
            requestedReviewer {
              ... on User { login }
              ... on Bot { login }
              ... on Team { name }
            }
          }
        }
        requests: timelineItems(itemTypes: [REVIEW_REQUESTED_EVENT], last: 20) {
          nodes {
            ... on ReviewRequestedEvent {
              createdAt
              requestedReviewer {
                ... on User { login }
                ... on Bot { login }
              }
            }
          }
        }
        statusCheckRollup { state }
        reviews(last: 5) {
          nodes {
            author { login __typename }
            body state createdAt submittedAt
            commit { oid }
            ${THUMBS}
          }
        }
        latestOpinionatedReviews(first: 50) {
          nodes {
            author { login __typename }
            body state createdAt submittedAt
            commit { oid }
          }
        }
        comments(last: 5) {
          nodes {
            author { login __typename }
            body createdAt
            ${THUMBS}
          }
        }
        reviewThreads(last: 20) {
          nodes {
            isResolved
            comments(last: 5) {
              nodes {
                author { login __typename }
                body state createdAt publishedAt
                pullRequestReview { commit { oid } }
              }
            }
            tail: comments(last: 1) { nodes { ${THUMBS} } }
          }
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}
`;
