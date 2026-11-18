<template>
  <v-card v-if="order" class="order-page" width="100%" elevation="0">
    <!-- Шапка: название, тип, статус -->
    <div class="order-head">
      <div class="order-head__title">
        <h2>{{ order.title }}</h2>
        <span class="order-chip">{{ order.order_type_title }}</span>
        <span
          v-if="order.status_title"
          :class="['rpt-status', `rpt-status--${order.status}`]"
          >{{ order.status_title }}</span
        >
        <span v-if="order.own" class="order-chip order-chip--own">Ваша заявка</span>
      </div>
      <div class="order-head__meta">
        <span v-if="order.id">№{{ order.id }} · </span>создана
        {{ formatDate(order.created_at) }}
        <template v-if="showSeller"> · {{ order.company }}</template>
      </div>
    </div>

    <!-- Модерация и действия -->
    <tools v-if="!$route.meta.hideOrderTools" class="mb-6" />

    <!-- Ключевые цифры -->
    <v-row class="rpt-kpis">
      <v-col cols="12" sm="4">
        <div class="rpt-kpi">
          <div class="rpt-kpi__label">Цена за {{ order.weight || "ед." }}</div>
          <div class="rpt-kpi__value">
            {{ money(order.price) }} {{ order.currency_symbol }}
          </div>
        </div>
      </v-col>
      <v-col cols="12" sm="4">
        <div class="rpt-kpi">
          <div class="rpt-kpi__label">Количество</div>
          <div class="rpt-kpi__value">
            {{ amount(order.amount) }} {{ order.weight }}
          </div>
        </div>
      </v-col>
      <v-col cols="12" sm="4">
        <div class="rpt-kpi">
          <div class="rpt-kpi__label">Стоимость</div>
          <div class="rpt-kpi__value">
            {{ money(order.cost) }} {{ order.currency_symbol }}
          </div>
        </div>
      </v-col>
    </v-row>

    <!-- Условия и фото -->
    <v-row class="order-info">
      <v-col cols="12" :md="order.status != 8 ? 7 : 12">
        <v-card outlined class="rpt-card order-box">
          <div class="order-box__title">Условия</div>
          <div class="order-kv">
            <div class="order-kv__k">Доставка</div>
            <div>{{ order.delivery || "—" }}</div>
            <div class="order-kv__k">Оплата</div>
            <div>{{ order.payment || "—" }}</div>
            <div class="order-kv__k">Тип аукциона</div>
            <div>
              {{ order.is_auction ? "Стандартный" : "Двойной встречный" }}
            </div>
            <div class="order-kv__k">Период торгов</div>
            <div>
              {{ formatDate(order.auction_date_start) }} —
              {{ formatDate(order.auction_date_end) }}
              <span v-if="!isWholeDay" class="text--secondary">
                · {{ shortTime(order.auction_time_start) }}–{{
                  shortTime(order.auction_time_end)
                }}</span
              >
              <span
                v-if="order.auction"
                class="rpt-status rpt-status--2 ml-2"
                >Идут торги</span
              >
            </div>
          </div>
        </v-card>
      </v-col>
      <v-col v-if="order.status != 8" cols="12" md="5">
        <v-card outlined class="rpt-card order-box">
          <div class="order-box__title">Фото</div>
          <v-carousel
            v-if="images.length"
            cycle
            data-fancybox
            show-arrows-on-hover
            hide-delimiters
            height="220"
          >
            <v-carousel-item
              v-for="(img, i) in images"
              :key="i"
              :src="`${url_api}/${img.path}`"
            />
          </v-carousel>
          <div v-else class="order-noimg">
            <v-icon color="grey lighten-1">mdi-image-off-outline</v-icon>
            Фото не добавлены
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-row class="mt-2">
      <v-col v-if="order.status != 8">
        <v-tabs v-model="tab" class="order-tabs">
          <v-tab v-for="item in itemsTab" :key="item">
            {{ item }}
          </v-tab>
        </v-tabs>
        <v-tabs-items v-model="tab">
          <v-container>
            <v-tab-item>
              <v-row>
                <offer-history />
              </v-row>
            </v-tab-item>

            <v-tab-item>
              <v-row>
                <v-col>
                  <p>
                    {{ order.description }}
                  </p>
                </v-col>
              </v-row>
            </v-tab-item>

            <v-tab-item>
              <v-row>
                <v-col md="12">
                  <v-simple-table class="rt">
                    <tbody>
                      <tr>
                        <td>Категория</td>
                        <td>{{ order.category }}</td>
                      </tr>
                      <tr>
                        <td>НДС</td>
                        <td>{{ order.nds }} %</td>
                      </tr>
                      <!-- <tr>
                      <td>ГОСТ</td>
                      <td>{{ order.gost }}</td>
                    </tr> -->
                      <tr>
                        <td>Условия оплаты</td>
                        <td>{{ order.warranty }}</td>
                      </tr>

                      <tr>
                        <td>Особые условия</td>
                        <td>{{ order.special_conditions }}</td>
                      </tr>

                      <tr>
                        <td>Страна</td>
                        <td>{{ order.country }}</td>
                      </tr>

                      <tr>
                        <td>Местонахождение товара</td>
                        <td>{{ order.product_location }}</td>
                      </tr>
                      <tr>
                        <td>КОД ТН ВЭД</td>
                        <td>{{ order.code_tnved }}</td>
                      </tr>
                      <tr>
                        <td>ЛОТ</td>
                        <td>{{ order.lot }}</td>
                      </tr>
                      <tr>
                        <td>Маркировка товара</td>
                        <td>{{ order.marking }}</td>
                      </tr>
                      <tr>
                        <td>Срок оплаты</td>
                        <td>{{ order.payment_date }}</td>
                      </tr>
                      <tr>
                        <td>Срок поставки</td>
                        <td>{{ order.delivery_date }}</td>
                      </tr>
                      <tr>
                        <td>Качественные показатели товара</td>
                        <td>{{ order.quality }}</td>
                      </tr>
                      <tr v-if="order.certificate">
                        <td>Сертификат</td>
                        <td>
                          <template v-for="(cert, i) in order.certificate">
                            <a
                              v-if="cert != null"
                              :href="`${url_api}/${cert.path}`"
                              :key="i"
                              target="_blank"
                              >[Посмотреть]</a
                            >
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </v-simple-table>
                </v-col>
              </v-row>
            </v-tab-item>
          </v-container>
        </v-tabs-items>
      </v-col>
    </v-row>
    <offer style="margin-top: 30px" />
  </v-card>
