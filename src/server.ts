import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const port = Number(process.env.PORT ?? 3000);
const repositoryRoot = resolve(__dirname, "..");
const publicRoot = join(repositoryRoot, "public");

const contentTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function filePathFor(urlPath: string): string | null {
  const decodedPath = decodeURIComponent(urlPath);
  const relativePath = normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const cleanPath = relativePath.replace(/^[/\\]+/, "");
  const root = cleanPath.startsWith("pictures/")
    ? repositoryRoot
    : cleanPath.startsWith("data/")
      ? repositoryRoot
      : publicRoot;
  const filePath = resolve(root, cleanPath);
  return filePath.startsWith(`${root}/`) ? filePath : null;
}

createServer((request, response) => {
  const requestPath = new URL(request.url ?? "/", "http://localhost").pathname;
  const filePath = filePathFor(requestPath === "/" ? "/index.html" : requestPath);

  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath)] ?? "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
}).listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
