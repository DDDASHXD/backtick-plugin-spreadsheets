# Replacing core providers

Use a disposable installation and a tested backup. Provider switches can affect every user. Keep access to the built-in administrator session and deployment configuration.

## Authentication

Set instance scope, `server: true`, `restart: true` and `"replaces": ["authentication"]`. Register the service in the server entry. This example delegates to Backtick’s session resolver.

```ts
api.provide("authentication", ({ token, resolveUser }) => resolveUser(token))
```

The provider receives the cookie jar, session token and built-in resolver. Return a valid user document or null. Preserve disabled-account and expiration checks. Calling getCurrentUser recursively inside this provider can re-enter it. The recovery endpoint uses built-in session validation.

## Collaboration

Set instance scope, restart, server and client to true where applicable, with `"replaces": ["collaboration"]`. Use `api.role` to distinguish web and collaboration activation. Register a server factory.

```ts
api.provide("collaboration", ({ createCollabServer }) => createCollabServer())
```

The factory also receives the notes collection accessor. Return a service with async listen(port, hostname) and destroy() methods. Persist durable Markdown before shutdown. A switch resets provider-specific Yjs state. The host can cancel a pending switch after an unclean shutdown.

In the client entry export a named `collaboration` function. It receives source and rich CodeMirror views, noteId, auth, signal and onUnload. Enforce write access, authenticate peers and remove listeners on disconnect. The default client activation function has a separate lifetime.

Review the [server startup](https://github.com/DDDASHXD/Backtick/blob/v0.0.3/server/collab-listen.ts) and [client binding](https://github.com/DDDASHXD/Backtick/blob/v0.0.3/lib/collab/extension.ts) together. Select the implementation explicitly, restart and verify an edit survives disconnect, reconnect and a full restart before rolling out.
