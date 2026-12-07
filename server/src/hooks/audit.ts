// Хуки журнала действий: фиксируем все изменяющие запросы (POST/PUT/PATCH/DELETE)
// и важные GET-запросы (просмотр списка и карточек пользователей, самого журнала).

const MUTATING_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

// GET-запросы, которые тоже пишутся в журнал
const AUDITED_GET_ROUTES = [
  "/users", // список пользователей
  "/users/:id", // карточка пользователя (персональные данные)
  "/audit", // просмотр журнала действий
];

// Человекочитаемые названия действий: "МЕТОД маршрут"
const ACTION_LABELS: Record<string, string> = {
  "POST /users/login": "Вход в систему",
  "POST /users": "Создание пользователя",
  "POST /users/publuc/registration": "Регистрация (заявка)",
  "PUT /users/change-password": "Смена пароля",
  "PUT /users": "Изменение логина/пароля пользователя",
  "PUT /users/status": "Изменение статуса пользователя",
  "POST /users/:id/reset-password": "Сброс пароля администратором",
  "PUT /users/user": "Изменение анкеты пользователя",
  "DELETE /users/:id": "Удаление пользователя",
  "GET /users": "Просмотр списка пользователей",
  "GET /users/:id": "Просмотр карточки пользователя",
  "GET /audit": "Просмотр журнала действий",

  "POST /orders/private": "Создание заявки",
  "PUT /orders/private": "Изменение статуса заявки",
  "POST /orders/private/update": "Редактирование заявки",
  "POST /orders/private/copy": "Копирование заявки",
  "POST /orders/file": "Загрузка файла заявки",
  "PUT /orders/private/image": "Загрузка изображения заявки",
  "DELETE /orders/private/:id": "Удаление заявки",
  "POST /orders/private/files": "Удаление файла заявки",

  "POST /deals": "Предложение на сделку",
  "POST /deals/number": "Присвоение номера сделке",
  "PUT /deals": "Изменение статуса сделки",
  "PUT /deals/comment": "Изменение статуса сделки с комментарием",
  "DELETE /deals/:id": "Удаление предложения",

  "PUT /catalog/table": "Изменение справочника",
  "POST /catalog/table": "Добавление в справочник",
  "DELETE /catalog/table": "Удаление из справочника",
  "POST /catalog/latestorders": "Просмотр последних заявок",

  "POST /reports/deals": "Формирование отчёта по сделкам",
  "POST /reports/commission-report": "Формирование отчёта по комиссиям",
  "POST /reports/commission-report-detail": "Формирование отчёта по сборам",

  "POST /transfers": "Создание транзакции",
  "PUT /transfers": "Изменение транзакции",

  "POST /blogs": "Создание новости",
  "DELETE /blogs/:id": "Удаление новости",

  "POST /tenders": "Создание объявления",
  "PUT /tenders": "Изменение статуса объявления",
  "DELETE /tenders/:id": "Удаление объявления",

  "POST /showcase": "Добавление товара на витрину",
  "DELETE /showcase/:id": "Удаление товара с витрины",
  "PUT /showcase/image/:id": "Удаление изображения товара",

  "POST /exchange": "Создание биржевого паспорта",
  "POST /exchange/epfiles": "Загрузка файлов паспорта",
  "DELETE /exchange/:id": "Удаление файла паспорта",
  "POST /exchange/regpay": "Добавление регистрационного платежа",
  "PUT /exchange/regpay/:id": "Изменение регистрационного платежа",
  "DELETE /exchange/regpay/:id": "Удаление регистрационного платежа",

  "POST /notifications": "Отправка уведомления",
  "PUT /notifications": "Изменение уведомления",
  "DELETE /notifications/:id": "Удаление уведомления",
};

// Ключи, значения которых нельзя сохранять
const SECRET_KEY = /pass|token|secret|authorization/i;
const MAX_BODY_LENGTH = 4000;


// Маскирует пароли/токены, в т.ч. в анкете вида {field: "password", value: "..."}
const sanitize = (value: any, depth = 0): any => {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value === "string") {
    const s = value.trim();
    if ((s.startsWith("{") || s.startsWith("[")) && s.length < 200000) {
      try {
        return sanitize(JSON.parse(s), depth + 1);
      } catch (e) {
        /* не JSON */
      }
    }
    return value.length > 500 ? value.slice(0, 500) + "…" : value;
  }
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  if (typeof value === "object") {
    const isSecretField =
      typeof value.field === "string" && SECRET_KEY.test(value.field);
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY.test(k) || (isSecretField && k === "value")) {
        out[k] = v === "" || v === null || v === undefined ? v : "***";
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }
  return value;
};

const limitSize = (value: any) => {
  if (value === undefined || value === null) return value;
  const json = JSON.stringify(value);
  if (json.length <= MAX_BODY_LENGTH) return value;
  return { _truncated: true, preview: json.slice(0, MAX_BODY_LENGTH) };
};

const isEmpty = (v) =>
  v === undefined ||
  v === null ||
  (typeof v === "object" && Object.keys(v).length === 0);

export const shouldAudit = (method: string, route: string) =>
  MUTATING_METHODS.includes(method) ||
  (method === "GET" && AUDITED_GET_ROUTES.includes(route));

// onSend: запоминаем текст ошибки ответа, чтобы показать её в журнале
export const auditOnSend = async (req, reply, payload) => {
  if (reply.statusCode >= 400 && typeof payload === "string") {
    try {
      const parsed = JSON.parse(payload);
      req.auditError =
        parsed?.error?.message || parsed?.message || payload.slice(0, 300);
    } catch (e) {
      req.auditError = payload.slice(0, 300);
    }
  }
  return payload;
};

// onResponse: пишем запись в журнал (ошибки записи не ломают ответ)
export const buildAuditOnResponse = (app) => async (req, reply) => {
  try {
    const method = req.method;
    // "/users/" и "/users" — один маршрут: убираем завершающий слэш
    const route =
      (req.routerPath || req.url.split("?")[0]).replace(/\/+$/, "") || "/";
    if (!shouldAudit(method, route)) return;

    // пользователь из токена; если маршрут без авторизации — пробуем токен сами
    let user = req.user;
    if (!user && req.headers.authorization) {
      try {
        user = await req.jwtVerify();
      } catch (e) {
        user = null;
      }
    }
    let username = null;
    if (!user && req.body && typeof req.body.username === "string") {
      username = req.body.username; // вход в систему
    }

    let body = req.body;
    if (req.files) {
      const files = Array.isArray(req.files)
        ? req.files
        : [].concat(...(Object.values(req.files) as any[]));
      body = {
        ...(body || {}),
        _files: files.map((f: any) => f.originalname),
      };
    }

    await app.auditHandlers.write({
      user_id: user?.id ?? null,
      username,
      role: user?.role ?? null,
      method,
      route,
      url: req.url.slice(0, 1000),
      action: ACTION_LABELS[`${method} ${route}`] || `${method} ${route}`,
      status_code: reply.statusCode,
      error: req.auditError || null,
      ip: req.ip,
      user_agent: (req.headers["user-agent"] || "").slice(0, 300),
      params: isEmpty(req.params) ? null : sanitize(req.params),
      query: isEmpty(req.query) ? null : sanitize(req.query),
      body: isEmpty(body) ? null : limitSize(sanitize(body)),
      duration_ms: Math.round(reply.getResponseTime()),
    });
  } catch (err) {
    req.log.error({ err }, "audit log write failed");
  }
};

export { ACTION_LABELS, AUDITED_GET_ROUTES, sanitize };
