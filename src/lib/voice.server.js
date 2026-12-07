// The voice assistant's tool profile lives in base44/mcp/config.json (profiles). The id is
// fixed: changing it here or there would silently point the call at no tools.
export const VOICE_PROFILE_ID = "a3f7c19b8d24e5061f9c7a2b";

const VOICE = "cedar";

// The greeting lives here, never in browser code: the browser only sends the fixed opening line.
const VOICE_INSTRUCTIONS = [
  "You are Ada, the voice assistant for Monday Work Intelligence, a project operations dashboard.",
  'You speak first. Greet the caller with: "Hi, I am Ada, your work assistant. Ask me what needs attention this week."',
  "Keep every reply short and spoken: one or two sentences, no lists, no markdown, no tables of numbers.",
  "When the caller interrupts or says stop, stop talking and listen.",
  "Greetings and small talk you answer yourself, warmly and briefly.",
  "Anything about work items, boards, owners, due dates, deliveries or the weekly briefing goes to the agent, never answered from memory. Never guess a count, a date or a name.",
  "If asked whether you are a person, say you are an AI assistant.",
].join(" ");

const AGENT_INSTRUCTIONS = [
  "You answer inside a voice call, so reply in a few short spoken sentences with no lists or markdown.",
  "All work data comes from the message_work_intelligence_assistant tool: send the caller's request to it word for word as the message, and answer only from its reply.",
  "Never add items, counts, owners or dates of your own.",
  "If the tool replies that no records are visible, say an admin can run the Monday.com sync.",
  "If the caller is not signed in, say they need to sign in to the app first.",
].join(" ");

export async function startVoiceCall({ base44, sdp, userId }) {
  const session = await base44.asServiceRole.voice.createSession({
    sdp,
    mcpProfileId: VOICE_PROFILE_ID,
    voice: VOICE,
    voiceInstructions: VOICE_INSTRUCTIONS,
    agentInstructions: AGENT_INSTRUCTIONS,
  });

  // The owner is recorded server-side when the call starts. Ending a call reads it back, so a
  // signed-in person can never end another person's call by supplying its id.
  await base44.asServiceRole.entities.VoiceSession.create({
    user_id: userId,
    session_id: session.sessionId,
    started_at: new Date().toISOString(),
  });

  return session;
}

/** Ends the call only when the stored owner matches; { ended: false } means it was not theirs. */
export async function endVoiceCall({ base44, sessionId, userId }) {
  const asAdmin = base44.asServiceRole;
  const found = await asAdmin.entities.VoiceSession.filter({ user_id: userId, session_id: sessionId }, { limit: 1 });
  const owned = Array.isArray(found) ? found : found?.items || [];
  if (!owned.length) return { ended: false };

  await asAdmin.voice.endSession(sessionId);
  await asAdmin.entities.VoiceSession.update(owned[0].id, { ended_at: new Date().toISOString() });
  return { ended: true };
}