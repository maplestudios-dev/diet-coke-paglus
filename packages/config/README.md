# @dcc/config

Shared lint/format/tsconfig presets for the monorepo.

## Exports

| Subpath | What |
|---|---|
| `@dcc/config/eslint` | Base flat config (TS, recommended rules, ignores) |
| `@dcc/config/eslint/react` | Base + React (placeholder until web is migrated) |
| `@dcc/config/prettier` | Shared Prettier config |
| `@dcc/config/tsconfig/base` | Strict TS baseline |
| `@dcc/config/tsconfig/library` | For packages that emit declarations |
| `@dcc/config/tsconfig/node` | For Node-only apps (api) |

## Usage

```js
// apps/api/eslint.config.js
import config from "@dcc/config/eslint";
export default config;
```

```json
// packages/shared/tsconfig.json
{ "extends": "@dcc/config/tsconfig/library" }
```

## Status

Phase 1: package scaffolded with the configs ready to import. `@dcc/web` keeps its existing eslint config until a later refactor PR aligns it.
