import { Controller, Get, Post, Body, ZodValidationPipe, ServerResponse } from "@cristianrg/fastpress";
import { HelloWorldSchema } from "./helloword.zod";
import z from "zod";
import { HelloWorldService } from "./helloworld.service";

@Controller("/hello")
class HelloworldController {
    
    @Get("/")
    async getHelloWorld() {
        const message = HelloWorldService.getHelloWorld();
        return new ServerResponse(200, message);
    }

    /*
        * This endpoint demonstrates how to use Zod for validating request bodies in FastPress.
        * It accepts an optional "who" parameter in the request body, which defaults to "World" if not provided.
    */
    @Post("/")
    async postHelloWorld(
        @Body(undefined, new ZodValidationPipe(HelloWorldSchema)) body: z.infer<typeof HelloWorldSchema>
    ) {
        const who = body.who || "World";
        const message = `Hello, ${who}!`;
        return new ServerResponse(200, message);
    }
}

export default HelloworldController;