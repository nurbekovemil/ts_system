<template>
  <v-card flat outlined>
    <v-tabs v-model="tab" class="reports-tabs">
      <v-tab v-for="t in tabs" :key="t.value" :href="`#${t.value}`">
        {{ t.label }}
        <span class="rpt-tab-count">{{ my_orders.counts[t.value] || 0 }}</span>
      </v-tab>
    </v-tabs>
    <v-divider />

    <div class="reports-pane">
      <v-row class="rpt-filters" align="center">
        <v-col cols="12" md="auto">
          <v-btn-toggle v-model="type" mandatory class="rpt-toggle">
            <v-btn :value="1">
              Продажа
              <span class="rpt-tab-count">{{ my_orders.type_counts[1] || 0 }}</span>
            </v-btn>
            <v-btn :value="2">
              Покупка
              <span class="rpt-tab-count">{{ my_orders.type_counts[2] || 0 }}</span>
            </v-btn>
          </v-btn-toggle>
        </v-col>
        <v-col cols="12" md="4">
          <v-text-field
            v-model="search"
            placeholder="Поиск по товару"
            prepend-inner-icon="mdi-magnify"
            outlined
            dense
            clearable
            hide-details
          ></v-text-field>
        </v-col>
        <v-spacer />
        <v-col v-if="type === 1" cols="12" md="auto">
          <v-btn
            elevation="0"
            color="#78C3CC"
            class="rpt-btn"
            dark
            height="40"
            @click="SET_IS_ADD_DIALOG()"
          >
            <v-icon left>mdi-plus</v-icon>
            Создать заявку
          </v-btn>
        </v-col>
      </v-row>

      <v-row class="rpt-kpis">
        <v-col v-for="k in kpis" :key="k.label" cols="12" sm="4">
          <div class="rpt-kpi">
            <div class="rpt-kpi__label">{{ k.label }}</div>
            <div class="rpt-kpi__value">{{ k.value }}</div>
          </div>
        </v-col>
      </v-row>

      <v-card class="rpt-card" outlined>
        <v-simple-table class="rpt-table">
          <template v-slot:default>
            <thead>
              <tr>
                <th class="text-left" width="7%">ID</th>
                <th class="text-left">Товар</th>
                <th class="text-left" width="14%">Статус</th>
                <th class="text-left" width="10%">Дата</th>
                <th class="text-right" width="11%">Цена</th>
                <th class="text-right" width="11%">Количество</th>
                <th class="text-right" width="14%">Стоимость</th>
                <th width="1%"></th>
              </tr>
            </thead>
            <tbody v-if="my_orders.rows.length > 0">
              <tr v-for="order in my_orders.rows" :key="order.id">
                <td class="text--secondary">{{ order.id }}</td>
                <td>
                  <router-link
                    class="rpt-link"
                    :to="`/dashboard/order/${order.id}`"
                    >{{ order.title }}</router-link
                  >
                </td>
                <td>
                  <span :class="['rpt-status', `rpt-status--${order.status_id}`]">
                    {{ order.status }}
                  </span>
                </td>
                <td>{{ order.created_at }}</td>
                <td class="text-right num">
                  {{ validPrice(order.price) }} {{ order.symbol }}
                </td>
                <td class="text-right num">
                  {{ formatAmount(order.amount) }} {{ order.weight_title }}
                </td>
                <td class="text-right num">
                  {{ validPrice(order.cost) }} {{ order.symbol }}
                </td>
                <td class="text-right px-2 text-no-wrap">
                  <v-btn
                    v-if="order.status_id == 2"
                    small
                    text
                    color="amber darken-3"
                    class="row-action"
                    @click="updateMyOrderStatus(order.id, 7)"
                  >
                    <v-icon small left>mdi-lock-outline</v-icon>
                    Приостановить
                  </v-btn>
                  <v-tooltip bottom>
                    <template v-slot:activator="{ on, attrs }">
                      <v-btn
                        icon
                        small
                        v-bind="attrs"
                        v-on="on"
                        @click="copyOrder(order.id)"
                      >
                        <v-icon>mdi-content-copy</v-icon>
                      </v-btn>
                    </template>
                    <span>Дублировать</span>
                  </v-tooltip>
                  <v-menu offset-y bottom left>
                    <template v-slot:activator="{ on, attrs }">
                      <v-btn icon small v-bind="attrs" v-on="on">
                        <v-icon>mdi-dots-vertical</v-icon>
                      </v-btn>
                    </template>
                    <v-list nav dense>
                      <v-list-item @click="openIsEditDialog(order.id)">
                        <v-list-item-icon>
                          <v-icon>mdi-pencil-outline</v-icon>
                        </v-list-item-icon>
                        <v-list-item-title>Редактировать</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        :disabled="order.status_id == 3"
                        @click="askDelete(order)"
                      >
                        <v-list-item-icon>
                          <v-icon color="red lighten-1">mdi-delete-outline</v-icon>
                        </v-list-item-icon>
                        <v-list-item-title class="red--text text--lighten-1"
                          >Удалить</v-list-item-title
                        >
                      </v-list-item>
                    </v-list>
                  </v-menu>
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td colspan="8" class="rpt-empty">
                  <v-icon large color="grey lighten-1">{{ empty.icon }}</v-icon>
                  <div class="rpt-empty__title">{{ empty.title }}</div>
                  <div v-if="empty.hint" class="rpt-empty__hint">
                    {{ empty.hint }}
                  </div>
                  <v-btn
                    v-if="empty.create"
                    class="rpt-btn mt-4"
                    color="#78C3CC"
                    outlined
                    height="40"
                    @click="SET_IS_ADD_DIALOG()"
                  >
                    <v-icon left>mdi-plus</v-icon>
                    Создать заявку
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </template>
        </v-simple-table>
      </v-card>

      <div v-if="pageCount > 1" class="d-flex justify-center mt-6">
        <v-pagination
          v-model="page"
          :length="pageCount"
          :total-visible="7"
          color="#78C3CC"
        ></v-pagination>
      </div>
    </div>

    <v-dialog v-model="deleteDialog" max-width="420">
      <v-card>
        <v-card-title class="text-h6">Удалить заявку?</v-card-title>
        <v-card-text v-if="toDelete">
          «{{ toDelete.title }}» (ID {{ toDelete.id }}) будет удалена. Это
          действие нельзя отменить.
        </v-card-text>
        <v-card-actions class="px-6 pb-4">
          <v-spacer />
          <v-btn text @click="deleteDialog = false">Отмена</v-btn>
          <v-btn color="red lighten-1" dark elevation="0" @click="confirmDelete"
            >Удалить</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script>
