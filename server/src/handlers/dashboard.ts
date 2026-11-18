"use strict";

// Таблицы, для которых разрешён подсчёт строк (имя таблицы нельзя передать параметром)
const COUNTABLE_TABLES = ["users", "orders", "deals", "transactions"];

// Статусы сделок, которые считаются состоявшимися (как в отчётах)
const DONE_DEAL_STATUSES = "(2, 5, 6)";

class DashboardHandlers {
  constructor(readonly db) {
    this.db = db;
  }
  async getTableRowCounts(table) {
    if (!COUNTABLE_TABLES.includes(table)) {
      return { count: null };
    }
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(`select count(*) from ${table}`);
      return rows[0];
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  // Публичная сводка для главной страницы сайта (без персональных данных)
  async getPublicStats() {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(`
        select
          (select coalesce(sum(o.cost), 0) from deals d
             inner join orders o on o.id = d.order_from
             where d.status in ${DONE_DEAL_STATUSES}
               and d.created_at >= date_trunc('month', now())) as volume_month,
          (select count(*) from deals d
             where d.status in ${DONE_DEAL_STATUSES}
               and d.created_at >= date_trunc('month', now())) as deals_month,
          (select count(*) from orders o
             where o.status = 2
               and current_date between o.auction_date_start and o.auction_date_end
               and now()::time(0) between o.auction_time_start and o.auction_time_end) as orders_in_session
      `);
      const r = rows[0];
      return {
        volume_month: Number(r.volume_month) || 0,
        deals_month: Number(r.deals_month) || 0,
        orders_in_session: Number(r.orders_in_session) || 0,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  // Сводка для панели управления администратора
  async getOverview() {
    const client = await this.db.connect();
    try {
      const inSession = `(
        current_date between o.auction_date_start and o.auction_date_end
        and now()::time(0) between o.auction_time_start and o.auction_time_end
      )`;

      const { rows: counters } = await client.query(`
        select
          (select count(*) from users where role = 2) as members,
          (select count(*) from orders o where o.status in (1, 2, 8) and ${inSession}) as orders_active,
          (select count(*) from orders where status = 7) as orders_suspended,
          (select count(*) from orders where status = 1) as orders_moderation,
          (select count(*) from deals where status = 1) as deals_sent,
          (select count(*) from deals where status = 5) as deals_in_execution,
          (select count(*) from deals
             where status in ${DONE_DEAL_STATUSES} and deal_number is null) as deals_without_number,
          (select coalesce(sum(o.cost), 0) from deals d
             inner join orders o on o.id = d.order_from
             where d.status in ${DONE_DEAL_STATUSES}
               and d.created_at >= date_trunc('month', now())) as volume_month,
          (select coalesce(sum(o.cost), 0) from deals d
             inner join orders o on o.id = d.order_from
             where d.status in ${DONE_DEAL_STATUSES}
               and d.created_at >= date_trunc('month', now()) - interval '1 month'
               and d.created_at < date_trunc('month', now())) as volume_prev_month
      `);

      const { rows: monthly } = await client.query(`
        select
          to_char(m.month, 'YYYY-MM') as month,
          coalesce(sum(o.cost), 0) as volume,
          count(d.id) as deals
        from generate_series(
          date_trunc('month', now()) - interval '11 months',
          date_trunc('month', now()),
          interval '1 month'
        ) as m(month)
        left join deals d
          on date_trunc('month', d.created_at) = m.month
          and d.status in ${DONE_DEAL_STATUSES}
        left join orders o on o.id = d.order_from
        group by m.month
        order by m.month
      `);

      // Продавец/покупатель — по типу заявки order_from (1 — продажа, 2 — покупка)
      const { rows: recent } = await client.query(`
        select
          d.id,
          d.deal_number,
          to_char(d.created_at, 'DD.MM.YYYY') as created_at,
          o.title,
          o.cost,
          oc.symbol,
          ds.title as status,
          d.status as status_code,
          case when o.order_type = 1
            then coalesce(u_f.info::json#>>'{0,items,1,value}', u_f.username)
            else coalesce(u_t.info::json#>>'{0,items,1,value}', u_t.username)
          end as seller,
          case when o.order_type = 1
            then coalesce(u_t.info::json#>>'{0,items,1,value}', u_t.username)
            else coalesce(u_f.info::json#>>'{0,items,1,value}', u_f.username)
          end as buyer
        from deals d
        inner join orders o on o.id = d.order_from
        inner join order_currencies oc on oc.id = o.currency
        inner join users u_f on u_f.id = d.user_from
        inner join users u_t on u_t.id = d.user_to
        left join deal_status ds on ds.id = d.status
        where d.status <> 3
        order by d.created_at desc
        limit 5
      `);

      const c = counters[0];
      const num = (v) => Number(v) || 0;
      return {
        members: num(c.members),
        orders: {
          active: num(c.orders_active),
          suspended: num(c.orders_suspended),
          moderation: num(c.orders_moderation),
        },
        deals: {
          sent: num(c.deals_sent),
          in_execution: num(c.deals_in_execution),
          without_number: num(c.deals_without_number),
        },
        volume: {
          month: num(c.volume_month),
          prev_month: num(c.volume_prev_month),
        },
        monthly: monthly.map((m) => ({
          month: m.month,
          volume: num(m.volume),
          deals: num(m.deals),
        })),
        recent,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getInProcessingOffers({ id }) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
      select
      o.title,
      d.id,
      d.order_from,
      to_char(d.created_at, 'YYYY-MM-DD, HH24:MI') as created_at
      from deals d
      inner join orders o on o.id = d.order_to
      where d.user_to = $1 and d.status = 1
      `,
        [id]
      );
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default DashboardHandlers;
