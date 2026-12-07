"use strict";

// Справочники, которые можно читать и редактировать через /catalog/table
const CATALOG_TABLES = [
  "order_categories",
  "order_currencies",
  "order_deliveries",
  "order_payments",
  "order_weights",
];

const checkCatalogTable = (table) => {
  if (!CATALOG_TABLES.includes(table)) {
    throw new Error("Недопустимый справочник!");
  }
  return table;
};

class CatalogHandlers {
  constructor(readonly db) {
    this.db = db;
  }
  async getTnvedCategories(page) {
    const client = await this.db.connect();
    try {
      let limit = 10;
      page = Math.max(1, parseInt(page, 10) || 1);
      let offset = limit * page;
      //   const queryString = `where ${parent == undefined?  `COALESCE(tnved.parent, '') = ''` : `tnved.parent = ${parent}`}`
      const params =
        page <= 1
          ? [String(limit)]
          : [String(offset - limit), offset == 100 ? "99" : String(offset)];
      const { rows } = await client.query(
        `
         SELECT
         tnved_lang.id,
         tnved.parent,
         tnved_lang.title as name
         FROM tnved
         inner join tnved_lang on tnved.id = tnved_lang.id
         where ${
           page <= 1
             ? `tnved_lang.id < $1`
             : `tnved_lang.id >= $1 and tnved_lang.id < $2`
         }
         order by tnved.id asc
         `,
        params
      );
      if (rows.length > 0) {
        const idMapping = rows.reduce((acc, el, i) => {
          acc[el.id] = i;
          return acc;
        }, {});
        let root = [];
        rows.forEach((el) => {
          // Handle the root element
          if (el.parent === "") {
            root.push(el);
            return;
          }
          // Use our mapping to locate the parent element in our data array
          const parentEl = rows[idMapping[el.parent]];
          // Add our current el to its parent's `children` array
          parentEl.children = [...(parentEl.children || []), el];
        });
        return root;
      }
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getCategories() {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(`
      select oc.id, oc.title, count(o.*) as orders from order_categories oc
      left join orders o on o.category = oc.id and o.status = 2
      where oc.id in (1, 2, 6, 4)
      group by oc.title, oc.id
      `);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getCategoryOrders({ id }) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
        select 
        o.id, 
        o.title, 
        o.price,
        jsonb_agg(pi.*) as images,
		oc.symbol as currency_symbol
        from orders o 
        left join path_images pi on pi.order_id = o.id
		inner join order_currencies oc
		on oc.id = o.currency
        where o.category = $1 and o.status = 2
        group by o.id, oc.symbol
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

  async latestorders({ order_ids }) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(
        `
        select 
        o.id, 
        o.title,
        o.status, 
        o.price,
        oc.symbol as currency_symbol,
        jsonb_agg(pi.*) as images  
        from orders o 
        left join path_images pi on pi.order_id = o.id 
        inner join order_currencies oc on o.currency = oc.id
        where o.id = any($1::int[]) and o.status = 2
        group by o.id, oc.symbol
      `,
        [
          (Array.isArray(order_ids) ? order_ids : String(order_ids).split(","))
            .map((v) => parseInt(v, 10))
            .filter((v) => Number.isInteger(v)),
        ]
      );
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async getOrderTnved({ search }) {
    const client = await this.db.connect();
    try {
      // const queryString = `select t.id, tl.title from tnved t
      // inner join tnved_lang tl on tl.id = t.id and tl.lang = 'ru'
      // where tl.title like '%${
      //   search && search.split(" ").join("_").toUpperCase()
      // }%' or tl.id like '%${search}%' order by t.id asc`;

      const isCode = !isNaN(Number(search));
      const queryString = `
      select
      tl.id,
      tl.title
      from tnved_lang tl
      where ${isCode ? `tl.id like $1` : `tl.title like $1`} order by tl.id asc`;
      const value = isCode
        ? `%${search ?? ""}%`
        : `%${search && search.split(" ").join("_").toUpperCase()}%`;

      const { rows } = await client.query(queryString, [value]);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
  async getCatalogByTable({ table }) {
    const client = await this.db.connect();
    try {
      const { rows } = await client.query(`
        select *, false as isedit from ${checkCatalogTable(table)} order by id desc
      `);
      return rows;
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
  async updateCatalogItem({ table, data }) {
    const client = await this.db.connect();
    try {
      checkCatalogTable(table);
      if (table == "order_currencies") {
        await client.query(
          `update ${table} set title = $1, code = $2, symbol = $3 where id = $4`,
          [data.title, data.code, data.symbol, data.id]
        );
      } else {
        await client.query(`update ${table} set title = $1 where id = $2`, [
          data.title,
          data.id,
        ]);
      }
      return {
        message: "Данные успешно обновлены!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async deleteCatalogItem({ table, id }) {
    const client = await this.db.connect();
    try {
      await client.query(
        `delete from ${checkCatalogTable(table)} where id = $1`,
        [id]
      );
      return {
        message: "Данные успешно удалены!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }

  async createCatalogItem({ table, data }) {
    const client = await this.db.connect();
    try {
      checkCatalogTable(table);
      if (table == "order_currencies") {
        await client.query(
          `insert into ${table} (title, code, symbol) values ($1, $2, $3)`,
          [data.title, data.code, data.symbol]
        );
      } else {
        await client.query(`insert into ${table} (title) values ($1)`, [
          data.title,
        ]);
      }
      return {
        message: "Данные успешно добавлены!",
      };
    } catch (error) {
      return error;
    } finally {
      client.release();
    }
  }
}

export default CatalogHandlers;
