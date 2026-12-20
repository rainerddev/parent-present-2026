import { createServer } from "node:http";

const port = 3000;

createServer((_request, response) => {
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Vienna trip</title>
  </head>
  <body>
    <h1>Vienna trip</h1>
    <p>Trip planning and 2027 events are coming soon.</p>
  </body>
</html>`);
}).listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
