import { createServer } from "@cristianrg/fastpress";

// You can register your controllers, services, and other modules here if needed.
// Remember all .controller.ts files in the src/modules directory are automatically registered as controllers by FastPress, so you don't need to manually import them here unless you want to customize their registration
// or if you want to register internal modules by fastpress that are not in the src/modules directory.
// For example:

/*
import { createServer, AuthController } from '@cristianrg/fastpress';

await createServer({
    controllers: [AuthController],
});

*/

createServer((app) => {
    console.log("Your FastPress server is running!");
    console.log("Visit http://localhost:3000/hello to see the Hello World controller in action.");
});