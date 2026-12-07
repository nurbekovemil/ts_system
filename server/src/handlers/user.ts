import * as bcrypt from "bcrypt";
import { randomInt } from "crypto";

// Срок действия пароля: пользователь обязан менять пароль раз в месяц
export const PASSWORD_MAX_AGE = "1 month";
export const PASSWORD_MIN_LENGTH = 8;
const BCRYPT_ROUNDS = 10;

// Блокировка учётной записи при подборе пароля
export const LOGIN_MAX_FAILED_ATTEMPTS = 5;
export const LOGIN_LOCK_INTERVAL = "15 minutes";

const lockedError = (minutes) => {
  const err: any = new Error(
    `Учётная запись временно заблокирована из-за многократного ввода неверного пароля. Повторите через ${
      Number(minutes) || 1
    } мин. или обратитесь к администратору.`
  );
  err.code = "ACCOUNT_LOCKED";
  err.statusCode = 423;
  return err;
};

// Временный пароль, выданный администратором при сбросе
export const TEMP_PASSWORD_TTL = "24 hours";
const TEMP_PASSWORD_LENGTH = 10;

const RESET_MAX_PER_HOUR = 10;

const forbiddenError = () => {
  const err: any = new Error("Недостаточно прав для выполнения операции!");
  err.code = "FORBIDDEN";
  return err;
};

