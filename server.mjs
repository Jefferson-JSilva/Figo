import http from "node:http";
import fs from "node:fs";
http
  .createServer((req, res) => {
    const name = req.url === "/" ? "index.html" : req.url.slice(1);
    if (
      !/^[\w.-]+$/.test(name) ||
      !fs.statSync("dist/" + name, { throwIfNoEntry: false })?.isFile()
    )
      return res.writeHead(404).end();
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        svg: "image/svg+xml",
        html: "text/html",
        woff2: "font/woff2",
      }[name.split(".").pop()] || "text/plain",
    );
    fs.createReadStream("dist/" + name).pipe(res);
  })
  .listen(4173, "127.0.0.1");
