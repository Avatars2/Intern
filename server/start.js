import { createApp } from "./server.js";

const PORT = 3001;
const HOST = "127.0.0.1";
const app = createApp("tasks.db");

app.listen(PORT, HOST, () => {
  console.log(`Task API listening on http://${HOST}:${PORT}`);
});
