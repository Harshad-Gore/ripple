# Ripple

Ripple maps the services, databases and APIs an engineering team maintains. Before a maintenance window, select a resource to see who owns it, what it uses and which other services depend on it directly.

## Using the workspace

The first launch opens an empty workspace. Add a resource with its name, type and owner. When adding the next resource, select the systems it uses under **Depends on**. An arrow from Orders to Inventory means that Orders calls Inventory. Select Inventory and Orders appears under **Used by**.

Switch between **Dependency map** and **Catalog** to explore the same records. Search by name, type or team. Select a resource to change its owner, type or links. Names are stable identifiers in this version. Remove incoming links before deleting a resource.

## Run locally

Install Node.js 24 with npm and Docker Compose. From the repository root run

~~~sh
npm run setup
docker compose up -d --wait mongo
npm run api
~~~

In a second terminal run

~~~sh
npm run web
~~~

Open [Ripple](http://localhost:5173). Check [API readiness](http://127.0.0.1:4000/api/v1/health) if the workspace does not load. The API listens on loopback port 4000. Vite proxies /api requests to it. MongoDB listens on loopback port 27017. To use another database, copy .env.example to .env and change MONGODB_URI. Keep credentials out of Git.

Stop both Node processes with Ctrl+C and run `docker compose stop mongo`. The named volume retains saved data.

## Architecture

| Location | Responsibility |
| --- | --- |
| apps/web | React, TypeScript and Vite. The editor handles input, the catalog and SVG map render the same resources, and the API client handles network errors. |
| packages/contracts | Shared TypeScript types and validation for workspace changes and readiness. |
| apps/api | Node.js 24 runs TypeScript directly. Express handles HTTP and Mongoose reads and writes MongoDB. |
| tests | Node test runner coverage for validation, HTTP behavior and layout. |

### API

| Route | Behavior |
| --- | --- |
| GET /api/v1/health | Pings MongoDB. Returns 200 when ready or 503 when unavailable. |
| GET /api/v1/workspace | Returns the current revision and resources. An unused database starts at revision zero. |
| PUT /api/v1/workspace | Validates and replaces the graph only if its revision matches. Returns the saved graph and incremented revision. |

One MongoDB document holds up to 100 resources. A single conditional write keeps links and resources consistent without a multi-document transaction. A stale edit returns 409. Reload the workspace and reapply the change. Invalid names, owners, types, missing targets, repeated links and self-links return 400. Longer cycles are allowed so the map can represent existing architecture.

## Verification

~~~sh
npm test
npm run test:mongo
npm run build
~~~

The first command checks the graph and HTTP behavior with an isolated test store. The MongoDB test connects to 127.0.0.1 on port 27017, creates a uniquely named test database, verifies persistence across reconnects and stale-write rejection, then removes the test database. The build checks both TypeScript projects and generates the frontend in apps/web/dist. GitHub Actions runs these checks on pushes and pull requests.

For a manual check, create two linked resources, refresh, inspect both directions and try deleting the referenced resource. Remove the link and confirm deletion succeeds.

## Current limits

This is a local, single-workspace application without authentication. Keep it on loopback. Large or cyclic graphs can have overlapping edges. Failure simulations, saved impact reports and automated architecture findings are planned. The map currently shows declared relationships and cannot infer live availability.

## Code0 development record

The [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) is installed. No verified Code0 activity has been recorded yet. Before submission, document 3–5 actual uses with the prompt, recommendation, decision, independent check and outcome. Include screenshots or a short recording of the working application.
