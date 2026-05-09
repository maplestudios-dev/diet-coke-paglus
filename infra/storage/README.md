# infra/storage

S3-compatible object storage configuration for the Diet Coke Club app.

Populated in PR #6 (`feat/p7-storage`). Until then this folder is a placeholder.

## Buckets (target)

| Bucket | Visibility | Contents |
|---|---|---|
| `dcc-scans` | private (signed URLs only) | User-uploaded can-scan images |
| `dcc-avatars` | public-read | User profile avatars (random keys, not enumerable) |

## Key conventions

```text
scans/<userId>/<yyyy>/<mm>/<uuid>.jpg
avatars/<userId>/<uuid>.jpg
```

Ownership is enforced by the API checking that the requesting session's `userId` matches the key prefix.

## CORS (target)

Both buckets allow `PUT` and `GET` from `WEB_ORIGIN` only. Documented in this folder once we wire them in PR #6.
