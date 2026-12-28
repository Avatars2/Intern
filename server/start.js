import { createApp } from "./server.js";

const PORT = 3001;
const app = createApp("tasks.db");

app.listen(PORT, () => {
  console.log(`Task API listening on http://localhost:${PORT}`);
});
