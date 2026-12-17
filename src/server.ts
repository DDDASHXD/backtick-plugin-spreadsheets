import type { Server } from "@backticknotes/plugin-sdk"

export default function activate(api: Server) {
  api.route((request) => {
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { Allow: "GET" } })
    }
    return Response.json({ version: api.manifest.version })
  })
}
