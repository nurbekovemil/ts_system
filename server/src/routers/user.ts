import { FastifyInstance } from "fastify";
import * as bcrypt from "bcrypt";

// user types
import {
  userGetAllListResponse,
  userBodyReguest,
  userUpdateReguest,
  userLoginResponse,
  userMessageResponse,
  userGetMe,
} from "../types/user";

// user schemas
import {
  userBodyRequestLoginSchema,
  userBodyRequestUpdateSchema,
  userBodyReguestCreateSchema,
  userGetAllListSchema,
  userChangePasswordSchema,
} from "../schemas/user";

import {
  verifyUserAuth,
  verifyUserAuthAllowExpired,
  verifyAdmin,
} from "../hooks/user-auth";

const userRouters = async (app: FastifyInstance) => {
  app.post("/login", { schema: userBodyRequestLoginSchema }, userLogin);

  app.post(
    "/",
    { preHandler: [verifyAdmin], schema: userBodyReguestCreateSchema },
    userCreate
  );
  app.post("/publuc/registration/", {}, userRegistration);

  app.get(
    "/",
    { preHandler: [verifyUserAuth], schema: userGetAllListSchema },
    userGetAllList
  );

  app.get(
    "/me",
    {
      preHandler: [verifyUserAuthAllowExpired],
    },
    userGetMeH
  );
  app.put(
    "/change-password",
    {
      preHandler: [verifyUserAuthAllowExpired],
      schema: userChangePasswordSchema,
    },
    userChangePassword
  );
  app.get("/:id", { preHandler: [verifyUserAuth] }, getUserById);
  app.get("/profile", { preHandler: [verifyUserAuth] }, getProfile);
  app.put(
    "/",
    {
      preHandler: [verifyAdmin],
      schema: userBodyRequestUpdateSchema,
    },
    userUpdate
  );

  app.put("/status", { preHandler: [verifyAdmin] }, updateUserStatus);

  app.post(
    "/:id/reset-password",
    {
      preHandler: [verifyAdmin],
      schema: {
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "integer", minimum: 1 } },
        },
        body: {
          type: "object",
          required: ["admin_password"],
          properties: { admin_password: { type: "string", minLength: 1 } },
          additionalProperties: false,
        },
      },
    },
    resetUserPassword
  );

  app.put("/user", { preHandler: [verifyUserAuth] }, updateUserData);
  app.delete(
    "/:id",
    {
      preHandler: [verifyAdmin],
    },
    userDelete
  );

  app.get("/template", {}, getUserRegisterTemplate);
};
//////Для ревью

// Защита от перебора с одного адреса по многим учёткам: после 30 неудачных
// попыток с одного IP вход с него закрыт на 15 минут.
// Блокировка самой учётки (5 попыток) хранится в БД — см. UserHandlers.userLogin.
const LOGIN_MAX_ATTEMPTS = 30;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const loginAttempts = new Map<string, { count: number; first: number }>();

async function userLogin(req: userBodyReguest, reply): Promise<userLoginResponse> {
  const { username, password } = req.body;
  const key = req.ip;
  const now = Date.now();
  const attempt = loginAttempts.get(key);
  if (attempt && now - attempt.first > LOGIN_LOCK_MS) {
    loginAttempts.delete(key);
  } else if (attempt && attempt.count >= LOGIN_MAX_ATTEMPTS) {
    const minutes = Math.ceil((LOGIN_LOCK_MS - (now - attempt.first)) / 60000);
    return reply.status(429).send({
      error: {
        message: `Слишком много неудачных попыток входа. Повторите через ${minutes} мин.`,
        code: "TOO_MANY_ATTEMPTS",
      },
    });
  }
  const result = await this.userHandlers.userLogin(username, password);
  if (result instanceof Error) {
    const a = loginAttempts.get(key) || { count: 0, first: now };
    a.count += 1;
    loginAttempts.set(key, a);
  } else {
    loginAttempts.delete(key);
  }
  return result;
}

async function userCreate(req: userBodyReguest): Promise<userMessageResponse> {
  const { username, password, type, role } = req.body;
  return await this.userHandlers.userCreate(username, password, type, role);
}

async function userRegistration(req) {
  return await this.userHandlers.userRegistration(req.body);
}

async function userGetMeH(req): Promise<userGetMe> {
  const { id } = req.user;
  return await this.userHandlers.userGetMe(id);
}
async function userChangePassword(req) {
  const { id } = req.user;
  const { old_password, new_password } = req.body;
  return await this.userHandlers.userChangePassword(
    id,
    old_password,
    new_password
  );
}

async function getUserById(req, reply) {
  const user_id = req.params.id;
  const me_id = req.user.id;
  // чужую карточку (в ней данные доступа) видит только администратор
  if (req.user.role !== "ADMIN" && Number(user_id) !== Number(me_id)) {
    return reply.status(403).send({
      error: { message: "Недостаточно прав для выполнения операции!" },
    });
  }
  return await this.userHandlers.getUserById(user_id, me_id);
}

async function resetUserPassword(req, reply) {
  // временный пароль не должен оседать в кэшах
  reply.header("Cache-Control", "no-store");
  return await this.userHandlers.resetPasswordByAdmin(
    req.params.id,
    req.user.id,
    req.body.admin_password,
    req.ip
  );
}

async function updateUserStatus(req) {
  return await this.userHandlers.updateUserStatus(req.query);
}

async function userUpdate(
  req: userUpdateReguest
): Promise<userMessageResponse> {
  const { id, username, password } = req.body;
  return await this.userHandlers.userUpdate(id, username, password);
}

async function userDelete(req): Promise<userMessageResponse> {
  const { id } = req.params;
  return await this.userHandlers.userDelete(id);
}

async function userGetAllList(req): Promise<Array<userGetAllListResponse>> {
  let { limit, page } = req.query;
  limit = limit || 10;
  page = page || 1;
  let offset: number = page * limit - limit;
  return await this.userHandlers.userGetAllList(limit, offset, req.user.id);
}

async function getUserRegisterTemplate(req) {
  const { type } = req.query;
  return await this.userHandlers.getUserRegisterTemplate(type);
}

async function getProfile(req) {
  const { id } = req.user;
  return await this.userHandlers.getUserById(id, id);
}

async function updateUserData(req, reply) {
  const isAdmin = req.user.role === "ADMIN";
  // пользователь может редактировать только свой профиль
  if (!isAdmin && Number(req.body.id) !== Number(req.user.id)) {
    return reply.status(403).send({
      error: { message: "Недостаточно прав для выполнения операции!" },
    });
  }
  return await this.userHandlers.updateUserData(req.body, isAdmin);
}

export default userRouters;
