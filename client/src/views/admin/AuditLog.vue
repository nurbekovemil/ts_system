<template>
  <v-card flat outlined class="reports-pane">
    <!-- фильтры -->
    <v-row class="rpt-filters" dense>
      <v-col cols="12" sm="6" md="2">
        <v-text-field
          v-model="filters.date_from"
          type="date"
          label="С даты"
          dense
          outlined
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6" md="2">
        <v-text-field
          v-model="filters.date_to"
          type="date"
          label="По дату"
          dense
          outlined
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6" md="3">
        <v-autocomplete
          v-model="filters.user_id"
          :items="users"
          item-text="username"
          item-value="id"
          label="Пользователь"
          dense
          outlined
          clearable
          hide-details
        />
      </v-col>
      <v-col cols="6" sm="3" md="2">
        <v-select
          v-model="filters.method"
          :items="methods"
          label="Метод"
          dense
          outlined
          clearable
          hide-details
        />
      </v-col>
      <v-col cols="6" sm="3" md="3">
        <v-select
          v-model="filters.result"
          :items="results"
          label="Результат"
          dense
          outlined
          clearable
          hide-details
        />
      </v-col>
      <v-col cols="12" md="6" class="d-flex">
        <v-text-field
          v-model="filters.search"
          placeholder="Поиск: действие, адрес, IP, ошибка"
          prepend-inner-icon="mdi-magnify"
          dense
          outlined
          clearable
          hide-details
          @keyup.enter="applyFilters"
        />
        <v-btn
          class="ml-2"
          color="#78C3CC"
          dark
          depressed
          height="40"
          @click="applyFilters"
        >
          Найти
        </v-btn>
      </v-col>
    </v-row>

    <v-card class="rpt-card" outlined>
      <v-data-table
        class="rpt-table audit-table"
        :headers="headers"
        :items="rows"
        :options.sync="options"
        :server-items-length="total"
        :loading="loading"
        :footer-props="{
          'items-per-page-options': [25, 50, 100],
          'items-per-page-text': 'Строк на странице:',
          'page-text': '{0}–{1} из {2}',
        }"
        item-key="id"
        show-expand
        single-expand
        :expanded.sync="expanded"
        loading-text="Загрузка…"
        no-data-text="Записей не найдено"
        dense
      >
        <template v-slot:[`item.username`]="{ item }">
          <div class="font-weight-medium">
            {{ item.username || "— не авторизован —" }}
          </div>
          <div v-if="item.company" class="text-caption grey--text">
            {{ item.company }}
          </div>
        </template>
        <template v-slot:[`item.role`]="{ item }">
          <span class="text-caption">{{ roleTitle(item.role) }}</span>
        </template>
        <template v-slot:[`item.method`]="{ item }">
          <span :class="['audit-method', `audit-method--${item.method}`]">
            {{ item.method }}
          </span>
        </template>
        <template v-slot:[`item.status_code`]="{ item }">
          <span
            :class="[
              'rpt-status',
              item.status_code < 400 ? 'rpt-status--2' : 'rpt-status--4',
            ]"
            :title="item.error || ''"
          >
            {{ item.status_code < 400 ? "Успешно" : "Ошибка" }}
          </span>
          <div v-if="item.error" class="text-caption audit-error">
            {{ item.error }}
          </div>
        </template>
        <template v-slot:expanded-item="{ headers, item }">
          <td :colspan="headers.length" class="audit-details">
            <v-row dense>
              <v-col cols="12" md="4">
                <div class="audit-label">Адрес запроса</div>
                <code class="audit-code">{{ item.method }} {{ item.url }}</code>
                <div class="audit-label mt-3">Код ответа / длительность</div>
                <div>{{ item.status_code }} · {{ item.duration_ms }} мс</div>
                <div class="audit-label mt-3">Браузер</div>
                <div class="text-caption">{{ item.user_agent || "—" }}</div>
              </v-col>
              <v-col cols="12" md="8">
                <template v-if="item.params">
                  <div class="audit-label">Параметры пути</div>
                  <pre class="audit-pre">{{ pretty(item.params) }}</pre>
                </template>
                <template v-if="item.query">
                  <div class="audit-label">Параметры запроса</div>
                  <pre class="audit-pre">{{ pretty(item.query) }}</pre>
                </template>
                <div class="audit-label">Переданные данные</div>
                <pre class="audit-pre">{{
                  item.body ? pretty(item.body) : "—"
                }}</pre>
                <div class="text-caption grey--text">
                  Пароли и токены в журнале не сохраняются (***).
                </div>
              </v-col>
            </v-row>
          </td>
        </template>
      </v-data-table>
    </v-card>
  </v-card>