import { mapActions, mapMutations, mapState } from "vuex";

export default {
  data: () => ({
    type: 1,
    tab: "all",
    tabs: [
      { value: "active", label: "Активные" },
      { value: "processing", label: "На обработке" },
      { value: "suspended", label: "Приостановленные" },
      { value: "closed", label: "Закрытые" },
      { value: "all", label: "Все" },
    ],
    search: "",
    searchTimer: null,
    page: 1,
    limit: 10,
    deleteDialog: false,
    toDelete: null,
  }),
  computed: {
    ...mapState("user", ["isAuth"]),
    ...mapState("order", ["my_orders"]),
    pageCount() {
      return Math.ceil((this.my_orders.count || 0) / this.limit);
    },
    kpis() {
      const s = this.my_orders.summary || {};
      return [
        { label: "Заявок", value: this.formatInt(this.my_orders.count) },
        { label: "Объём, сом", value: this.validPrice(s.volume) },
        { label: "Состоялось сделок", value: this.formatInt(s.deals_done) },
      ];
    },
    empty() {
      if (this.search) {
        return {
          icon: "mdi-magnify-close",
          title: "Ничего не найдено",
          hint: "Попробуйте изменить запрос",
        };
      }
      const noOrdersOfType = !this.my_orders.type_counts[this.type];
      if (noOrdersOfType) {
        return this.type === 1
          ? {
              icon: "mdi-file-document-outline",
              title: "У вас нет заявок на продажу",
              hint: "Создайте первую заявку — она появится здесь",
              create: true,
            }
          : {
              icon: "mdi-file-document-outline",
              title: "У вас нет заявок на покупку",
            };
      }
      return { icon: "mdi-file-document-outline", title: "В этой вкладке заявок нет" };
    },
  },
  mounted() {
    this.getMyOrderList();
  },
  beforeDestroy() {
    clearTimeout(this.searchTimer);
  },
  methods: {
    ...mapMutations("order", ["SET_IS_ADD_DIALOG", "SET_IS_EDIT_DIALOG"]),
    ...mapActions("order", [
      "MY_ORDER_LIST",
      "GET_ORDER_BY_ID",
      "DELETE_ORDER",
      "COPY_ORDER",
      "UPDATE_ORDER_STATUS",
    ]),
    validPrice(number) {
      return new Intl.NumberFormat("ru", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(number) || 0);
    },
    formatAmount(number) {
      return new Intl.NumberFormat("ru", { maximumFractionDigits: 2 }).format(
        Number(number) || 0
      );
    },
    formatInt(number) {
      return new Intl.NumberFormat("ru").format(Number(number) || 0);
    },
    getMyOrderList() {
      this.MY_ORDER_LIST({
        type: this.type,
        tab: this.tab,
        search: (this.search || "").trim(),
        page: this.page,
        limit: this.limit,
      });
    },
    // При смене фильтра возвращаемся на первую страницу
    reload() {
      if (this.page !== 1) this.page = 1; // watcher page сам загрузит список
      else this.getMyOrderList();
    },
    copyOrder(id) {
      this.COPY_ORDER({ id });
    },
    openIsEditDialog(id) {
      this.SET_IS_EDIT_DIALOG();
      this.GET_ORDER_BY_ID({ id, isAuth: this.isAuth });
    },
    async updateMyOrderStatus(order_id, status) {
      await this.UPDATE_ORDER_STATUS({ order_id, status, isAuth: this.isAuth });
      await this.getMyOrderList();
    },
    askDelete(order) {
      this.toDelete = order;
      this.deleteDialog = true;
    },
    async confirmDelete() {
      const id = this.toDelete && this.toDelete.id;
      this.deleteDialog = false;
      if (!id) return;
      await this.DELETE_ORDER({ id });
    },
  },
  watch: {
    page() {
      this.getMyOrderList();
    },
    type() {
      this.reload();
    },
    tab() {
      this.reload();
    },
    search() {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(this.reload, 400);
    },
  },
};
</script>

<style src="../../../assets/admin-ui.css"></style>
<style>
.row-action {
  text-transform: none !important;
  letter-spacing: 0.2px;
  font-size: 13px !important;
}
</style>
