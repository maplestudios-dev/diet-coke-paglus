/**
 * <Feature> route registration.
 *
 * Plugin-style: register once from app.ts under a /<feature> prefix.
 * Use `app.withTypeProvider<ZodTypeProvider>()` so every route's
 * `schema: { body, querystring, response }` gives Fastify both runtime
 * validation and TypeScript types for `req.body` / `req.query`.
 *
 * Example wiring (when porting a feature):
 *
 *   import { registerCansRoutes } from "./modules/cans/routes.js";
 *   await app.register(registerCansRoutes, { prefix: "/api/cans" });
 */

import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import {
  TemplateGetQuerySchema,
  TemplateGetResponseSchema,
} from "./schema.js";
import * as service from "./service.js";
// import { requireSession } from "../../auth/middleware.js";

export const registerTemplateRoutes: FastifyPluginAsync = async (rawApp: FastifyInstance) => {
  const app = rawApp.withTypeProvider<ZodTypeProvider>();

  // Public read example. Add `preHandler: requireSession` to any route
  // that needs an authenticated user (most write endpoints will).
  app.get(
    "/",
    {
      schema: {
        querystring: TemplateGetQuerySchema,
        response: { 200: TemplateGetResponseSchema },
      },
    },
    async (req) => service.listThings(req.query),
  );

  // Authenticated example (commented until uncommented in a real module):
  //
  // app.post(
  //   "/",
  //   {
  //     preHandler: requireSession,
  //     schema: {
  //       body: SomePostSchema,
  //       response: { 201: SomePostResponseSchema },
  //     },
  //   },
  //   async (req, reply) => {
  //     const result = await service.createThing(req.session!.userId, req.body);
  //     return reply.code(201).send(result);
  //   },
  // );
};