</template>

<script>
import api from "../../store/api";

const ROLES = {
  ADMIN: "Администратор",
  USER: "Пользователь",
  CD: "Депозитарий",
  TENDER: "Тендер",
};

export default {
  data: () => ({
    loading: false,
    rows: [],
    total: 0,
    users: [],
    expanded: [],
    options: { page: 1, itemsPerPage: 50 },
    filters: {
      date_from: "",
      date_to: "",
      user_id: null,
      method: null,
      result: null,
      search: "",
    },
    methods: ["POST", "PUT", "PATCH", "DELETE", "GET"],
    results: [
      { text: "Успешно", value: "success" },
      { text: "Ошибка", value: "error" },
    ],
    headers: [
      { text: "Дата и время", value: "created_at", sortable: false, width: 160 },
      { text: "Пользователь", value: "username", sortable: false },
      { text: "Роль", value: "role", sortable: false, width: 120 },
      { text: "Действие", value: "action", sortable: false },
      { text: "Метод", value: "method", sortable: false, width: 90 },
      { text: "Результат", value: "status_code", sortable: false, width: 220 },
      { text: "IP", value: "ip", sortable: false, width: 120 },
      { text: "", value: "data-table-expand", width: 40 },
    ],
  }),
  watch: {
    options: {
      handler() {
        this.load();
      },
      deep: true,
    },
  },
  mounted() {
    this.loadUsers();
  },
  methods: {
    roleTitle(role) {
      return ROLES[role] || role || "—";
    },
    pretty(value) {
      return JSON.stringify(value, null, 2);
    },
    applyFilters() {
      if (this.options.page !== 1) {
        this.options = { ...this.options, page: 1 }; // перезагрузит watch
      } else {
        this.load();
      }
    },
    async loadUsers() {
      try {
        const { data } = await api.getAuditUsers();
        this.users = data;
      } catch (e) {
        this.users = [];
      }
    },
    async load() {
      this.loading = true;
      this.expanded = [];
      const params = {
        page: this.options.page,
        limit: this.options.itemsPerPage > 0 ? this.options.itemsPerPage : 50,
      };
      Object.entries(this.filters).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== "") params[k] = v;
      });
      try {
        const { data } = await api.getAuditLog(params);
        this.rows = data.rows;
        this.total = data.total;
      } catch (error) {
        this.rows = [];
        this.total = 0;
        const res = error.response;
        this.$store.commit(
          "message/ERROR_MESSAGE",
          (res && res.data && res.data.error) || {
            message: "Ошибка загрузки журнала",
          }
        );
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style src="../../assets/admin-ui.css"></style>
<style>
.audit-table td {
  vertical-align: top;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
.audit-method {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  background: #eceff1;
  color: #455a64;
}
.audit-method--POST { background: #e3f4e8; color: #1e6b37; }
.audit-method--PUT,
.audit-method--PATCH { background: #fdf1dc; color: #8a5a00; }
.audit-method--DELETE { background: #fdeaea; color: #9b2c2c; }
.audit-method--GET { background: #e3f0fb; color: #1c5a8a; }
.audit-error {
  color: #9b2c2c;
  margin-top: 4px;
  max-width: 260px;
}
.audit-details {
  background: #f8fafb;
  padding: 16px !important;
}
.audit-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.55);
  margin-bottom: 4px;
}
.audit-code {
  word-break: break-all;
  white-space: normal;
}
.audit-pre {
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  max-height: 260px;
  overflow: auto;
  margin-bottom: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
