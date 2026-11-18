<template>
  <div class="home">
    <!-- Большой баннер -->
    <v-img
      src="@/assets/stock-front.jpeg"
      class="home-hero white--text"
      gradient="to top right, rgba(25,40,72,.55), rgba(20,28,60,.8)"
      cover
    >
      <v-container class="home-hero__inner">
        <div class="home-hero__eyebrow">
          Товарно-сырьевой сектор Кыргызской фондовой биржи
        </div>
        <h1 class="home-hero__title">Развивайте свой бизнес с нами</h1>
        <p class="home-hero__subtitle">
          Находите новые сделки и надёжных партнёров на прозрачных биржевых
          торгах
        </p>
        <div class="home-hero__actions">
          <v-btn
            color="#78C3CC"
            dark
            elevation="0"
            height="48"
            class="home-btn"
            to="/catalog"
          >
            Каталог товаров
          </v-btn>
          <v-btn
            v-if="!isAuth"
            outlined
            dark
            height="48"
            class="home-btn"
            to="/registration"
          >
            Стать участником
          </v-btn>
          <v-btn
            v-else
            outlined
            dark
            height="48"
            class="home-btn"
            to="/dashboard"
          >
            Личный кабинет
          </v-btn>
        </div>
      </v-container>
    </v-img>

    <div class="home-body">
      <v-container>
        <!-- Немного информации -->
        <div class="home-stats">
          <div v-for="s in stats" :key="s.label" class="home-stat">
            <div class="home-stat__value">{{ s.value }}</div>
            <div class="home-stat__label">{{ s.label }}</div>
          </div>
        </div>

        <div v-if="activeOrders.length" class="home-section">
          <div class="home-section__head">
            <h2>Сейчас в торгах</h2>
            <router-link to="/catalog" class="home-link">Весь каталог →</router-link>
          </div>
          <div class="home-tape">
            <div class="home-tape__head">
              <span>Тип</span>
              <span>Товар</span>
              <span class="num">Цена</span>
              <span class="num">Количество</span>
              <span class="num">Торги до</span>
              <span></span>
            </div>
            <router-link
              v-for="o in activeOrders"
              :key="`${o.type}-${o.id}`"
              :to="`/order/${o.id}`"
              class="home-tape__row"
            >
              <span>
                <span
                  :class="[
                    'home-order__type',
                    o.type === 1 ? 'home-order__type--sell' : 'home-order__type--buy',
                  ]"
                  >{{ o.type === 1 ? "Продажа" : "Покупка" }}</span
                >
              </span>
              <span class="home-tape__title">{{ o.title }}</span>
              <span class="num home-tape__price">
                {{ money(o.price) }} {{ o.currency_symbol
                }}<template v-if="o.weight_title"> / {{ o.weight_title }}</template>
              </span>
              <span class="num">{{ amount(o.amount) }} {{ o.weight_title }}</span>
              <span class="num">
                {{ o.auction_date_end || "—" }}
                <span v-if="daysLeft(o.auction_date_end) !== null" class="home-tape__left">
                  · {{ daysLeftText(o.auction_date_end) }}
                </span>
              </span>
              <span class="home-tape__open">Открыть →</span>
            </router-link>
          </div>
        </div>

        <div
          v-if="currensies && currensies.Currency"
          class="home-rates"
        >
          <span class="home-rates__title"
            >Курсы НБКР на {{ currensies["@attributes"].Date }}:</span
          >
          <span v-for="(item, i) in currensies.Currency" :key="i">
            <b>{{ item["@attributes"].ISOCode }}</b> {{ item.Value }}
          </span>
        </div>

        <!-- Новости -->
        <div v-if="news.length" class="home-section">
          <div class="home-section__head">
            <h2>Новости</h2>
            <router-link to="/blogs" class="home-link">Все новости →</router-link>
          </div>
          <v-row>
            <v-col v-for="blog in news" :key="blog.id" cols="12" sm="6" md="3">
              <router-link :to="`/blogs/${blog.id}`" class="home-news">
                <div class="home-news__img">
                  <v-img
                    v-if="blog.images && blog.images[0] && !brokenImages[blog.id]"
                    :src="`${url_api}/${blog.images[0].path}`"
                    height="160"
                    cover
                    @error="$set(brokenImages, blog.id, true)"
                  />
                  <v-icon v-else large color="grey lighten-1"
                    >mdi-newspaper-variant-outline</v-icon
                  >
                </div>
                <div class="home-news__body">
                  <div class="home-news__date">{{ formatDate(blog.created_at) }}</div>
                  <div class="home-news__title">{{ blog.title }}</div>
                </div>
              </router-link>
            </v-col>
          </v-row>
        </div>
      </v-container>
    </div>
  </div>
