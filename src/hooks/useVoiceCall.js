import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { startVoiceSession, endVoiceSession } from "@/lib/server-fns";

// The one line the browser may send. What the greeting says belongs in the voice instructions.
const OPENING = { type: "session.commentary.append", delegation_id: null, content: "Begin the conversation now." };

const errorText = (error) => {
  const status = error?.status ?? error?.response?.status;
  if (status === 401 || status === 403) return "Sign in to talk to the assistant.";
  if (status === 402) return "The assistant is unavailable right now.";
  if (status === 422) return "The assistant could not start. Try again.";
  if (status === 429) return "The assistant is busy right now. Try again shortly.";
  if (status === 502 || status === 503) return "Could not connect to the assistant. Try again.";
  return error?.message || "Could not start the call. Try again.";
};

export default function useVoiceCall() {
  const startSession = useServerFn(startVoiceSession);
  const endSession = useServerFn(endVoiceSession);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [lines, setLines] = useState([]);
  const [muted, setMuted] = useState(false);
  const [blockedAudio, setBlockedAudio] = useState(false);
  const media = useRef({ pc: null, stream: null, channel: null, sessionId: null, audio: null });

  const stop = useCallback(
    async ({ hangUp = true } = {}) => {
      const { pc, stream, channel, sessionId } = media.current;
      media.current = { pc: null, stream: null, channel: null, sessionId: null, audio: null };
      stream?.getTracks().forEach((track) => track.stop());
      try {
        channel?.close();
      } catch {
        /* already closed */
      }
      try {
        pc?.close();
      } catch {
        /* already closed */
      }
      if (hangUp && sessionId) {
        try {
          await endSession({ data: { sessionId } });
        } catch {
          /* the call is over either way */
        }
      }
    },
    [endSession],
  );

  // Leaving the page ends the call, so a session never keeps running in the background.
  useEffect(() => () => void stop(), [stop]);

  const append = (role, delta) =>
    setLines((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) return [...prev.slice(0, -1), { role, text: `${last.text}${delta}` }];
      return [...prev, { role, text: delta }];
    });

  const handleEvent = (raw) => {
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      return;
    }
    if (event?.type === "session.input_transcript.delta" && event.delta) append("you", event.delta);
    if (event?.type === "session.output_transcript.delta" && event.delta) append("assistant", event.delta);
    if (event?.type === "error") setError(event.message || "The assistant reported an error.");
  };

  const start = useCallback(async () => {
    setError("");
    setLines([]);
    setMuted(false);
    setBlockedAudio(false);
    setStatus("connecting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const pc = new RTCPeerConnection();
      const audio = new Audio();
      audio.autoplay = true;
      media.current = { pc, stream, channel: null, sessionId: null, audio };

      pc.ontrack = (event) => {
        audio.srcObject = event.streams[0];
        audio.play().catch(() => setBlockedAudio(true));
      };
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const channel = pc.createDataChannel("oai-events");
      media.current.channel = channel;
      channel.onmessage = (event) => handleEvent(event.data);
      channel.onopen = () => {
        channel.send(JSON.stringify(OPENING));
        setStatus("live");
      };

      await pc.setLocalDescription(await pc.createOffer());
      // A single offer and answer: wait for ICE gathering to finish, never trickle candidates.
      await new Promise((resolve) => {
        if (pc.iceGatheringState === "complete") return resolve();
        const done = () => {
          if (pc.iceGatheringState === "complete") {
            pc.removeEventListener("icegatheringstatechange", done);
            resolve();
          }
        };
        pc.addEventListener("icegatheringstatechange", done);
        setTimeout(resolve, 5000);
      });

      const answer = await startSession({ data: { sdp: pc.localDescription.sdp } });
      media.current.sessionId = answer.sessionId;
      await pc.setRemoteDescription({ type: "answer", sdp: answer.sdp });
    } catch (failure) {
      await stop();
      setError(errorText(failure));
      setStatus("error");
    }
  }, [startSession, stop]);

  const hangUp = useCallback(async () => {
    await stop();
    setStatus("ended");
  }, [stop]);

  const toggleMute = () => {
    const next = !muted;
    media.current.stream?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  };

  const resumeAudio = () => {
    media.current.audio
      ?.play()
      .then(() => setBlockedAudio(false))
      .catch(() => setBlockedAudio(true));
  };

  return { status, error, lines, muted, blockedAudio, start, hangUp, toggleMute, resumeAudio };
}