// Генерация временного пароля: без похожих символов (0/O, 1/l/I), есть буквы и цифры
const generateTempPassword = (): string => {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = letters + digits;
  const chars = [
    letters[randomInt(letters.length)],
    digits[randomInt(digits.length)],
  ];
  while (chars.length < TEMP_PASSWORD_LENGTH) {
    chars.push(all[randomInt(all.length)]);
  }
  // перемешиваем (Fisher–Yates)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

// Убирает пароль в открытом виде из анкеты пользователя
const scrubPasswordFromInfo = (info) =>
  (info || []).map((block) => ({
    ...block,
    items: (block.items || []).map((item) =>
      item.field == "password" ? { ...item, value: "" } : item
    ),
  }));

// Истёк ли пароль (null — пароль ещё ни разу не менялся самим пользователем)
const passwordExpiredSql = `(u.password_changed_at is null or u.password_changed_at < current_timestamp - interval '${PASSWORD_MAX_AGE}') as password_expired`;

class UserHandlers {
  constructor(readonly db, readonly jwt) {
    this.db = db;
    this.jwt = jwt;
  }

  // Добавляет колонку с датой последней смены пароля, если её ещё нет
  async ensurePasswordSchema() {
    const client = await this.db.connect();
    try {
      await client.query(
        "alter table users add column if not exists password_changed_at timestamp"
      );
      await client.query(
        "alter table users add column if not exists failed_login_attempts integer not null default 0"
      );
      await client.query(
        "alter table users add column if not exists locked_until timestamp"
      );
      await client.query(
        "alter table users add column if not exists temp_password_expires_at timestamp"
      );
      // журнал сбросов паролей администраторами
      await client.query(
        `create table if not exists password_reset_log (
           id serial primary key,
           admin_id integer not null,
           user_id integer not null,
           ip text,
           created_at timestamp not null default current_timestamp
         )`
      );
    } finally {
      client.release();
    }
  }

  // Сброс пароля администратором: генерируется временный пароль,
  // он показывается администратору один раз и в БД хранится только его хеш.
  //
  // Защита:
  //  - роль администратора проверяется по БД, а не только по токену;
  //  - администратор подтверждает действие своим паролем (неверный пароль
  //    засчитывается как неудачная попытка входа и ведёт к блокировке учётки);
  //  - свой пароль так сбросить нельзя;
  //  - не более RESET_MAX_PER_HOUR сбросов в час на одного администратора;
  //  - каждый сброс пишется в журнал password_reset_log.
  async resetPasswordByAdmin(id, admin_id, admin_password, ip) {
    const client = await this.db.connect();
    try {
      const admin = await client.query(
        `select u.id, u.password, u.status, r.role,
           coalesce(u.locked_until > current_timestamp, false) as is_locked,
           ceil(extract(epoch from (u.locked_until - current_timestamp)) / 60) as lock_minutes
         from users u inner join roles r on r.id = u.role
         where u.id = $1`,
        [admin_id]
      );
      if (
        admin.rowCount == 0 ||
        admin.rows[0].role != "ADMIN" ||
        admin.rows[0].status != 2
      ) {
        throw forbiddenError();
      }
      if (admin.rows[0].is_locked) {
        throw lockedError(admin.rows[0].lock_minutes);
      }
      const isAdminPasswordValid: boolean = await bcrypt.compare(
        admin_password || "",
        admin.rows[0].password
      );
      if (!isAdminPasswordValid) {
        const f = await this.registerFailedAttempt(client, admin_id);
        if (f.is_locked) {
          throw lockedError(f.lock_minutes);
        }
        throw new Error(
          `Неверный пароль администратора. Осталось попыток: ${
            LOGIN_MAX_FAILED_ATTEMPTS - f.failed_login_attempts
          }`
        );
      }
      if (Number(id) == Number(admin_id)) {
        throw new Error(
          "Свой пароль нельзя сбросить. Воспользуйтесь сменой пароля."
        );
      }
      const recent = await client.query(
        `select count(*)::int as cnt from password_reset_log
         where admin_id = $1 and created_at > current_timestamp - interval '1 hour'`,
        [admin_id]
      );
      if (recent.rows[0].cnt >= RESET_MAX_PER_HOUR) {
        throw new Error(
          "Превышен лимит сбросов паролей за час. Повторите позже."
        );
      }
      const user = await client.query(
        "select id, username, info from users where id = $1",
        [id]
      );
      if (user.rowCount == 0) {
        throw new Error("Пользователь не найден!");
      }
      if (!user.rows[0].username) {
        throw new Error(
          "У пользователя ещё нет логина. Сначала примите заявку на регистрацию."
        );
      }
      const tempPassword = generateTempPassword();
      const hashPassword: string = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS);
      await client.query("begin");
      await client.query(
        "insert into password_reset_log (admin_id, user_id, ip) values ($1, $2, $3)",
        [admin_id, id, ip]
      );
      // успешное подтверждение паролем обнуляет счётчик ошибок администратора
      await client.query(
        "update users set failed_login_attempts = 0 where id = $1",
        [admin_id]
      );
      const { rows } = await client.query(
        `update users set
           password = $1,
           password_changed_at = null,
           temp_password_expires_at = current_timestamp + interval '${TEMP_PASSWORD_TTL}',
           failed_login_attempts = 0,
           locked_until = null,
           info = $2
         where id = $3
         returning to_char(temp_password_expires_at, 'DD.MM.YYYY HH24:MI') as expires_at`,
        [hashPassword, JSON.stringify(scrubPasswordFromInfo(user.rows[0].info)), id]
      );
      await client.query("commit");
      return {
        message: "Пароль сброшен. Передайте пользователю временный пароль.",
        username: user.rows[0].username,
        temp_password: tempPassword,
        expires_at: rows[0].expires_at,
      };
    } catch (error) {
      await client.query("rollback").catch(() => {});
      return error;
    } finally {
      client.release();
    }
  }

  // Неудачная попытка ввода пароля: счётчик +1, на пятой — блокировка учётки
  async registerFailedAttempt(client, userId) {
    const { rows } = await client.query(
      `update users set
         failed_login_attempts = case when failed_login_attempts + 1 >= $2 then 0 else failed_login_attempts + 1 end,
         locked_until = case when failed_login_attempts + 1 >= $2
           then current_timestamp + interval '${LOGIN_LOCK_INTERVAL}' else locked_until end
       where id = $1
       returning failed_login_attempts,
         coalesce(locked_until > current_timestamp, false) as is_locked,
         ceil(extract(epoch from (locked_until - current_timestamp)) / 60) as lock_minutes`,
      [userId, LOGIN_MAX_FAILED_ATTEMPTS]
    );
    return rows[0];
  }

  async userChangePassword(id, old_password, new_password) {
    const client = await this.db.connect();
    try {
      if (!new_password || new_password.length < PASSWORD_MIN_LENGTH) {
        throw new Error(
          `Новый пароль должен содержать не менее ${PASSWORD_MIN_LENGTH} символов!`
        );
      }
      if (!/[A-Za-zА-Яа-яЁё]/.test(new_password) || !/\d/.test(new_password)) {
        throw new Error("Новый пароль должен содержать буквы и цифры!");
      }
      const user = await client.query(
        `select u.id, u.password, u.info, r.role as user_role
         from users u inner join roles r on r.id = u.role
         where u.id = $1`,
        [id]
      );
      if (user.rowCount == 0) {
        throw new Error("Пользователь не найден!");
      }
      const isOldValid: boolean = await bcrypt.compare(
        old_password || "",
        user.rows[0].password
      );
      if (!isOldValid) {
        throw new Error("Текущий пароль указан неверно!");
      }
      const isSame: boolean = await bcrypt.compare(
        new_password,
        user.rows[0].password
      );
      if (isSame) {
        throw new Error("Новый пароль должен отличаться от текущего!");
      }
      const hashPassword: string = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
      await client.query(
        `update users set password = $1, password_changed_at = current_timestamp,
           temp_password_expires_at = null, info = $3 where id = $2`,
        [hashPassword, id, JSON.stringify(scrubPasswordFromInfo(user.rows[0].info))]
      );
      // новый токен уже без признака просроченного пароля
      const token = await this.jwt.sign({
        id: user.rows[0].id,
        role: user.rows[0].user_role,
      });
      return {
        message: "Пароль успешно изменён!",
        token,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userLogin(username, password) {
    const client = await this.db.connect();
    try {
      const user = await client.query(
        `
        select 
        u.*, 
        r.role as user_role,
        uc.count,
        ${passwordExpiredSql},
        coalesce(u.locked_until > current_timestamp, false) as is_locked,
        coalesce(u.temp_password_expires_at < current_timestamp, false) as temp_password_expired,
        ceil(extract(epoch from (u.locked_until - current_timestamp)) / 60) as lock_minutes
        from users u
        inner join roles r on r.id = u.role
        inner join user_accounts uc on uc.user_id = u.id
        where u.username = $1`,
        [username]
      );
      if (user.rowCount == 0) {
        throw new Error(`Пользователь ${username} не найден!`);
      }
      if (user.rows[0].status == 1 || user.rows[0].status == 3) {
        throw new Error(
          `Пользователь ${username} заблокирован или в обработке! Обратитесь к администратору!`
        );
      }
      // учётка временно заблокирована — пароль даже не проверяем
      if (user.rows[0].is_locked) {
        throw lockedError(user.rows[0].lock_minutes);
      }
      const comparePassword: boolean = await bcrypt.compare(
        password,
        user.rows[0].password
      );
      if (!comparePassword) {
        const f = await this.registerFailedAttempt(client, user.rows[0].id);
        if (f.is_locked) {
          throw lockedError(f.lock_minutes);
        }
        throw new Error(
          `Неверный пароль. Осталось попыток: ${
            LOGIN_MAX_FAILED_ATTEMPTS - f.failed_login_attempts
          }`
        );
      }
      // временный пароль от администратора действует ограниченное время
      if (user.rows[0].temp_password_expired) {
        throw new Error(
          "Срок действия временного пароля истёк. Обратитесь к администратору для повторного сброса."
        );
      }
      // успешный вход — сбрасываем счётчик неудачных попыток
      if (user.rows[0].failed_login_attempts > 0 || user.rows[0].locked_until) {
        await client.query(
          "update users set failed_login_attempts = 0, locked_until = null where id = $1",
          [user.rows[0].id]
        );
      }
      const userMenu = await client.query(
        "select * from menus where $1 = any(role) order by id asc",
        [user.rows[0].role]
      );
      await client.query(
        "update users set last_visit = current_timestamp where username = $1",
        [username]
      );
      const password_expired: boolean = user.rows[0].password_expired;
      // при просроченном пароле токен даёт доступ только к смене пароля
      const token = await this.jwt.sign({
        id: user.rows[0].id,
        role: user.rows[0].user_role,
        ...(password_expired ? { password_expired: true } : {}),
      });
      return {
        user: {
          username: user.rows[0].username,
          role: user.rows[0].user_role,
          count: user.rows[0].count,
          password_expired,
        },
        menus: userMenu.rows,
        token,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userCreate(username, password, type, role) {
    const client = await this.db.connect();
    try {
      const user = await client.query(
        "select username from users where username = $1",
        [username]
      );

      if (user.rowCount > 0) {
        throw new Error(`Пользователь ${username} уже существует!`);
      }
      const hashPassword: string = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const { rows } = await client.query(
        "select template from user_types where id = $1",
        [type]
      );
      const user_type = JSON.stringify(
        rows[0].template.map((f) => {
          if (f.id == "data_for_access") {
            f.items[0].value = username;
            f.items[1].value = password;
          }
          return f;
        })
      );
      const user_id = await client.query(
        "insert into users (username, password, role, status, type, info) values ($1, $2, $3, $4, $5, $6) returning id",
        [username, hashPassword, role, 2, type, user_type]
      );
      await client.query(
        "insert into user_accounts (user_id, count, currency, symbol)values($1, 0.00, 'сом', 'сом')",
        [user_id.rows[0].id]
      );
      return {
        message: `Пользователь ${username} успешно создан!`,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userRegistration(user_data) {
    const client = await this.db.connect();
    try {
      const { user_type, data } = user_data;
      const role = user_type == 3 ? 4 : 2;
      const { rows } = await client.query(
        "insert into users (role, status, type, info) values ($1, $2, $3, $4) returning id",
        [role, 1, user_type, data]
      );
      await client.query(
        "insert into user_accounts (user_id, count, currency, symbol)values($1, 0.00, 'сом', 'сом')",
        [rows[0].id]
      );
      return {
        message: "Регистрация прошло успешно, ваши данные обрабатывается!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userGetMe(id) {
    const client = await this.db.connect();
    try {
      const user = await client.query(
        `
            select 
               u.*, r.role as user_role,
               uc.count,
               ${passwordExpiredSql}
            from users u
            inner join roles r 
            on r.id = u.role 
            inner join user_accounts uc on uc.user_id = u.id
            where u.id = $1`,
        [id]
      );
      if (user.rowCount == 0) {
        throw new Error("Произошла ошибка при получении данных пользователя!");
      }
      const userMenu = await client.query(
        "select * from menus where $1 = any(role) order by id asc",
        [user.rows[0].role]
      );
      await client.query(
        "update users set last_visit = current_timestamp where id = $1",
        [id]
      );
      return {
        user: {
          username: user.rows[0].username,
          role: user.rows[0].user_role,
          count: user.rows[0].count,
          password_expired: user.rows[0].password_expired,
        },
        menus: userMenu.rows,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userUpdate(id, username, password) {
    const client = await this.db.connect();
    try {
      if (!password) {
        await client.query(
          "update users set username = $1 where id = $2",
          [username, id],
          (err) => {
            if (err) {
              throw new Error("Ошибка при обновлении");
            }
          }
        );
        return { message: "Данные успешно обновлены!" };
      }
      const hashPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await client.query(
        "update users set username = $1, password = $2, password_changed_at = null, failed_login_attempts = 0, locked_until = null where id = $3",
        [username, hashPassword, id],
        (err) => {
          if (err) {
            throw new Error("Ошибка при обновлении");
          }
        }
      );
      return { message: "Данные успешно обновлены!" };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userDelete(id) {
    const client = await this.db.connect();
    try {
      await client.query(
        "delete from user_accounts where user_id = $1",
        [id],
        (err) => {
          if (err) {
            throw new Error("Ошибка при удалении счета пользователя!");
          }
        }
      );
      await client.query(
        "delete from transactions where user_from = $1 or user_to = $1",
        [id],
        (err) => {
          if (err) {
            throw new Error("Ошибка при удалении транзакции пользователя!");
          }
        }
      );
      await client.query("delete from users where id = $1", [id], (err) => {
        if (err) {
          throw new Error("Ошибка при удалении пользователя!");
        }
      });
      return {
        message: "Пользовател успешно удален!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async userGetAllList(limit, offset, user_id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
            select 
              u.id, 
              u.username,
              u.info::json#>>'{0,items,1,value}' as user_company_name,
              to_char(u.last_visit, 'DD.MM.YYYY, HH24:MI:SS') as last_visit,
              r.role,
              r.title as role_title,
              us.title as status_title,
              us.color as status_color,
              count(o.id) as orders,
              ut.title as user_type,
							case when u.id = $3 then true else false end as own
            from users u
              inner join roles r on u.role = r.id
              left join orders o on u.id = o.user_id
              inner join user_status us on u.status = us.id
              left join user_types ut on u.type = ut.id
            group by u.id, r.id, us.id, ut.id
              order by r.role = 'ADMIN' desc
              limit $1 offset $2`,
        [limit, offset, user_id]
      );
      const user_count = await client.query("select count(*) from users");
      return {
        users: rows,
        user_count: user_count.rows[0].count,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getUserRegisterTemplate(type) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        "select * from user_types where id = $1",
        [type]
      );
      return rows[0];
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getUserById(user_id, me_id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
        select 
        u.id,
        u.username, 
        u.info,
        u.status,
        ut.title as user_type,
        ut.id as type,
        us.title as status_title,
        us.color as status_color,
        uc.count,
        uc.symbol,
        case when u.id = $2 then true else false end as me,
        count(distinct o.id) as user_orders,
        count(distinct d.id) as user_deals,
        count(distinct ofr.id) as user_offers
        from users u 
        left join orders o on o.user_id = u.id
        left join deals d on (u.id = d.user_from or u.id = d.user_to) and d.status = 2
        left join deals ofr on (u.id = ofr.user_from or u.id = ofr.user_to) and ofr.status = 1
        left join user_types ut on ut.id = u.type
		    inner join user_status us on u.status = us.id
        inner join user_accounts uc on uc.user_id = u.id
        where u.id = $1
        group by u.id, us.id, ut.title, ut.id, uc.count, uc.symbol`,
        [user_id, me_id]
      );
      return rows[0];
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async updateUserStatus(data) {
    const client = await this.db.connect();
    try {
      const user = await client.query(
        "select username from users where username = $1",
        [data.login]
      );
      if (user.rowCount > 0) {
        throw new Error(`Пользователь ${data.login} уже существует!`);
      }
      if (data.login && data.login != "") {
        const hashPassword: string = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
        const login_access = JSON.stringify({
          id: "data_for_access",
          items: [
            {
              type: "input",
              field: "login",
              title: "Логин",
              value: data.login,
              required: false,
            },
            {
              type: "input",
              field: "password",
              title: "Пароль",
              value: data.password,
              required: false,
            },
          ],
          title: "Данные для доступа к электронной системе торгов",
        });
        const { rows } = await client.query(
          "update users set username = $1, password = $2, password_changed_at = null, failed_login_attempts = 0, locked_until = null, status = $3, info = info|| $5::jsonb where id = $4",
          [data.login, hashPassword, data.status, data.user_id, login_access]
        );
      } else {
        await client.query("update users set status = $1, failed_login_attempts = 0, locked_until = null where id = $2", [
          data.status,
          data.user_id,
        ]);
      }
      let message =
        data.status == 2
          ? "Пользлватель успешно принять!"
          : data.status == 4
          ? "Пользователь отклонен!"
          : data.status == 3 && "Пользователь заблокирован!";
      return {
        message,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async updateUserData({ id, info, login, password }, isAdmin = false) {
    const client = await this.db.connect();
    try {
      const current = await client.query(
        "select username, info from users where id = $1",
        [id]
      );
      if (current.rowCount == 0) {
        throw new Error("Пользователь не найден!");
      }
      // значения логина/пароля, которые сейчас хранятся в анкете
      const accessValue = (data, field) => {
        for (const block of data || []) {
          for (const item of block.items || []) {
            if (item.field == field) return item.value;
          }
        }
        return undefined;
      };
      const oldInfo = current.rows[0].info;
      let newInfo = typeof info == "string" ? JSON.parse(info) : info;

      // пароль через анкету не меняется никем: пользователь — через смену пароля,
      // администратор — через «Сбросить пароль»
      const lockedFields = isAdmin ? ["password"] : ["login", "password"];
      newInfo = (newInfo || []).map((block) => ({
        ...block,
        items: (block.items || []).map((item) =>
          lockedFields.includes(item.field)
            ? { ...item, value: accessValue(oldInfo, item.field) ?? "" }
            : item
        ),
      }));

      if (!isAdmin) {
        await client.query("update users set info = $1 where id = $2", [
          JSON.stringify(newInfo),
          id,
        ]);
        return { message: `Данные успешно обновлен!` };
      }

      if (login && login != current.rows[0].username) {
        const exists = await client.query(
          "select 1 from users where username = $1 and id <> $2",
          [login, id]
        );
        if (exists.rowCount > 0) {
          throw new Error(`Пользователь ${login} уже существует!`);
        }
      }
      await client.query(
        "update users set info = $1, username = $3 where id = $2",
        [JSON.stringify(newInfo), id, login || current.rows[0].username]
      );

      return {
        message: `Данные успешно обновлен!`,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default UserHandlers;
