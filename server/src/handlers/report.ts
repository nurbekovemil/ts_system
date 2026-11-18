"use strict";

class ReportHandlers {
  constructor(readonly db) {
    this.db = db;
  }
  async getDealReports({ search_name, date_from, date_to, is_members }) {
    const client = await this.db.connect();
    try {
      // Продавец/покупатель определяются по типу заявки order_from
      // (1 — заявка на продажу, 2 — заявка на покупку), а не по d.user_from.
      const params: any[] = [];
      const conditions: string[] = [];
      if (date_from) {
        params.push(`${date_from} 00:00:00`);
        conditions.push(`d.created_at >= $${params.length}`);
      }
      if (date_to) {
        params.push(`${date_to} 23:59:59`);
        conditions.push(`d.created_at <= $${params.length}`);
      }
      if (is_members && search_name && search_name.trim() != "") {
        params.push(`%${search_name.trim()}%`);
        const p = `$${params.length}`;
        conditions.push(`(
          u_f.username ilike ${p} or u_t.username ilike ${p}
          or u_f.info::json#>>'{0,items,1,value}' ilike ${p}
          or u_t.info::json#>>'{0,items,1,value}' ilike ${p}
        )`);
      }

      let queryString = `
        select
        d.id,
        to_char(d.created_at, 'DD.MM.YYYY') as created_at,
        case when o.order_type = 1
          then coalesce(u_f.info::json#>>'{0,items,1,value}', u_f.username)
          else coalesce(u_t.info::json#>>'{0,items,1,value}', u_t.username)
        end as user_from_name,
        case when o.order_type = 1
          then coalesce(u_t.info::json#>>'{0,items,1,value}', u_t.username)
          else coalesce(u_f.info::json#>>'{0,items,1,value}', u_f.username)
        end as user_to_name,
        o.title as prod_title,
        o.price,
        o.amount,
        o_w.title as prod_weight,
        o.cost,
        o.code_tnved,
        o_c.symbol
        from deals d
        inner join orders o on o.id = d.order_from
        inner join users u_f on d.user_from = u_f.id
        inner join users u_t on d.user_to = u_t.id
        inner join order_weights o_w on o_w.id = o.weight
        inner join order_currencies o_c on o_c.id = o.currency
        where d.status in(5,2,6)
        ${conditions.map((c) => ` and ${c}`).join("")}
        order by d.created_at desc
        `;
      const { rows } = await client.query(queryString, params);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getCommissionReport({ date_from, date_to }) {
    const client = await this.db.connect();
    try {
      // select
      // u.info :: json #>>'{0,items,1,value}' as username,
      // sum(o.cost) as costs,
      // round(sum((o.cost * 0.05) / 100)/ 2, 2) as precent,
      // count(d.*) as deal_count
      // from users u
      // inner join orders o on o.user_id = u.id
      // inner join deals d on d.order_from = o.id or d.order_to = o.id
      // where o.user_id = u.id and d.status in (5, 2) and u.role = 2 ${dateQuery}
      // group by u.id

      const params: any[] = [];
      const conditions: string[] = [];
      if (date_from) {
        params.push(`${date_from} 00:00:00`);
        conditions.push(`d.created_at >= $${params.length}`);
      }
      if (date_to) {
        params.push(`${date_to} 23:59:59`);
        conditions.push(`d.created_at <= $${params.length}`);
      }
      const where = `d.status in (5, 2, 6) ${conditions
        .map((c) => ` and ${c}`)
        .join("")}`;

      // total_volume / total_deals — по уникальным сделкам за период
      // (одна сделка есть и у продавца, и у покупателя).
      let queryString = `
      with totals as (
        select coalesce(sum(o.cost), 0) as total_volume, count(*) as total_deals
        from deals d
        inner join orders o on o.id = d.order_from
        where ${where}
      )
      select
      u.id,
      u.info :: json #>>'{0,items,1,value}' as username,
      (select total_volume from totals) as total_volume,
      (select total_deals from totals) as total_deals,
      sum(o.cost) as costs,
      case 
	  	when round(sum((o.cost * 0.05) / 100)/ 2, 2) >= '50000' then '50000' 
      when round(sum((o.cost * 0.05) / 100)/ 2, 2) <= '200' then '200'
      else round(sum((o.cost * 0.05) / 100)/ 2, 2)
      end as precent,
      count(d.*) as deal_count
      from users u
      inner join deals d on d.user_from = u.id or d.user_to = u.id
      inner join orders o on o.id = d.order_from
      where ${where} and u.role = 2
      group by u.id
      order by costs desc
      `;
      const { rows } = await client.query(queryString, params);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getCommissionReportDetail({ date_from, date_to }) {
    const client = await this.db.connect();
    try {
      const params: any[] = [];
      const conditions: string[] = [];
      if (date_from) {
        params.push(`${date_from} 00:00:00`);
        conditions.push(`d.created_at >= $${params.length}`);
      }
      if (date_to) {
        params.push(`${date_to} 23:59:59`);
        conditions.push(`d.created_at <= $${params.length}`);
      }

      let queryString = `
      select
      u.id,
      u.info :: json #>>'{0,items,1,value}' as username,
	    jsonb_agg(
        distinct jsonb_build_object(
              'id', d.id,
        'deal_id', d.id,
        'role', case
          when (o.order_type = 1 and d.user_from = u.id)
            or (o.order_type = 2 and d.user_to = u.id) then 'seller'
          else 'buyer'
        end,
        'title', o.title,
        'cost', o.cost,
        'price', o.price,
        'amount', o.amount,
        'deal_number', d.deal_number,
        'created_at',  to_char(d.created_at, 'DD.MM.YYYY'),
        'commission_report', 
			  CASE
                WHEN round(((o.cost * 0.05) / 100) / 2, 2) > 50000 THEN 50000
                ELSE round(((o.cost * 0.05) / 100) / 2, 2)
        END
      )
      ) as deals
      from users u
      inner join deals d on d.user_from = u.id or d.user_to = u.id
      inner join orders o on o.id = d.order_from
      where d.status in (5, 2, 6) and u.role = 2
        ${conditions.map((c) => ` and ${c}`).join("")}
      group by u.id
      order by username
      `;
      const { rows } = await client.query(queryString, params);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default ReportHandlers;
