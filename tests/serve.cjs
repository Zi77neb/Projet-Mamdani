const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const root = path.resolve(__dirname,"..");
const types = {
  ".html":"text/html; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",
  ".png":"image/png",
  ".jpg":"image/jpeg"
};

http.createServer(async (request,response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url,"http://localhost").pathname);
    const relative = pathname === "/" ? "index.html" : pathname.slice(1);
    const filename = path.resolve(root,relative);
    const type = types[path.extname(filename)];
    if (!filename.startsWith(root+path.sep) || !type) {
      response.writeHead(404).end();
      return;
    }
    const content = await fs.readFile(filename);
    response.writeHead(200,{"Content-Type":type}).end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(4173,"127.0.0.1");
