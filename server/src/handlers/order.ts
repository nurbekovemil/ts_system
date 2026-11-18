"use strict";
const fs = require("fs");
const path = require("path");
class OrderHandlers {
  constructor(readonly db, readonly jwt) {
    this.db = db;
    this.jwt = jwt;
  }

  async createOrder(
    {
      type,
      payment,
      delivery,
      currency,
      weight,
      category,
      description,
      title,
      price,
      amount,
      cost,
      nds,
      gost,
      warranty,
      packing_form,
      special_conditions,
      country,
      lot,
      code_tnved,
      product_location,
      delivery_date,
      payment_date,
      marking,
      quality,
      is_auction,
      auction_date_start,
      auction_date_end,
      auction_time_start,
      auction_time_end,
    },
    { id }
  ) {
    const client = await this.db.connect();

    try {
      const { rows } = await client.query(
        `insert into orders (
					order_type, 
					payment, 
					delivery, 
          currency,
					weight, 
					category, 
					description, 
					title, 
					price, 
					amount, 
					cost, 
					status, 
					nds,
					gost,
					warranty,
					packing_form,
					special_conditions,
					country,
					lot,
					code_tnved,
					product_location,
            delivery_date,
            payment_date,
            marking,
            quality,
            is_auction,
            auction_date_start,
            auction_date_end,
            auction_time_start,
            auction_time_end,
					user_id
					) 
					values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,$14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27,$28,$29,$30,$31) RETURNING id, order_type
				`,
        [
          type,
          payment,
          delivery,
          currency,
          weight,
          category,
          description,
          title,
          price,
          amount,
          cost,
          1,
          nds,
          gost,
          warranty,
          packing_form,
          special_conditions,
          country,
          lot,
          code_tnved,
          product_location,
          delivery_date,
          payment_date,
          marking,
          quality,
          is_auction,
          auction_date_start != "" && auction_date_start != "null"
            ? auction_date_start
            : "2000-01-01",
          auction_date_end != "" && auction_date_end != "null"
            ? auction_date_end
            : "2000-01-01",
          // Время торгов в форме создания не задаётся — по умолчанию весь день
          auction_time_start && auction_time_start != "null"
            ? auction_time_start
            : "00:00:00",
          auction_time_end && auction_time_end != "null"
            ? auction_time_end
            : "23:59:59",
          id,
        ]
      );
      return rows[0];
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async updateTicketStatusIfTimeExpired() {
    const client = await this.db.connect();
    try {
      // обновить статус заявки если время аукциона истекло и если статус открыть
      const queryString = `
      update orders set status = 7
      where (
        case when (
          current_date > auction_date_end
        ) 
        and (
          now() :: time(0) between auction_time_start 
          and auction_time_end
        ) then true else false end
      ) = true 
      and status = 2
      `;
      await client.query(queryString);
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async updateOrderById(
    {
      category,
      type,
      delivery,
      payment,
      weight,
      title,
      gost,
      warranty,
      packing_form,
      country,
      special_conditions,
      code_tnved,
      lot,
      product_location,
      description,
      price,
      amount,
      cost,
      currency,
      delivery_date,
      payment_date,
      marking,
      quality,
      is_auction,
      auction_date_start,
      auction_date_end,
      auction_time_start,
      auction_time_end,
      nds,
    },
    order_id
  ) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `update orders set 
          category = $1,
          order_type = $2,
          delivery = $3,
          payment = $4,
          weight = $5,
          title = $6,
          gost = $7,
          warranty = $8,
          packing_form = $9,
          country = $10,
          special_conditions = $11,
          code_tnved = $12,
          lot = $13,
          product_location = $14,
          description = $15,
          price = $16,
          amount = $17,
          cost = $18,
          currency = $19,
          delivery_date = $20,
          payment_date = $21,
          marking = $22,
          quality = $23,
          is_auction = $24,
          auction_date_start = $25,
          auction_date_end = $26,
          -- время торгов в форме не редактируется: если не передано, оставляем прежнее
          auction_time_start = coalesce($27::time, auction_time_start, '00:00:00'),
          auction_time_end = coalesce($28::time, auction_time_end, '23:59:59'),
          nds = $29
          where id = $30
				`,
        [
          category,
          type,
          delivery,
          payment,
          weight,
          title,
          gost,
          warranty,
          packing_form,
          country,
          special_conditions,
          code_tnved,
          lot,
          product_location,
          description,
          price,
          amount,
          cost,
          currency,
          delivery_date,
          payment_date,
          marking,
          quality,
          is_auction,
          auction_date_start,
          auction_date_end,
          auction_time_start && auction_time_start != "null"
            ? auction_time_start
            : null,
          auction_time_end && auction_time_end != "null"
            ? auction_time_end
            : null,
          nds,
          order_id,
        ]
      );
      return {
        message: "Данные успешно обновлены!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async createImage({ images, certificate }, id) {
    const client = await this.db.connect();
    try {
      const queryStringOrderPath =
        "insert into path_images (order_id, path) values ($1, $2)";
      const queryStringOrderCertificatePath =
        "insert into order_certificates (order_id, path) values ($1, $2)";
      if (images) {
        images.map(({ path }) => {
          client.query(queryStringOrderPath, [id, path]);
        });
      }
      if (certificate) {
        certificate.map(({ path }) => {
          client.query(queryStringOrderCertificatePath, [id, path]);
        });
      }
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getMyOrderList(type, limit, offset, user_id, tab = "all", search = "") {
    const client = await this.db.connect();
    try {
      const tabConditions = {
        active: `o.status in (2, 8)`,
        processing: `o.status = 1`,
        suspended: `o.status = 7`,
        closed: `o.status = 3`,
        all: `true`,
      };
      const tabCondition = tabConditions[tab] || tabConditions.all;

      // $1 — тип, $2 — пользователь, $3 — поиск по названию товара
      const baseParams: any[] = [
        type,
        user_id,
        search ? `%${String(search).trim()}%` : null,
      ];
      const baseWhere = `
        o.order_type = $1 and o.user_id = $2
        and ($3::text is null or o.title ilike $3)
      `;

      const orders = await client.query(
        `
         select
            o.id,
            o.title,
            o.status as status_id,
            os.title as status,
            os.color as status_color,
            to_char(o.created_at, 'DD.MM.YYYY') as created_at,
            o.price,
            o.amount,
            o.cost,
            oc.symbol,
            w.title as weight_title
         from orders as o
            inner join order_status as os on os.id = o.status
            left join order_currencies oc on oc.id = o.currency
            left join order_weights w on w.id = o.weight
         where ${baseWhere} and ${tabCondition}
         order by o.created_at desc, o.id desc
         limit $4 offset $5
        `,
        [...baseParams, limit, offset]
      );

      const { rows: stats } = await client.query(
        `
         select
           count(*) filter (where ${tabConditions.active}) as active,
           count(*) filter (where ${tabConditions.processing}) as processing,
           count(*) filter (where ${tabConditions.suspended}) as suspended,
           count(*) filter (where ${tabConditions.closed}) as closed,
           count(*) as all,
           count(*) filter (where ${tabCondition}) as count,
           coalesce(sum(o.cost) filter (where ${tabCondition}), 0) as volume
         from orders as o
         where ${baseWhere}
        `,
        baseParams
      );

      // Счётчики для переключателя «Продажа / Покупка» и число состоявшихся сделок
      const { rows: extra } = await client.query(
        `
         select
           (select count(*) from orders where user_id = $1 and order_type = 1) as sell,
           (select count(*) from orders where user_id = $1 and order_type = 2) as buy,
           (select count(distinct d.id)
              from deals d
              inner join orders o on o.id in (d.order_from, d.order_to)
              where o.user_id = $1 and o.order_type = $2
                and d.status in (2, 5, 6)) as deals_done
        `,
        [user_id, type]
      );

      const s = stats[0];
      const e = extra[0];
      return {
        rows: orders.rows,
        count: Number(s.count),
        counts: {
          active: Number(s.active),
          processing: Number(s.processing),
          suspended: Number(s.suspended),
          closed: Number(s.closed),
          all: Number(s.all),
        },
        type_counts: { 1: Number(e.sell), 2: Number(e.buy) },
        summary: { volume: Number(s.volume), deals_done: Number(e.deals_done) },
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOrderByIdPrivate(user_id, order_id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `select 
				              o.* ,
											 to_char(o.created_at, 'YYYY-MM-DD') as created_at,
											 o.delivery_date,
											 o.payment_date,
											 case when o.user_id = $1 then true else false end as own,
                       
                      case when 
                        (current_date BETWEEN auction_date_start AND auction_date_end) 
                        and 
                        (now()::time(0) between auction_time_start and auction_time_end) then true 
                        else false end as auction,

                      to_char(o.auction_date_start, 'YYYY-MM-DD') as auction_date_start,
                      to_char(o.auction_date_end, 'YYYY-MM-DD') as auction_date_end,
											 ot.title as order_type_title,
											 
											 os.title as status_title,
											 oc.title as category,
											 oc.id as category_id,
				
											 od.title as delivery,
											 od.id as delivery_id,
											 
											 op.title as payment,
											 op.id as payment_id,
											 
											 ow.title as weight,
											 ow.id as weight_id,
                       u.username,
                       coalesce(u.info::json#>>'{0,items,1,value}', u.username) as company,
                       cu.title as currency,
                       cu.id as currency_id,
                       cu.symbol as currency_symbol,
                       jsonb_agg(distinct img.*) as images,
                       jsonb_agg(distinct o_cert.*) as certificate

											 from orders as o

												inner join order_types as ot
												on o.order_type = ot.id 
												inner join order_status as os
												on o.status = os.id
												inner join order_categories as oc
												on o.category = oc.id
												inner join order_deliveries as od
												on o.delivery = od.id
												inner join order_payments as op
												on o.payment = op.id
												inner join order_weights as ow
												on o.weight = ow.id
												left join path_images as img
												on o.id = img.order_id
                        inner join users as u
												on o.user_id = u.id
                        inner join order_currencies as cu
												on o.currency = cu.id
                        left join order_certificates o_cert
												on o_cert.order_id = o.id
								where o.id = $2
								GROUP BY o.id, ot.title, os.title,
								oc.title,
											 oc.id,
											 od.title ,
											 od.id ,
											 op.title ,
											 op.id ,
											 ow.title,
											 ow.id,
                       u.id,
                       cu.id
                       `,
        [user_id, order_id]
      );
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOrderByIdPublic(id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `select 
               o.*, 
               to_char("created_at", 'YYYY-MM-DD') as created_at,
               o.delivery_date,
							 o.payment_date,
               case when 
               (current_date BETWEEN auction_date_start AND auction_date_end) 
               and 
               (now()::time(0) between auction_time_start and auction_time_end) then true 
               else false end as auction,
               to_char(o.auction_date_start, 'YYYY-MM-DD') as auction_date_start,
               to_char(o.auction_date_end, 'YYYY-MM-DD') as auction_date_end,
               ot.title as order_type_title,
               os.title as status_title,
							 oc.title as category,
							 oc.id as category_id,
							 od.title as delivery,
							 op.title as payment,
							 ow.title as weight,
               cur.symbol as currency_symbol,
							 jsonb_agg(distinct img.*) as images,
               jsonb_agg(distinct o_cert.*) as certificate
               from orders as o
               inner join order_types as ot
               on o.order_type = ot.id 
               inner join order_status as os
               on o.status = os.id
							 inner join order_categories as oc
               on o.category = oc.id
							 inner join order_deliveries as od
               on o.delivery = od.id
							 inner join order_payments as op
               on o.payment = op.id
							 inner join order_weights as ow
               on o.weight = ow.id
							 left join path_images as img
							 on o.id = img.order_id
               inner join order_currencies cur on cur.id = o.currency
               left join order_certificates o_cert
               on o_cert.order_id = o.id
               where o.id = $1
							 group by 
							 o.id, 
               ot.title,
               os.title,
							 oc.title,
							 oc.id,
							 od.title,
							 op.title,
							 ow.title,
               cur.symbol
							 `,
        [id]
      );

      return rows[0];
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getAllOrderList(role, id, limit, offset, type, tab = "active", search = "") {
    const client = await this.db.connect();
    this.updateTicketStatusIfTimeExpired();
    try {
      const isAdmin = role == "ADMIN";
      // Не-админ видит только активные заявки (как и раньше)
      if (!isAdmin) tab = "active";

      const inSession = `(
        current_date between o.auction_date_start and o.auction_date_end
        and now()::time(0) between o.auction_time_start and o.auction_time_end
      )`;
      const tabConditions = {
        active: isAdmin
          ? `o.status in (1, 2, 8) and ${inSession}`
          : `o.status = 2 and ${inSession}`,
        processing: `o.status = 1`,
        suspended: `o.status = 7`,
        closed: `o.status = 3`,
        all: `true`,
      };
      const tabCondition = tabConditions[tab] || tabConditions.active;

      // $1 — тип заявки, $2 — строка поиска (по товару, логину и названию организации)
      const baseParams: any[] = [type, search ? `%${String(search).trim()}%` : null];
      const baseWhere = `
        o.order_type = $1
        and ($2::text is null
          or o.title ilike $2
          or u.username ilike $2
          or u.info::json#>>'{0,items,1,value}' ilike $2)
      `;
      const baseFrom = `
        from orders as o
        inner join users as u on o.user_id = u.id
      `;

      const { rows } = await client.query(
        `
         select
            o.id,
            o.title,
            case when o.user_id = $3 then true else false end as own,
            to_char(o.created_at, 'DD.MM.YYYY') as created_at,
            o.status as status_code,
            o.price,
            o.amount,
            o.cost,
            o.user_id,
            os.title as status,
            os.color as status_color,
            ot.title as order_type,
            oc.symbol,
            u.username,
            coalesce(u.info::json#>>'{0,items,1,value}', u.username) as company,
            w.title as weight_title
         ${baseFrom}
            inner join order_status as os on os.id = o.status
            inner join order_types as ot on o.order_type = ot.id
            inner join order_currencies oc on oc.id = o.currency
            inner join order_weights as w on o.weight = w.id
         where ${baseWhere} and ${tabCondition}
         order by o.status = 1 desc, o.created_at desc
         limit $4 offset $5
        `,
        [...baseParams, id, limit, offset]
      );

      const { rows: stats } = await client.query(
        `
         select
           count(*) filter (where ${tabConditions.active}) as active,
           count(*) filter (where ${tabConditions.processing}) as processing,
           count(*) filter (where ${tabConditions.suspended}) as suspended,
           count(*) filter (where ${tabConditions.closed}) as closed,
           count(*) as all,
           count(*) filter (where ${tabCondition}) as count,
           coalesce(sum(o.cost) filter (where ${tabCondition}), 0) as volume,
           count(distinct o.user_id) filter (where ${tabCondition}) as members
         ${baseFrom}
         where ${baseWhere}
        `,
        baseParams
      );
      const s = stats[0];

      return {
        rows,
        count: Number(s.count),
        counts: isAdmin
          ? {
              active: Number(s.active),
              processing: Number(s.processing),
              suspended: Number(s.suspended),
              closed: Number(s.closed),
              all: Number(s.all),
            }
          : { active: Number(s.count) },
        summary: { volume: Number(s.volume), members: Number(s.members) },
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOptions(option) {
    const client = await this.db.connect();
    try {
      const queryString = `
      ${
        option == "users"
          ? `select 
          id, 
          concat(username,' - ', info::json#>>'{0,items,1,value}') as title
          from ${option} where role = 2
          `
          : option == "exchange_passports"
          ? `
          select 
          ep.id, 
          concat(ep.title, ' ID', ep.id, '  ',d.deal_number, '-ТСС' ) as title 
          from ${option} ep
          inner join deals d on d.id = ep.deal_id
            `
          : `select * from ${option}`
      }
      
      `;
      const { rows } = await client.query(queryString);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOrderListHomePage(type, limit) {
    const client = await this.db.connect();
    this.updateTicketStatusIfTimeExpired();
    try {
      let queryString = `
				select 
				o.id,
				o.title,
				to_char(o.created_at, 'DD.MM.YYYY') as created_at,
				o.status as status_code,
				o.price,
				o.amount,
				o.cost,
        o.code_tnved,
				os.title as status,
				os.color as status_color,
				ot.title as order_type,
        oc.symbol as currency_symbol,
        ow.title as weight_title,
        to_char(o.auction_date_end, 'DD.MM.YYYY') as auction_date_end,
				jsonb_agg(img.*) as images
				from orders as o 
				inner join order_status as os 
				on os.id = o.status
				inner join order_types as ot
				on o.order_type = ot.id 
        inner join order_currencies oc on o.currency = oc.id
        left join order_weights ow on ow.id = o.weight
				left join path_images as img
				on o.id = img.order_id
				where o.status = 2 and o.order_type = $1

        and (case when (
          current_date BETWEEN auction_date_start 
          AND auction_date_end
        ) 
        and (
          now() :: time(0) between auction_time_start 
          and auction_time_end
        ) then true else false end ) = true

				group by 
				o.id,
				o.title,
				o.status,
				o.price,
				o.amount,
				o.cost,
        o.code_tnved,
				os.title,
				os.color,
				ot.title,
        oc.symbol,
        ow.title
				order by o.status = 1 desc, o.created_at desc
        limit $2
        `;
      const { rows } = await client.query(queryString, [type, limit]);
      return { rows };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOrderOwnerStatus(order_id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        "select user_id, status from orders where id = $1",
        [order_id]
      );
      return rows[0] || null;
    } finally {
      client.release();
    }
  }

  async updateOrderStatus(order_id, status) {
    const client = await this.db.connect();
    try {
      await client.query("update orders set status = $2 where id = $1", [
        order_id,
        status,
      ]);
      let message =
        status == 1 || status == 2 || status == 8
          ? "Заявка принять!"
          : status == 4
          ? "Заявка отклонен!"
          : "Статус заявки успешно изменен!";
      return {
        message,
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async deleteOrder(order_id) {
    const client = await this.db.connect();
    try {
      await this.deleteOrderImages(order_id);
      const { rows } = await client.query(
        `
          select o.id from orders o inner join deals d on d.order_from = o.id or d.order_to = o.id where o.id = $1`,
        [order_id]
      );
      if (rows.length > 0) {
        throw new Error(`Заявка есть в предложении или в сделке!`);
      }
      await client.query("delete from orders where id = $1", [order_id]);
      return {
        message: "Заявка успешно удален!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
  async deleteOrderImages(order_id) {
    const client = await this.db.connect();
    try {
      const images = await client.query(
        `select * from path_images where order_id = $1`,
        [order_id]
      );
      const certificates = await client.query(
        `select * from order_certificates where order_id = $1`,
        [order_id]
      );
      if (images.rows.length > 0) {
        await client.query("delete from path_images where order_id = $1", [
          order_id,
        ]);
        images.rows.map((img) => {
          fs.unlink(img.path, function (err) {
            if (err) throw err;
          });
        });
      }
      if (certificates.rows.length > 0) {
        await client.query(
          "delete from order_certificates where order_id = $1",
          [order_id]
        );
        certificates.rows.map((img) => {
          fs.unlink(img.path, function (err) {
            if (err) throw err;
          });
        });
      }
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
  async deleteImage({ img_id, field }) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `delete from ${
          field == "images" ? "path_images" : "order_certificates"
        } where id = $1 returning path`,
        [img_id]
      );
      if (rows.length > 0) {
        rows.map((img) => {
          fs.unlink(img.path, function (err) {
            if (err) throw err;
          });
        });
      }
      return {
        message: "Файл успешно удален!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
  async updateOrderImage(order_id) {}

  async copyOrder(order_id) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
        INSERT INTO orders( 
          order_type, title, description, status, 
          cost, amount, user_id, price, 
          category, delivery, payment, weight, delivery_date,
         nds, gost, warranty, packing_form, special_conditions, country,
         product_location, code_tnved, lot, currency, marking, payment_date, quality, auction_date_start, auction_date_end,
         auction_time_start, auction_time_end, is_auction
       )
       SELECT order_type, title, description, '1', 
          cost, amount, user_id, price, 
          category, delivery, payment, weight, delivery_date,
         nds, gost, warranty, packing_form, special_conditions, country,
         product_location, code_tnved, lot, currency, marking, payment_date, quality, auction_date_start, auction_date_end,
         auction_time_start, auction_time_end, is_auction
       
       FROM orders WHERE id=$1;
        `,
        [order_id]
      );
      return {
        message: "Успешно дублирован!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default OrderHandlers;