</template>

<script>
import OfferHistory from "../Deals/OfferHistory.vue";
import Offer from "./Offer.vue";
import Tools from "./Tools.vue";
import { mapState } from "vuex";
export default {
  props: ["order"],
  data: () => ({
    url_api: process.env.VUE_APP_BACK_API,
    tab: null,
    itemsTab: [
      "История предложений",
      "Описание товара",
      "Подробная информация о товаре",
    ],
  }),
  computed: {
    ...mapState("user", ["user"]),
    breakpoint() {
      return this.$vuetify.breakpoint.name;
    },
    // Продавца показываем только администратору и владельцу заявки
    showSeller() {
      const isAdmin = this.user && this.user.role === "ADMIN";
      return !!this.order.company && (isAdmin || this.order.own);
    },
    images() {
      return (this.order.images || []).filter((img) => img && img.path);
    },
    isWholeDay() {
      const s = this.shortTime(this.order.auction_time_start);
      const e = this.shortTime(this.order.auction_time_end);
      return !s || !e || (s === "00:00" && e >= "23:59");
    },
  },
  methods: {
    money(v) {
      return new Intl.NumberFormat("ru", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(v) || 0);
    },
    amount(v) {
      return new Intl.NumberFormat("ru", { maximumFractionDigits: 2 }).format(
        Number(v) || 0
      );
    },
    formatDate(v) {
      if (!v) return "—";
      const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
    },
    shortTime(v) {
      return v ? String(v).slice(0, 5) : "";
    },
  },
  components: { Tools, Offer, OfferHistory },
};
</script>

<style src="../../../assets/admin-ui.css"></style>
<style>
div[class="v-slide-group__prev v-slide-group__prev--disabled"] {
  display: none !important;
}
.order-page {
  padding: 8px 4px;
}
.order-head {
  margin-bottom: 20px;
}
.order-head__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.order-head__title h2 {
  font-size: 22px;
  font-weight: 500;
  margin: 0;
}
.order-head__meta {
  margin-top: 4px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.55);
}
.order-chip {
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 10px;
  background: #f1f3f4;
  color: rgba(0, 0, 0, 0.65);
}
.order-chip--own {
  background: #e0f5f7;
  color: #1f7a85;
}
.order-box {
  padding: 16px 20px;
  height: 100%;
}
.order-box__title {
  font-weight: 500;
  font-size: 15px;
  margin-bottom: 10px;
}
.order-kv {
  display: grid;
  grid-template-columns: minmax(120px, 35%) 1fr;
  font-size: 14px;
}
.order-kv > div {
  padding: 9px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.07);
}
.order-kv > div:nth-last-child(-n + 2) {
  border-bottom: none;
}
.order-kv__k {
  color: rgba(0, 0, 0, 0.55);
}
.order-noimg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 120px;
  border: 1px dashed rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
}
.order-tabs .v-tab {
  text-transform: none;
  letter-spacing: 0.2px;
  font-size: 14px;
}
</style>