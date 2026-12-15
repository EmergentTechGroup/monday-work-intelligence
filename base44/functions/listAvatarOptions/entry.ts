import { createClientFromRequest } from "npm:@base44/sdk";
import { AVATAR_OPTIONS } from "../../shared/avatarOptions.js";

const TAVUS_FACES_URL = "https://tavusapi.com/v2/faces";
const TAVUS_CONVERSATIONS_URL = "https://tavusapi.com/v2/conversations";

function rowsFrom(body: any) {
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.faces)) return body.faces;
  if (Array.isArray(body)) return body;
  return [];
}

function replicaIdFrom(row: any) {
  const id = row?.replica_id ?? row?.face_id;
  return typeof id === "string" ? id : null;
}

function responseHeaders() {
  return { "cache-control": "no-store" };
}

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405, headers: responseHeaders() });
  }

  const base44 = createClientFromRequest(req);
  let caller: any;
  try {
    caller = await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to view the avatar list." }, { status: 401, headers: responseHeaders() });
  }

  const apiKey = Deno.env.get("TAVUS_API_KEY") || "";
  const headers = { accept: "application/json", "x-api-key": apiKey };
  const availability = new Map<string, boolean | null>(
    AVATAR_OPTIONS.map((option) => [option.replica_id, null]),
  );

  if (apiKey) {
    try {
      const faceIds = AVATAR_OPTIONS.map((option) => option.replica_id).join(",");
      const url = `${TAVUS_FACES_URL}?face_type=system&verbose=true&only_available=false&face_ids=${encodeURIComponent(faceIds)}`;
      const response = await fetch(url, { headers });

      if (response.ok) {
        const body = await response.json();
        for (const face of rowsFrom(body)) {
          const id = replicaIdFrom(face);
          if (id && availability.has(id)) {
            availability.set(id, face?.status === "completed" && face?.available_for_plan !== false);
          }
        }
      }
    } catch {
      // Keep availability unknown; the client can still use the local list and Tavus validates a call.
    }
  }

  const options = AVATAR_OPTIONS.map((option) => ({
    replica_id: option.replica_id,
    name: option.name,
    available: availability.get(option.replica_id) ?? null,
  }));

  if (caller?.role !== "admin") {
    return Response.json({ ok: true, options }, { headers: responseHeaders() });
  }

  let sessions: any[] = [];
  try {
    const result = await base44.asServiceRole.entities.AvatarSession.list({
      limit: 5,
      sort: "-started_at",
    });
    sessions = Array.isArray(result) ? result : result?.items ?? [];
  } catch {
    sessions = [];
  }

  const recent = await Promise.all(
    sessions.slice(0, 5).map(async (session) => {
      let replicaId = typeof session?.replica_id === "string" ? session.replica_id : null;

      if (!replicaId && apiKey && typeof session?.conversation_id === "string") {
        try {
          const response = await fetch(
            `${TAVUS_CONVERSATIONS_URL}/${encodeURIComponent(session.conversation_id)}`,
            { headers },
          );
          if (response.ok) {
            const conversation = await response.json();
            replicaId = replicaIdFrom(conversation);
          }
        } catch {
          // Recent-session summaries do not fail if Tavus cannot resolve an older session.
        }
      }

      return {
        started_at: typeof session?.started_at === "string" ? session.started_at : null,
        replica_id: replicaId,
        name: AVATAR_OPTIONS.find((option) => option.replica_id === replicaId)?.name ?? null,
      };
    }),
  );

  return Response.json({ ok: true, options, recent }, { headers: responseHeaders() });
}
