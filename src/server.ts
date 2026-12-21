import { Storage } from "./storage.js";
import { api } from "./router.js";

const store = new Storage(process.env.DATA_FILE ?? "data/db.json");
const server = api(store);
server.listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => {
  const address = server.address();
  if (address && typeof address !== "string") console.log("http://127.0.0.1:" + address.port);
});

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close(async () => {
    await store.drain();
    console.log("Server closed");
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
