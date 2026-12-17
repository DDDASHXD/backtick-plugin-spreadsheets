# Network access and jobs

Native clients can use browser fetch under ordinary origin rules. Native servers can use Node networking, outbound fetch and application-specific credentials. These calls are independent of catalog consent. Keep private credentials on the server. Use deadlines, bound response sizes and validate destinations.

## Host-managed actions

A declared action gives administrators or users a place to approve a destination and supply a token.

```json
{
  "actions": [{
    "id": "status",
    "label": "Read service status",
    "scope": "workspace",
    "method": "GET",
    "url": "https://example.org/api/{resource}"
  }]
}
```

Replace the example URL before connecting. The optional resource placeholder occupies a path segment. The approver supplies the resource value. Use public HTTPS. The host can attach an encrypted bearer credential and validates the destination. Approvals are bound to the version hash and scope. Preserve the installation’s session secret across deployments.

In a view use `await app.http.request("status")`. For POST, PUT, PATCH or DELETE, pass an optional JSON body as the second argument. GET takes no body. Check the returned data shape even when the request succeeds.

## Scheduled or event-driven work

To extend the example, declare a collection and schedule.

```json
{
  "collections": [{ "name": "checks" }],
  "jobs": { "minutes": 60, "events": ["folder.created"], "action": "status" }
}
```

Create **background.js** at the project root. The packer copies this function expression verbatim. It runs in Node. Do not use module exports or TypeScript here.

```js
({ id, event, response }) => [
  { collection: "checks", data: { event, job: id, available: Boolean(response) } }
]
```

Enable the connection in plugin settings. A shared connection needs a workspace owner and a compatible grant. A job action must be a declared GET. Without one, response is null. Events cover note and folder creation, updates, trash and restore. See the [schema](manifest.md) for exact names.

The scheduler retries failures up to three total attempts. The host deduplicates result rows by job ID and array position. External effects can repeat. Make them idempotent and avoid depending on exact timer delivery. Recheck connections and approvals after upgrades.

For in-process work use `api.intercept("note.updated", handler)` in a server entry. The event carries workspace and event name. Hooks run synchronously in the emitting process. They do not provide durable delivery. Use your own queue if you need different guarantees.
