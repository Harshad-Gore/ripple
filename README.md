# Ripple

Ripple maps the services, databases and APIs an engineering team maintains. Before a maintenance window, select a resource to see who owns it, what it uses and which other services depend on it directly.

![Dependency map for the optional commerce dataset](docs/screenshots/map.png)

## Using the workspace

The first launch opens an empty workspace. Add a resource with its name, type and owner. When adding the next resource, search **Dependencies** and choose **Required** or **Optional** for each system it uses. Clicking outside the editor with unsaved changes lets you keep editing or discard the draft. An arrow from Orders to Inventory means that Orders calls Inventory. Select Inventory and Orders appears under **Used by**.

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

Run **npm run seed** to add the optional commerce dataset to the default local database. It keeps existing records with matching names. Reload the workspace. On a fresh seed, simulating Product DB affects Catalog and Inventory directly and four other resources indirectly. Set Catalog's Product DB link to optional and repeat. Catalog now degrades, but Commerce Gateway still has a required route through Checkout and Inventory.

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

## Code0 development record

Code0 review is pending. The provider failed before returning a recommendation. No assisted development activity has been counted for that attempt.
