# Contract: `AssetSearchResultItem`

Used by asset search responses and stored as the `data` JSON of each asset search index document.

## Added fields

```ts
workflowStatus?: WorkflowStatus;     // 'Draft' | 'InReview' | 'Reviewed' | 'Published'
hasRequestedChanges?: boolean;
```

- Both fields are optional so documents indexed before this change still decode.
- Consumers MUST treat absent `workflowStatus` as "unknown".
- Fields are populated from `workflow.status` and `workflow.has_requested_changes` when the asset is indexed.
- Search query parameters, aggregations and the index mapping are unchanged.
