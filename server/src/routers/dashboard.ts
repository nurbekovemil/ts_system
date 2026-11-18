import { FastifyInstance } from "fastify";

import { verifyUserAuth } from "../hooks/user-auth";

const dashboardRouters = async (app: FastifyInstance) => {
  app.get("/rows/:table", { preHandler: [verifyUserAuth] }, getTableRows);
  app.get("/offers", { preHandler: [verifyUserAuth] }, getInProcessingOffers);
  app.get("/overview", { preHandler: [verifyUserAuth] }, getOverview);
  app.get("/public-stats", {}, getPublicStats); // для главной страницы, без авторизации
};

async function getPublicStats() {
  return await this.dashboardHandlers.getPublicStats();
}

async function getOverview(req, reply) {
  if (req.user.role !== "ADMIN") {
    return reply.code(403).send({ error: "Доступ только для администратора" });
  }
  return await this.dashboardHandlers.getOverview();
}

async function getTableRows(req) {
  const { table } = req.params;
  return await this.dashboardHandlers.getTableRowCounts(table);
}

async function getInProcessingOffers(req) {
  return await this.dashboardHandlers.getInProcessingOffers(req.user);
}
export default dashboardRouters;
