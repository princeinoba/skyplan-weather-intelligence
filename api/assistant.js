import { handleAssistant } from "../src/server/handlers.mjs";
export default async function handler(request, response) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const webRequest = new Request(`https://${request.headers.host ?? "skyplan.invalid"}${request.url}`, { method: request.method, headers: request.headers, body, duplex: body ? "half" : undefined });
  const result = await handleAssistant(webRequest);
  response.status(result.status);
  for (const [key, value] of result.headers) response.setHeader(key, value);
  if (result.body) {
    const reader = result.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      response.write(Buffer.from(value));
    }
    response.end();
  } else response.send();
}
