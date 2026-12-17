# Ripple

Ripple maps the services, databases and APIs an engineering team maintains. Before a maintenance window, select a resource to see who owns it, what it uses and which other services depend on it directly.

## Quick start with sample data

Install Node.js 24 with npm and start Docker with Docker Compose available. Run these commands from the repository root in the first terminal.

~~~sh
npm run setup
docker compose up -d --wait mongo
npm run seed
npm run api
~~~

Leave the API running. In a second terminal, start the frontend from the repository root.

~~~sh
npm run web
~~~

Open [Ripple](http://localhost:5173). On a fresh database, the seed command verifies **24 resources and 22 links**. Select **Product DB** and click **Simulate failure**. You should see two directly affected services and four indirectly affected resources.

The catalog includes 18 production resources, three staging resources and three development resources. Filter by **Staging** and simulate a **Trace Collector** failure. Checkout Preview is degraded because tracing is optional. Simulate **Payment Sandbox** instead and Checkout Preview becomes unavailable. Neither failure affects production.

If Ripple is already running, run `npm run seed` from the repository root and reload the workspace. The command adds missing resources. For matching sample names, owners and types in the same or an unspecified environment, it fills in missing environment, criticality, technology, description and tags. It preserves existing values and dependency choices. It always targets `mongodb://127.0.0.1:27017/ripple`, even if the API uses a custom `MONGODB_URI`. Skip the seed step to start with an empty database on a fresh install.

### Local configuration

Check [API readiness](http://127.0.0.1:4000/api/v1/health) if the workspace does not load. The API listens on loopback port 4000. Vite proxies /api requests to it. MongoDB listens on loopback port 27017. To use another database, copy .env.example to .env and change MONGODB_URI. Keep credentials out of Git.

Stop both Node processes with Ctrl+C and run `docker compose stop mongo`. The named volume retains saved data.

![Dependency map for the optional commerce dataset](docs/screenshots/map.png)

## Using the workspace

To extend the map, add a resource with its name, type and owner. When adding the next resource, search **Dependencies** and choose **Required** or **Optional** for each system it uses. Clicking outside the editor with unsaved changes lets you keep editing or discard the draft. An arrow from Orders to Inventory means that Orders calls Inventory. Select Inventory and Orders appears under **Used by**.

Switch between **Dependency map** and **Catalog** to explore the same records. Search by name, type or team. Select a resource to change its owner, type or links. Renaming a resource updates its incoming links. The editor assigns stable UUIDs to legacy resources on the next workspace save. Names remain unique across the workspace, including across environments. Remove incoming links before deleting a resource.

[Resource editor](docs/screenshots/editor.png) · [Command menu](docs/screenshots/commands.png)

### Connect resources on the map

Drag the circle on the right edge of a resource onto a dependency. For example, drag from Storefront to Catalog if Storefront uses Catalog. You can also use **Connect resources** in the map controls and select the two nodes in order. Choose **Required** or **Optional**, then **Connect** to save.

Click a line to edit it. Choose a new target on the canvas or from the dropdown, then **Save**. The trash icon asks you to confirm removal of the link. Both resources remain in the workspace. **Esc** cancels a draft. Simulations, snapshots and history are read-only.

![Choosing an optional dependency on the map](docs/screenshots/connection.png)

### Navigate the graph

- Drag the background to pan and use the mouse wheel to zoom around the pointer. Drag a resource to move it. Fit map frames the entire graph. Restore automatic layout clears manual positions.
- Toggle the minimap and click a location to center it. On narrow screens the initial view keeps labels readable. Pan to explore or use Fit map for an overview.
- Press **Ctrl+K** or **Cmd+K** to search commands and resources. Use the arrow keys to move and **Enter** to select. Press **Esc** or click outside to close the menu.
- Press **/** to focus workspace search. Filter by type, owner, environment and criticality. Filters dim other nodes on the map and hide other catalog rows. A simulation always evaluates the complete saved graph.
- Click a catalog heading to sort, then click again to reverse the order. Select a row and switch to the map to inspect its connections.
- Drag the panel divider on desktop to resize it. Double-click the divider to reset its width.

Theme, view, panel width, minimap visibility and manual node positions are local browser preferences. Moving a node leaves MongoDB and the workspace revision untouched. Simulation layouts are temporary.

![Catalog sorted by owner in dark mode](docs/screenshots/catalog.png)

## Simulate a failure

1. Choose a resource on the map or in the catalog and click **Simulate failure**. Ripple analyses the saved revision without contacting the resources.
2. Select an affected service in the panel to highlight its failure path. The map points from a consumer to its dependency. The explanation follows the failure in the opposite direction.
3. Use **Full map** to inspect unaffected services. Dashed links are optional. The panel lists groups of mutually dependent resources and isolated resources.
4. Choose **Save snapshot** to record the graph, revision, results and time in MongoDB. **History** opens the latest 50 saved simulations. Exit a snapshot to return to the editable workspace.

![Ripple tracing the Product DB failure through Inventory and Checkout to Storefront](docs/screenshots/impact.png)

The screenshot shows the commerce test case with an optional Catalog link and a required Inventory link. The highlighted route explains why Storefront is still unavailable.

### How to interpret the result

An all-required path to the failed resource predicts **Unavailable**. If every route contains an optional link, the prediction is **Degraded**. Existing dependencies start as required. Edit a resource to mark individual links optional. The model assumes degradation propagates to consumers. It cannot infer retries, fallback logic or actual uptime.

Two breadth-first traversals over reversed links determine reachability and severity. The shortest route determines whether impact is direct. The displayed path is the shortest route that explains the predicted severity, so it can be longer. Each affected resource counts once and the source is counted separately. Tarjan's algorithm identifies strongly connected components. Traversals take O(V + E) time plus the cost of returning the paths.

### Try a reproducible case

With the [sample data](#quick-start-with-sample-data), simulate a Product DB failure. Catalog and Inventory are both unavailable. Exit the simulation, change the link from Catalog to Product DB to **Optional**, save it and repeat the simulation. Catalog now degrades, but Commerce Gateway still has a required route through Checkout and Inventory.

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

### Simulation API

| Route | Behavior |
| --- | --- |
| POST /api/v1/simulations | Send source and version for a preview. Include save set to true to persist the server-generated snapshot. Stale revisions return 409. |
| GET /api/v1/simulations | Returns the latest 50 summaries, newest first. |
| GET /api/v1/simulations/:id | Returns the saved workspace and report, or 404. |

## Verification

~~~sh
npm test
npm run test:mongo
npm run build
~~~

The first command checks the graph and HTTP behavior with an isolated test store. The MongoDB test also verifies saved history after a graph change. It connects to 127.0.0.1 on port 27017, creates a uniquely named test database, verifies persistence across reconnects and stale-write rejection, then removes the test database. The build checks both TypeScript projects and generates the frontend in apps/web/dist. GitHub Actions runs these checks on pushes and pull requests.

For a manual check, create two linked resources, refresh, inspect both directions and try deleting the referenced resource. Remove the link and confirm deletion succeeds.

## Current limits

This is a local, single-workspace application without authentication. Keep it on loopback. Large or cyclic graphs can have overlapping edges. Analysis uses the declared graph across all environments. Saved history has no automatic expiration. The map currently shows declared relationships and cannot infer live availability.

## AI-assisted development

### Development activities with Code0

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to review implementation edge cases and suggest follow-up checks. Code0 was an aid for investigation and test planning; I independently traced the code and ran the repository tests before accepting any result.

| Development activity | How Code0 helped | Independent verification | Final outcome |
| --- | --- | --- | --- |
| Rename resource dependencies | I asked Code0 to identify whether renaming a resource could leave stale names in required or optional links. It directed the review toward `needs`, `optional` and consumers of the renamed resource. | I traced [upsert](apps/web/src/features/topology/records.ts) and ran [the rename test](tests/analysis.test.ts). The test covers renaming a database used as both required and optional. | Renaming now updates every consumer's required and optional references, preserves the resource ID and leaves unrelated links unchanged. |
| Change dependencies on the canvas | Code0 helped break down redirect, remove and change-type scenarios for drag-to-connect and connection controls. | I inspected [changeLink](apps/web/src/features/topology/records.ts) and [the connection tests](tests/connections.test.ts), including stale links, duplicate links and self-links. I also checked Escape handling in [Connections.tsx](apps/web/src/features/topology/Connections.tsx). | The final implementation rejects invalid/stale connections, preserves unrelated links and optional metadata, and lets Escape or cancel close the draft without saving. |
| Improve failure propagation | Code0 helped frame a mixed-route case where a service has both a short optional path and a longer required path to a failed resource. | I reviewed [the graph traversal](apps/api/src/domain/graph.ts) and ran [the analysis tests](tests/analysis.test.ts). The tests cover optional degradation, required-route unavailability, cycles and shortest paths. | A longer required route now overrides a shorter optional route, while cycles, isolated resources and transitively affected services remain correctly classified. |
| Verify MongoDB save and history behavior | Code0 suggested checking revision conflicts, reconnect persistence and snapshot history together instead of validating only the happy path. | I inspected [the MongoDB store](apps/api/src/workspace.ts) and [the integration test](apps/api/src/mongo.integration.ts), then ran `npm run test:mongo`. | The database retains work across reconnects, rejects stale writes, preserves saved simulation snapshots and does not overwrite a newer revision. |

### Completed work with Codex

I used Codex for the following work. The linked tests show how to reproduce the checks.

| Task | Codex contribution | Verification and outcome |
| --- | --- | --- |
| Edit dependencies on the canvas | Added drag-to-connect and controls for redirecting, changing or removing a link. | [Connection tests](tests/connections.test.ts) confirm that redirecting an optional link preserves its type and unrelated links. Removing it clears its optional metadata. |
| Predict failure impact | Helped implement the rules for resources that depend on a failed service through several paths. | [Analysis tests](tests/analysis.test.ts) cover a shorter optional path and a longer required path to the same service. The required path makes the service unavailable. |
| Verify MongoDB persistence | Helped write an integration test for reconnects, conflicting edits and saved simulations. | I ran `npm run test:mongo` locally. The [integration test](apps/api/src/mongo.integration.ts) passed. MongoDB retained the dependency after reconnecting, rejected a stale write and returned the original snapshot after the live graph changed. |
