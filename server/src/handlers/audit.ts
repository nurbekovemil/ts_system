// Журнал действий пользователей (audit log)

export interface AuditEntry {
  user_id?: number | null;
  username?: string | null;
  role?: string | null;
  method: string;
  route: string;
  url: string;
  action: string;
  status_code: number;
  error?: string | null;
  ip?: string;
  user_agent?: string;
  params?: any;
  query?: any;
  body?: any;
  duration_ms?: number;
}

class AuditHandlers {
  constructor(readonly db) {
    this.db = db;
  }

  async ensureSchema() {
    const client = await this.db.connect();
    try {
      await client.query(`
        create table if not exists audit_log (
          id bigserial primary key,
          created_at timestamp not null default current_timestamp,
          user_id integer,
          username text,
          role text,
          method text not null,
          route text not null,
          url text not null,
          action text not null,
          status_code integer not null,
          error text,
          ip text,
          user_agent text,
          params jsonb,
          query jsonb,
          body jsonb,
          duration_ms integer
        )`);
      await client.query(
        "create index if not exists audit_log_created_at_idx on audit_log (created_at desc)"
      );
      await client.query(
        "create index if not exists audit_log_user_id_idx on audit_log (user_id)"
      );
      // пункт меню «Журнал действий» — только для администратора.
      // id задаётся явно: последовательность menus_id_seq может отставать от данных.
      try {
        await client.query(
          `insert into menus (id, name, role, route, icon)
           select (select coalesce(max(id), 0) + 1 from menus),
                  'Журнал действий', array[1], '/dashboard/audit',
                  'mdi-clipboard-text-clock-outline'
           where not exists (select 1 from menus where route = '/dashboard/audit')`
        );
      } catch (err) {
        console.error("Не удалось добавить пункт меню «Журнал действий»:", err.message);
      }
    } finally {
      client.release();
    }
  }

  async write(e: AuditEntry) {
    const client = await this.db.connect();
    try {
      await client.query(
        `insert into audit_log
          (user_id, username, role, method, route, url, action, status_code,
           error, ip, user_agent, params, query, body, duration_ms)
         values (
           coalesce($1, (select id from users where username = $2 limit 1)),
           coalesce($2, (select username from users where id = $1)),
           coalesce($3, (select r.role from users u inner join roles r on r.id = u.role
                         where u.username = $2 limit 1)),
           $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          e.user_id ?? null,
          e.username ?? null,
          e.role ?? null,
          e.method,
          e.route,
          e.url,
          e.action,
          e.status_code,
          e.error ?? null,
          e.ip ?? null,
          e.user_agent ?? null,
          e.params ? JSON.stringify(e.params) : null,
          e.query ? JSON.stringify(e.query) : null,
          e.body !== undefined && e.body !== null ? JSON.stringify(e.body) : null,
          e.duration_ms ?? null,
        ]
      );
    } finally {
      client.release();
    }
  }

  async list({
    page = 1,
    limit = 50,
    user_id,
    method,
    result,
    date_from,
    date_to,
    search,
  }) {
    const client = await this.db.connect();
    try {
      const where = [];
      const params = [];
      const add = (sql, value) => {
        params.push(value);
        where.push(sql.replace("?", `$${params.length}`));
      };
      if (user_id) add("a.user_id = ?", Number(user_id));
      if (method) add("a.method = ?", String(method).toUpperCase());
      if (result == "success") where.push("a.status_code < 400");
      if (result == "error") where.push("a.status_code >= 400");
      if (date_from) add("a.created_at >= ?::date", date_from);
      if (date_to) add("a.created_at < ?::date + interval '1 day'", date_to);
      if (search) {
        params.push(`%${search}%`);
        const p = `$${params.length}`;
        where.push(
          `(a.action ilike ${p} or a.url ilike ${p} or a.username ilike ${p} or a.ip ilike ${p} or a.error ilike ${p})`
        );
      }
      const whereSql = where.length ? `where ${where.join(" and ")}` : "";
      const lim = Math.min(Math.max(parseInt(limit as any, 10) || 50, 1), 200);
      const off = (Math.max(parseInt(page as any, 10) || 1, 1) - 1) * lim;

      const total = await client.query(
        `select count(*)::int as count from audit_log a ${whereSql}`,
        params
      );
      const { rows } = await client.query(
        `select
           a.id,
           to_char(a.created_at, 'DD.MM.YYYY HH24:MI:SS') as created_at,
           a.user_id, coalesce(a.username, u.username) as username, a.role,
           a.method, a.route, a.url, a.action,
           a.status_code, a.error, a.ip, a.user_agent,
           a.params, a.query, a.body, a.duration_ms,
           case when u.info::json#>>'{0,items,1,field}' in ('login', 'password') then null
                else u.info::json#>>'{0,items,1,value}' end as company
         from audit_log a
         left join users u on u.id = a.user_id
         ${whereSql}
         order by a.created_at desc, a.id desc
         limit ${lim} offset ${off}`,
        params
      );
      return { rows, total: total.rows[0].count };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  // пользователи, которые встречаются в журнале (для фильтра)
  async users() {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `select distinct on (a.user_id) a.user_id as id, coalesce(u.username, a.username) as username
         from audit_log a
         left join users u on u.id = a.user_id
         where a.user_id is not null
         order by a.user_id`
      );
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default AuditHandlers;
