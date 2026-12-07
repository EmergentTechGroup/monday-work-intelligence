import { createMiddleware } from "@tanstack/react-start";

/**
 * Permissions-Policy on every response this app serves.
 *
 * Camera and microphone are granted to this app's own origin, which is where the voice assistant
 * opens the microphone, and to the video avatar's call host, which runs the camera call inside an
 * iframe on its own domain (a frame only gets a feature the top-level policy delegates to it).
 * Geolocation is denied to everyone. A policy the platform already sent is left untouched, so the
 * two can never disagree.
 */
const POLICY = 'camera=(self "https://*.daily.co"), microphone=(self "https://*.daily.co"), geolocation=()';

export const permissionsPolicyMiddleware = createMiddleware({ type: "request" }).server(async ({ next }) => {
  const result = await next();
  const response = result?.response;
  if (!(response instanceof Response) || response.headers.has("Permissions-Policy")) return result;

  const headers = new Headers(response.headers);
  headers.set("Permissions-Policy", POLICY);
  // 204 and 304 must be built without a body; everything else keeps its stream.
  const body = response.body && response.status !== 204 && response.status !== 304 ? response.body : null;
  return {
    ...result,
    response: new Response(body, { status: response.status, statusText: response.statusText, headers }),
  };
});