</template>

<script>
import { mapActions, mapGetters, mapState } from "vuex";
import api from "@/store/api";

export default {
  data: () => ({
    url_api: process.env.VUE_APP_BACK_API,
    publicStats: null,
    brokenImages: {},
  }),
  computed: {
    ...mapState("user", ["isAuth"]),
    ...mapState("blog", ["blogs"]),
    ...mapState("exchangeRates", ["currensies"]),
    ...mapGetters("order", ["getOrderByType"]),
    stats() {
      const s = this.publicStats || {};
      const dash = this.publicStats ? null : "—";
      return [
        { label: "объём торгов за месяц, сом", value: dash || this.compact(s.volume_month) },
        { label: "сделок за месяц", value: dash || this.int(s.deals_month) },
        { label: "заявок в торгах сейчас", value: dash || this.int(s.orders_in_session) },
      ];
    },
    activeOrders() {
      const sell = (this.getOrderByType(1) || []).map((o) => ({ ...o, type: 1 }));
      const buy = (this.getOrderByType(2) || []).map((o) => ({ ...o, type: 2 }));
      return [...sell, ...buy].slice(0, 6);
    },
    news() {
      return (this.blogs || []).slice(0, 4);
    },
  },
  methods: {
    ...mapActions("exchangeRates", ["GET_CURRENT_EXCHANGE"]),
    ...mapActions("blog", ["GET_BLOG_LIST"]),
    ...mapActions("order", ["ALL_ORDER_LIST_HOME_PAGE"]),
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
    int(v) {
      return new Intl.NumberFormat("ru").format(Number(v) || 0);
    },
    compact(v) {
      const n = Number(v) || 0;
      if (n >= 1e6) {
        return `${new Intl.NumberFormat("ru", { maximumFractionDigits: 1 }).format(n / 1e6)} млн`;
      }
      return this.int(n);
    },
    // Сколько дней осталось до даты "ДД.ММ.ГГГГ" (включая сегодняшний)
    daysLeft(ddmmyyyy) {
      const m = String(ddmmyyyy || "").match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if (!m) return null;
      const end = new Date(+m[3], +m[2] - 1, +m[1]);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const days = Math.round((end - today) / 86400000);
      return days >= 0 ? days : null;
    },
    daysLeftText(ddmmyyyy) {
      const d = this.daysLeft(ddmmyyyy);
      if (d === 0) return "последний день";
      const m10 = d % 10;
      const m100 = d % 100;
      const word =
        m10 === 1 && m100 !== 11
          ? "день"
          : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)
          ? "дня"
          : "дней";
      return `${d} ${word}`;
    },
    formatDate(v) {
      const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? `${m[3]}.${m[2]}.${m[1]}` : v;
    },
    async loadStats() {
      try {
        const { data } = await api.getPublicStats();
        this.publicStats = data;
      } catch (e) {
        this.publicStats = null;
      }
    },
  },
  mounted() {
    this.GET_CURRENT_EXCHANGE();
    this.GET_BLOG_LIST();
    this.ALL_ORDER_LIST_HOME_PAGE({ type: 1, limit: 6 });
    this.ALL_ORDER_LIST_HOME_PAGE({ type: 2, limit: 6 });
    this.loadStats();
  },
};
</script>

