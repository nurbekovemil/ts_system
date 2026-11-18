<template>
  <div>
    <!-- Админ: заявка ждёт проверки -->
    <div
      v-if="user.role == 'ADMIN' && order_view.status === 1"
      class="order-banner order-banner--warn"
    >
      <v-icon color="amber darken-3">mdi-alert-circle-outline</v-icon>
      <span class="order-banner__text">Заявка ждёт проверки администратора</span>
      <v-spacer />
      <v-btn
        outlined
        color="orange darken-2"
        class="rpt-btn"
        height="40"
        @click="confirmOrReject(order_view.id, 4)"
      >
        <v-icon left>mdi-close</v-icon>
        Отклонить
      </v-btn>
      <v-btn
        color="#78C3CC"
        dark
        elevation="0"
        class="rpt-btn"
        height="40"
        @click="confirmOrReject(order_view.id, 2)"
      >
        <v-icon left>mdi-check</v-icon>
        Принять
      </v-btn>
    </div>

    <!-- Пользователь: заявка отклонена -->
    <div
      v-if="user.role === 'USER' && order_view.status === 4"
      class="order-banner order-banner--danger"
    >
      <v-icon color="red darken-1">mdi-close-circle-outline</v-icon>
      <span class="order-banner__text">Заявка отклонена администратором</span>
      <v-spacer />
      <v-btn
        color="orange darken-1"
        dark
        elevation="0"
        class="rpt-btn"
        height="40"
        @click="confirmOrReject(order_view.id, 1)"
      >
        Повторно отправить
      </v-btn>
    </div>

    <!-- Покупатель: предложение / покупка -->
    <div
      v-if="user.role != 'ADMIN' && !order_view.own && order_view.status == 2 && order_view.auction"
      class="d-flex"
    >
      <v-btn
        color="#78C3CC"
        dark
        elevation="0"
        class="rpt-btn"
        height="40"
        @click="openIsAddOfferDialog"
      >
        {{ order_view.is_auction ? "Предложить цену" : "Купить" }}
      </v-btn>
    </div>
  </div>
</template>

<script>
import { mapActions, mapState, mapMutations } from "vuex";

export default {
  computed: {
    ...mapState("user", ["user", "isAuth"]),
    ...mapState("order", ["order_view"]),
  },
  methods: {
    ...mapMutations("deal", ["SET_IS_ADD_DEAL_DIALOG"]),
    ...mapActions("order", ["UPDATE_ORDER_STATUS"]),
    openIsAddOfferDialog() {
      this.isAuth ? this.SET_IS_ADD_DEAL_DIALOG() : this.$router.push("/login");
    },
    confirmOrReject(order_id, status) {
      this.UPDATE_ORDER_STATUS({ order_id, status, isAuth: this.isAuth });
    },
  },
};
</script>

<style>
.order-banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
}
.order-banner__text {
  font-size: 14px;
  font-weight: 500;
}
.order-banner--warn {
  background: #fdf1dc;
  color: #8a5a00;
}
.order-banner--danger {
  background: #fdeaea;
  color: #9b2c2c;
}
</style>
