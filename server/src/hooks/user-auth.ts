import { FastifyRequest } from "fastify"

// Проверка токена. Если пароль просрочен, доступ к API закрыт до смены пароля.
export const verifyUserAuth = async (req: FastifyRequest, reply) => {
   try {
      await req.jwtVerify()
    } catch (err) {
       return reply.send(err)
    }
   if ((req.user as any)?.password_expired) {
      return reply.status(403).send({
         error: {
            message: "Срок действия пароля истёк. Необходимо сменить пароль!",
            code: "PASSWORD_EXPIRED",
         },
      })
   }
}

// Только для администратора
export const verifyAdmin = async (req: FastifyRequest, reply) => {
   await verifyUserAuth(req, reply)
   if (reply.sent) return reply
   if ((req.user as any)?.role !== "ADMIN") {
      return reply.status(403).send({
         error: {
            message: "Недостаточно прав для выполнения операции!",
            code: "FORBIDDEN",
         },
      })
   }
}

// Проверка токена без проверки срока пароля (для /me и смены пароля)
export const verifyUserAuthAllowExpired = async (req: FastifyRequest, reply) => {
   try {
      await req.jwtVerify()
    } catch (err) {
       return reply.send(err)
    }
}
