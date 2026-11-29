# Contract: `POST /api/geometries` stream

Existing endpoint; response is `text`, one geometry per line, lines separated by `\n`.

## Before

```text
{id};{assetId};;{accessType};{x};{y}
```

## After

```text
{id};{assetId};;{accessType};{x};{y};{workflowState}
```

- `workflowState` is appended last. Numeric code of `MapWorkflowState`
  (0 Draft, 1 InReview, 2 Reviewed, 3 Published, 4 RequestedChanges).
- Parsers MUST treat a missing or empty seventh token as "unknown" (neutral color).
- The first six fields are unchanged in position and meaning.
- Authorization and the set of returned geometries are unchanged (`@Authorize.User()`,
  workgroup-restricted query).
- Size impact: constant 2 bytes per line.
