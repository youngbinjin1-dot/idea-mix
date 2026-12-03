import {createServer} from "node:http";
import {randomBytes, timingSafeEqual} from "node:crypto";
import {readFileSync, renameSync, writeFileSync} from "node:fs";

const dataFile = process.env.IDEAMIX_DATA_FILE || new URL("./.ideamix-rooms.json", import.meta.url);
const tempFile = dataFile instanceof URL ? new URL("./.ideamix-rooms.tmp", dataFile) : dataFile + ".tmp";
const html = readFileSync(new URL("./아이디어 믹스.html", import.meta.url));
const port = Number(process.env.PORT || 8787);
const key = () => randomBytes(24).toString("hex");
const validId = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value);
let rooms = {};
try { rooms = JSON.parse(readFileSync(dataFile, "utf8")); }
catch (error) { if (error.code !== "ENOENT") throw error; }

function persist(next) {
  writeFileSync(tempFile, JSON.stringify(next), {mode:0o600});
  renameSync(tempFile, dataFile);
  rooms = next;
}

async function body(req) {
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4 * 1024 * 1024) throw Object.assign(new Error(), {status:413});
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error(), {status:400}); }
}

function reply(res, status, data) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(data));
}

function mergeDocuments(existing, incoming, merge) {
  const result = {...existing};
  for (const doc of Array.isArray(incoming) ? incoming : []) {
    if (!doc || !validId(doc.id)) continue;
    Object.defineProperty(result, doc.id, {
      value:merge(Object.hasOwn(result, doc.id) ? result[doc.id] : null, doc),
      enumerable:true, configurable:true, writable:true
    });
  }
  return result;
}

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (req.method === "GET" && (path === "/" || path === "/index.html")) {
      res.writeHead(200, {"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache"});
      res.end(html);
      return;
    }
    if (req.method === "GET" && path === "/api/team") return reply(res, 200, {available:true});
    if (req.method === "POST" && path === "/api/team") {
      if (Object.keys(rooms).length >= 250) return reply(res, 429, {error:"Room limit reached"});
      const id = key(), token = key();
      persist({...rooms, [id]:{token, board:null, ideas:{}, messages:{}, members:{}}});
      return reply(res, 201, {id, token});
    }
    const match = path.match(/^\/api\/team\/([a-f0-9]{48})$/);
    if (!match) return reply(res, 404, {error:"Not found"});
    const id = match[1], room = rooms[id];
    const token = (req.headers.authorization || "").match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    if (!room || !token || !timingSafeEqual(Buffer.from(room.token), Buffer.from(token))) {
      return reply(res, 403, {error:"Invalid invitation"});
    }
    if (req.method === "PUT") {
      const data = await body(req);
      if (!data || typeof data !== "object") return reply(res, 400, {error:"Invalid update"});
      const current = rooms[id];
      const members = {...current.members};
      if (validId(data.member?.id) && typeof data.member.name === "string" && data.member.name.trim()) {
        Object.defineProperty(members, data.member.id, {value:data.member.name.trim().slice(0,40), enumerable:true, configurable:true});
      }
      const ideas = mergeDocuments(current.ideas, data.ideas, (prior, next) => {
        const versions = mergeDocuments(
          mergeDocuments({}, prior?.versions, (_, version) => version),
          next.versions, (_, version) => version
        );
        return {...prior, ...next, versions:Object.values(versions)};
      });
      const messages = mergeDocuments(current.messages, data.messages, (_, next) => next);
      const board = data.board && typeof data.board === "object" ? data.board : current.board;
      const next = {...current, members, board, ideas, messages};
      if (Buffer.byteLength(JSON.stringify(next)) > 4 * 1024 * 1024) return reply(res, 413, {error:"Room data limit reached"});
      persist({...rooms, [id]:next});
    } else if (req.method !== "GET") {
      return reply(res, 405, {error:"Method not allowed"});
    }
    const current = rooms[id];
    reply(res, 200, {board:current.board, ideas:Object.values(current.ideas), messages:Object.values(current.messages), members:Object.values(current.members)});
  } catch (error) {
    if (!res.headersSent) reply(res, error.status || 500, {error:"Unable to process the request"});
  }
});
server.listen(port, process.env.HOST || "127.0.0.1", () => {
  console.log(`Idea Mix listening on port ${server.address().port}`);
});
