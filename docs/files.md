# Binary requests and attachments

Native routes accept ordinary Web request bodies. Use them for custom protocols, streams and content types. A view can send a Blob without base64 encoding.

```ts
const response = await app.fetch(
  { method: "PUT", body: blob, signal },
  new URLSearchParams({ operation: "import" }),
)
if (!response.ok) throw Error("Request failed: " + response.status)
const result = await response.arrayBuffer()
```

In a client, use `api.fetch` with the same arguments. In the [server handler](server.md), inspect the URL and method, authorize the resource, then consume `request.body` as a stream or use `request.formData()`. Return a Response with the correct content type. For large inputs, count bytes during streaming and enforce storage quotas. Configure upstream proxy limits and timeouts. Avoid buffering large bodies in memory.

You control storage, access checks, metadata, retention and deletion. Use durable storage for data that must survive redeployment. Treat supplied filenames as untrusted. Serve untrusted content as downloads or from an isolated origin.

## Workspace attachment helper

For small attachments declare a view and `"extensions": ["txt", "csv"]`. In a view use `await app.files.save("summary.txt", base64)` and `await app.files.list()`. Supply only the base64 payload. Names use ASCII word characters, spaces, dots and hyphens. The suffix must match the declared key.

The helper stores workspace records by plugin, author and filename. Saving again under the same identity replaces the bytes. It returns up to 25 records including content. It has no delete method or public URL. See [limits](limits.md) for sizing.
