import { FastifyInstance } from "fastify";
import { verifyAdmin } from "../hooks/user-auth";

// Журнал действий — только для администратора
const auditRouters = async (app: FastifyInstance) => {
  app.get(
    "/",
    {
      preHandler: [verifyAdmin],
      schema: {
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1 },
            limit: { type: "integer", minimum: 1, maximum: 200 },
            user_id: { type: "integer", minimum: 1 },
            method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"] },
            result: { type: "string", enum: ["success", "error"] },
            date_from: { type: "string", format: "date" },
            date_to: { type: "string", format: "date" },
            search: { type: "string", maxLength: 200 },
          },
        },
      },
    },
    getAuditLog
  );
  app.get("/users", { preHandler: [verifyAdmin] }, getAuditUsers);
};

async function getAuditLog(req) {
  return await this.auditHandlers.list(req.query);
}

async function getAuditUsers() {
  return await this.auditHandlers.users();
}

export default auditRouters;
