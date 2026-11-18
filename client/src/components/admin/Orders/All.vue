<template>
  <v-card flat outlined>
    <template v-if="isAdmin">
      <v-tabs v-model="tab" class="reports-tabs">
        <v-tab v-for="t in tabs" :key="t.value" :href="`#${t.value}`">
          {{ t.label }}
          <span class="rpt-tab-count">{{ counts[t.value] || 0 }}</span>
        </v-tab>
      </v-tabs>
      <v-divider />
    </template>

    <div class="reports-pane">
      <v-row class="rpt-filters" align="center">
        <v-col cols="12" md="auto">
          <v-btn-toggle v-model="type" mandatory class="rpt-toggle">
            <v-btn :value="1">Продажа</v-btn>
            <v-btn :value="2">Покупка</v-btn>
          </v-btn-toggle>
        </v-col>
        <v-col cols="12" md="4">
          <v-text-field
            v-model="search"
            placeholder="Товар или участник"
            prepend-inner-icon="mdi-magnify"
            outlined
            dense
            clearable
            hide-details
          ></v-text-field>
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
                <th class="text-left">Товар</th>
                <th v-if="isAdmin" class="text-left" width="18%">Участник</th>
                <th class="text-left" width="13%">Статус</th>
                <th class="text-left" width="9%">Дата</th>
                <th class="text-right" width="11%">Цена</th>
                <th class="text-right" width="11%">Количество</th>
                <th class="text-right" width="14%">Стоимость</th>
                <th v-if="isAdmin" width="48"></th>
              </tr>
            </thead>
            <tbody v-if="order_list.rows.length > 0">
              <tr v-for="order in order_list.rows" :key="order.id">
                <td>
                  <router-link
                    class="rpt-link"
                    :to="`/dashboard/order/${order.id}`"
                    >{{ order.title }}</router-link
                  >
                </td>
                <td v-if="isAdmin">
                  <router-link
                    class="rpt-link"
                    :to="`/dashboard/user/${order.user_id}`"
                    :title="order.username"
                    >{{ order.company }}</router-link
                  >
                </td>
                <td>
                  <span :class="['rpt-status', `rpt-status--${order.status_code}`]">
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
                <td v-if="isAdmin" class="px-1">
                  <v-menu offset-y bottom left>
                    <template v-slot:activator="{ on, attrs }">
                      <v-btn icon small v-bind="attrs" v-on="on">
                        <v-icon>mdi-dots-vertical</v-icon>
                      </v-btn>
                    </template>
                    <v-list nav dense>
                      <v-list-item
                        v-if="order.status_code == 2"
                        @click="updateMyOrderStatus(order.id, 7)"
                      >
                        <v-list-item-icon>
                          <v-icon>mdi-pause-circle-outline</v-icon>
                        </v-list-item-icon>
                        <v-list-item-title>Приостановить</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        v-if="order.status_code == 7"
                        @click="updateMyOrderStatus(order.id, 2)"
                      >
                        <v-list-item-icon>
                          <v-icon>mdi-play-circle-outline</v-icon>
                        </v-list-item-icon>
                        <v-list-item-title>Открыть</v-list-item-title>
                      </v-list-item>
                      <v-list-item
                        :disabled="order.status_code == 3"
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
                <td :colspan="isAdmin ? 8 : 6" class="rpt-empty">
                  <v-icon large color="grey lighten-1">{{ empty.icon }}</v-icon>
                  <div class="rpt-empty__title">{{ empty.title }}</div>
                  <div v-if="empty.hint" class="rpt-empty__hint">
                    {{ empty.hint }}
                  </div>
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
          «{{ toDelete.title }}» будет удалена. Это действие нельзя отменить.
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
import { mapState, mapActions } from "vuex";

export default {
  props: ["status"],
  data: () => ({
    type: 1,
    tab: "active",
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
  mounted() {
    this.getAllOrderList();
  },
  beforeDestroy() {
    clearTimeout(this.searchTimer);
  },
  computed: {
    ...mapState("order", ["order_list"]),
    ...mapState("user", ["user", "isAuth"]),
    isAdmin() {
      return this.user && this.user.role === "ADMIN";
    },
    counts() {
      return this.order_list.counts || {};
    },
    pageCount() {
      return Math.ceil((this.order_list.count || 0) / this.limit);
    },
    kpis() {
      const s = this.order_list.summary || {};
      return [
        { label: "Заявок", value: this.formatInt(this.order_list.count) },
        { label: "Объём, сом", value: this.validPrice(s.volume) },
        { label: "Участников", value: this.formatInt(s.members) },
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
      if (this.tab === "processing") {
        return {
          icon: "mdi-check-all",
          title: "Нет заявок на обработке",
          hint: "Новые заявки появятся здесь, пока их не проверит администратор",
        };
      }
      if (this.tab === "active") {
        return {
          icon: "mdi-clock-outline",
          title: "Сейчас нет заявок в торговой сессии",
          hint: "Здесь показываются заявки, по которым торги идут прямо сейчас",
        };
      }
      return { icon: "mdi-file-document-outline", title: "Заявок нет" };
    },
  },
  methods: {
    ...mapActions("order", [
      "ALL_ORDER_LIST",
      "DELETE_ORDER",
      "UPDATE_ORDER_STATUS",
    ]),
    validPrice(number) {
      return new Intl.NumberFormat("ru", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(number) || 0);
    },
    formatAmount(number) {
      return new Intl.NumberFormat("ru", {
        maximumFractionDigits: 2,
      }).format(Number(number) || 0);
    },
    formatInt(number) {
      return new Intl.NumberFormat("ru").format(Number(number) || 0);
    },
    getAllOrderList() {
      this.ALL_ORDER_LIST({
        page: this.page,
        limit: this.limit,
        type: this.type,
        tab: this.tab,
        search: (this.search || "").trim(),
      });
    },
    // При смене фильтра возвращаемся на первую страницу
    reload() {
      if (this.page !== 1) this.page = 1; // watcher page сам загрузит список
      else this.getAllOrderList();
    },
    async updateMyOrderStatus(order_id, status) {
      await this.UPDATE_ORDER_STATUS({ order_id, status, isAuth: this.isAuth });
      await this.getAllOrderList();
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
      await this.getAllOrderList();
    },
  },
  watch: {
    page() {
      this.getAllOrderList();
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
