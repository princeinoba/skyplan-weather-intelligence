import { handleLocations } from "../src/server/handlers.mjs";
export default async function handler(request, response) {
  const webRequest = new Request(`https://${request.headers.host ?? "skyplan.invalid"}${request.url}`, { method: request.method, headers: request.headers });
  const result = await handleLocations(webRequest);
  response.status(result.status);
  for (const [key, value] of result.headers) response.setHeader(key, value);
  response.send(Buffer.from(await result.arrayBuffer()));
}