<style scoped>
/* Фиксированная высота баннера (раньше было 450px) */
.home-hero {
  height: 600px;
  display: flex;
  align-items: center;
}
.home-hero__inner {
  padding-top: 12px;
  padding-bottom: 64px;
  text-align: center;
}
.home-hero__eyebrow {
  font-size: 14px;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  opacity: 0.85;
  margin-bottom: 8px;
}
.home-hero__title {
  font-size: 44px;
  line-height: 1.15;
  font-weight: 700;
  margin: 0 0 8px;
}
.home-hero__subtitle {
  font-size: 18px;
  opacity: 0.9;
  max-width: 720px;
  margin: 0 auto 20px;
}
.home-hero__actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}
.home-btn {
  min-width: 200px !important;
  text-transform: none;
  font-size: 16px !important;
  letter-spacing: 0.2px;
}
.home-body {
  background: #f5f6f7;
  padding-bottom: 64px;
}
.home-stats {
  position: relative;
  margin-top: -56px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(20, 40, 60, 0.08);
  overflow: hidden;
}
.home-stat {
  padding: 24px 20px;
  text-align: center;
  border-right: 1px solid #eef0f2;
}
.home-stat:last-child {
  border-right: none;
}
.home-stat__value {
  font-size: 30px;
  font-weight: 600;
  color: #1f7a85;
  font-variant-numeric: tabular-nums;
}
.home-stat__label {
  font-size: 13px;
  color: rgba(0, 0, 0, 0.55);
  margin-top: 4px;
}
.home-section {
  margin-top: 48px;
}
.home-section__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 16px;
}
.home-section__head h2 {
  font-size: 24px;
  font-weight: 600;
  color: #2b3a46;
  margin: 0;
}
.home-link {
  color: #1f7a85;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
}
.home-link:hover {
  text-decoration: underline;
}
/* Биржевая лента заявок */
.home-tape {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.home-tape__head,
.home-tape__row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) 180px 150px 200px 100px;
  gap: 16px;
  align-items: center;
  padding: 0 20px;
}
.home-tape__head {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.home-tape__row {
  min-height: 60px;
  background: #fff;
  border: 1px solid #e6eaec;
  border-radius: 10px;
  text-decoration: none;
  color: inherit;
  font-size: 15px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.home-tape__row:hover {
  border-color: #78c3cc;
  box-shadow: 0 4px 14px rgba(31, 122, 133, 0.1);
}
.home-tape .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.home-tape__title {
  font-weight: 500;
  color: #2b3a46;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.home-tape__price {
  font-weight: 600;
}
.home-tape__left {
  color: rgba(0, 0, 0, 0.45);
  font-size: 13px;
}
.home-tape__open {
  text-align: right;
  color: #1f7a85;
  font-size: 14px;
  font-weight: 500;
}
.home-order__type {
  display: inline-block;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
}
.home-order__type--sell {
  background: #e3f4e8;
  color: #1e6b37;
}
.home-order__type--buy {
  background: #fdf1dc;
  color: #8a5a00;
}
.home-rates {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.6);
}
.home-rates__title {
  color: rgba(0, 0, 0, 0.45);
}
.home-rates b {
  color: #1f7a85;
  font-weight: 600;
}
.home-news {
  display: block;
  height: 100%;
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
  border: 1px solid #e6eaec;
  transition: box-shadow 0.15s;
}
.home-news:hover {
  box-shadow: 0 6px 18px rgba(20, 40, 60, 0.1);
}
.home-news__img {
  height: 160px;
  background: #eef1f3;
  display: flex;
  align-items: center;
  justify-content: center;
}
.home-news__img .v-image {
  width: 100%;
}
.home-news__body {
  padding: 14px 16px 18px;
}
.home-news__date {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
  margin-bottom: 6px;
}
.home-news__title {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
  color: #2b3a46;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
@media (max-width: 960px) {
  /* Лента заявок: на узком экране строка превращается в компактную карточку */
  .home-tape__head {
    display: none;
  }
  .home-tape__row {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "type open"
      "title title"
      "price price"
      "amount date";
    gap: 4px 12px;
    padding: 14px 16px;
  }
  .home-tape__row > :nth-child(1) { grid-area: type; }
  .home-tape__row > :nth-child(2) { grid-area: title; }
  .home-tape__row > :nth-child(3) { grid-area: price; text-align: left; }
  .home-tape__row > :nth-child(4) { grid-area: amount; text-align: left; color: rgba(0, 0, 0, 0.55); font-size: 13px; }
  .home-tape__row > :nth-child(5) { grid-area: date; color: rgba(0, 0, 0, 0.55); font-size: 13px; }
  .home-tape__row > :nth-child(6) { grid-area: open; }
  .home-hero__title {
    font-size: 36px;
  }
  .home-hero__subtitle {
    font-size: 17px;
  }
  .home-stat {
    padding: 18px 10px;
  }
}
@media (max-width: 600px) {
  /* На телефоне кнопки встают друг под другом — даём баннеру расти */
  .home-hero {
    height: auto;
  }
  .home-hero__title {
    font-size: 28px;
  }
  .home-stat__value {
    font-size: 22px;
  }
}
</style>
