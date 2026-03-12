import z from "zod";

const HelloWorldSchema = z.object({
    who: z.string().optional()
});

export { HelloWorldSchema };