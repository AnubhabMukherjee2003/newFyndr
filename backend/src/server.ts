import { createChatServer } from "./modules/community/chatSocket";
import { app } from "./app";
import { ensureSeedAdmin } from "./config/adminBootstrap";
import { env } from "./config/env";

ensureSeedAdmin()
  .then(() => {
    createChatServer(app).listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  })
  .catch((error) => {
    console.error("Server startup blocked: admin bootstrap failed.", error);
    process.exit(1);
  });
