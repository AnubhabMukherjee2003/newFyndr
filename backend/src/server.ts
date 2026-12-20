import { createChatServer } from "./modules/community/chatSocket";
import { app } from "./app";
import { ensureSeedAdmin } from "./config/adminBootstrap";
import { env } from "./config/env";
import {startPendingMatchWorker} from "./modules/interactions/matchAllowance";

ensureSeedAdmin()
  .then(() => {
    const server=createChatServer(app);
    server.listen(env.PORT, () => {
      const stop=startPendingMatchWorker(app);
      server.once("close",stop);
      console.log(`Server running on port ${env.PORT}`);
    });
  })
  .catch((error) => {
    console.error("Server startup blocked: admin bootstrap failed.", error);
    process.exit(1);
  });
