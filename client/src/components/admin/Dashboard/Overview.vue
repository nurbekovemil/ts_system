<template>
  <div class="dash">
    <v-row class="rpt-kpis">
      <v-col v-for="k in kpis" :key="k.label" cols="12" sm="6" md="3">
        <router-link :to="k.to" class="dash-kpi-link">
          <div class="rpt-kpi dash-kpi">
            <div class="rpt-kpi__label">
              <v-icon small class="mr-1">{{ k.icon }}</v-icon>{{ k.label }}
            </div>
            <div class="rpt-kpi__value dash-kpi__value">
              <template v-if="ready">{{ k.value }}</template>
              <v-skeleton-loader v-else type="text" width="60" />
            </div>
            <div class="rpt-kpi__hint dash-kpi__hint">
              <span v-if="k.trend" :class="k.trend.cls">{{ k.trend.text }}</span>
              {{ k.hint }}
            </div>
          </div>
        </router-link>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" md="8">
        <v-card outlined class="rpt-card dash-box">
          <div class="dash-box__head">
            <span>Объём сделок по месяцам</span>
            <span class="dash-box__sub">12 месяцев, млн сом</span>
          </div>
          <div class="dash-chart">
            <div
              v-for="m in monthly"
              :key="m.month"
              class="dash-chart__col"
              :title="`${monthLabel(m.month, true)}: ${validPrice(m.volume)} сом, сделок: ${m.deals}`"
            >
              <div class="dash-chart__value">
                {{ m.volume ? millions(m.volume) : "" }}
              </div>
              <div
                class="dash-chart__bar"
                :class="{ 'dash-chart__bar--empty': !m.volume }"
                :style="{ height: barHeight(m.volume) }"
              ></div>
              <div class="dash-chart__label">{{ monthLabel(m.month) }}</div>
            </div>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" md="4">
        <v-card outlined class="rpt-card dash-box">
          <div class="dash-box__head"><span>Требует внимания</span></div>
          <router-link
            v-for="a in attention"
            :key="a.label"
            :to="a.to"
            class="dash-att"
          >
            <span>{{ a.label }}</span>
            <span :class="['dash-pill', a.count ? a.cls : 'dash-pill--zero']">{{
              a.count
            }}</span>
          </router-link>
        </v-card>
      </v-col>
    </v-row>

    <v-card outlined class="rpt-card dash-box mt-6">
      <div class="dash-box__head">
        <span>Последние сделки</span>
        <router-link to="/dashboard/deals" class="rpt-link dash-box__more"
          >Все сделки →</router-link
        >
      </div>
      <v-simple-table class="rpt-table">
        <template v-slot:default>
          <thead>
            <tr>
              <th class="text-left" width="8%">№</th>
              <th class="text-left" width="11%">Дата</th>
              <th class="text-left">Товар</th>
              <th class="text-left" width="18%">Продавец</th>
              <th class="text-left" width="20%">Покупатель</th>
              <th class="text-left" width="14%">Статус</th>
              <th class="text-right" width="14%">Сумма, сом</th>
            </tr>
          </thead>
          <tbody v-if="recent.length">
            <tr v-for="d in recent" :key="d.id">
              <td>
                <router-link :to="`/dashboard/deal/${d.id}`" class="rpt-link">{{
                  d.id
                }}</router-link>
              </td>
              <td>{{ d.created_at }}</td>
              <td>{{ d.title }}</td>
              <td>{{ d.seller }}</td>
              <td>{{ d.buyer }}</td>
              <td>
                <span :class="['rpt-status', `dash-deal-status--${d.status_code}`]">{{
                  d.status
                }}</span>
              </td>
              <td class="text-right num">{{ validPrice(d.cost) }}</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="7" class="rpt-empty">
                <div class="rpt-empty__title">
                  {{ ready ? "Сделок пока нет" : "Загрузка…" }}
                </div>
              </td>
            </tr>
          </tbody>
        </template>
      </v-simple-table>
    </v-card>
  </div>
</template>

<script>
import { mapState, mapActions } from "vuex";

const MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const MONTHS_FULL = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];

export default {
  computed: {
    ...mapState("dashboard", ["overview"]),
    ready() {
      return !!this.overview;
    },
    ov() {
      return (
        this.overview || {
          members: 0,
          orders: {},
          deals: {},
          volume: {},
          monthly: [],
          recent: [],
        }
      );
    },
    monthly() {
      return this.ov.monthly || [];
    },
    recent() {
      return this.ov.recent || [];
    },
    maxVolume() {
      return Math.max(1, ...this.monthly.map((m) => m.volume));
    },
    volumeTrend() {
      const { month = 0, prev_month = 0 } = this.ov.volume || {};
      if (!prev_month) return null;
      const pct = Math.round(((month - prev_month) / prev_month) * 100);
      return {
        text: `${pct > 0 ? "+" : ""}${pct}%`,
        cls: pct >= 0 ? "dash-up" : "dash-down",
      };
    },
    kpis() {
      const o = this.ov;
      return [
        {
          label: "Участники торгов",
          icon: "mdi-account-group-outline",
          value: this.formatInt(o.members),
          hint: "",
          to: "/dashboard/users",
        },
        {
          label: "Активные заявки",
          icon: "mdi-file-document-outline",
          value: this.formatInt(o.orders.active),
          hint: `${this.formatInt(o.orders.suspended)} приостановлено`,
          to: "/dashboard/all-orders",
        },
        {
          label: "Сделки на исполнении",
          icon: "mdi-handshake-outline",
          value: this.formatInt(o.deals.in_execution),
          hint: "",
          to: "/dashboard/deals",
        },
        {
          label: "Объём за месяц, сом",
          icon: "mdi-cash-multiple",
          value: this.compactMoney((o.volume || {}).month),
          trend: this.volumeTrend,
          hint: this.volumeTrend ? "к прошлому месяцу" : "",
          to: "/dashboard/reports",
        },
      ];
    },
    attention() {
      const o = this.ov;
      return [
        {
          label: "Сделки ждут ответа («Отправлен»)",
          count: o.deals.sent || 0,
          cls: "dash-pill--warn",
          to: "/dashboard/deals",
        },
        {
          label: "Сделки на исполнении",
          count: o.deals.in_execution || 0,
          cls: "dash-pill--info",
          to: "/dashboard/deals",
        },
        {
          label: "Заявки на модерации",
          count: o.orders.moderation || 0,
          cls: "dash-pill--warn",
          to: "/dashboard/all-orders",
        },
        {
          label: "Сделки без номера ТС",
          count: o.deals.without_number || 0,
          cls: "dash-pill--warn",
          to: "/dashboard/deals",
        },
      ];
    },
  },
  methods: {
    ...mapActions("dashboard", ["GET_OVERVIEW"]),
    validPrice(number) {
      return new Intl.NumberFormat("ru", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(number) || 0);
    },
    formatInt(number) {
      return new Intl.NumberFormat("ru").format(Number(number) || 0);
    },
    millions(v) {
      return new Intl.NumberFormat("ru", { maximumFractionDigits: 1 }).format(
        (Number(v) || 0) / 1e6
      );
    },
    compactMoney(v) {
      const n = Number(v) || 0;
      if (n >= 1e6) return `${this.millions(n)} млн`;
      return this.formatInt(n);
    },
    monthLabel(ym, full = false) {
      const [y, m] = ym.split("-").map(Number);
      return full ? `${MONTHS_FULL[m - 1]} ${y}` : MONTHS[m - 1];
    },
    barHeight(v) {
      if (!v) return "2px";
      return `${Math.max(4, Math.round((v / this.maxVolume) * 100))}%`;
    },
  },
  mounted() {
    this.GET_OVERVIEW();
  },
};
</script>

<style src="../../../assets/admin-ui.css"></style>
<style>
.dash-kpi-link {
  text-decoration: none;
  color: inherit;
  display: block;
  height: 100%;
}
.dash-kpi {
  transition: background 0.15s;
}
.dash-kpi-link:hover .dash-kpi {
  background: #eaf4f5;
}
.dash-kpi__value {
  font-size: 26px !important;
  min-height: 36px;
}
.dash-kpi__hint {
  min-height: 16px;
}
.dash-up {
  color: #1e6b37;
  font-weight: 500;
}
.dash-down {
  color: #9b2c2c;
  font-weight: 500;
}
.dash-box {
  padding: 16px 20px;
  height: 100%;
}
.dash-box__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 500;
  font-size: 15px;
  margin-bottom: 12px;
}
.dash-box__sub {
  font-weight: 400;
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}
.dash-box__more {
  font-size: 13px;
}
.dash-chart {
  display: flex;
  align-items: stretch;
  gap: 8px;
  height: 200px;
}
.dash-chart__col {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  min-width: 0;
}
.dash-chart__value {
  font-size: 11px;
  color: rgba(0, 0, 0, 0.6);
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dash-chart__bar {
  width: 100%;
  max-width: 44px;
  background: #78c3cc;
  border-radius: 4px 4px 0 0;
}
.dash-chart__bar--empty {
  background: #e6eaeb;
}
.dash-chart__label {
  font-size: 11px;
  color: rgba(0, 0, 0, 0.5);
  margin-top: 6px;
}
.dash-att {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  color: rgba(0, 0, 0, 0.8) !important;
  text-decoration: none;
  font-size: 14px;
}
.dash-att:last-child {
  border-bottom: none;
}
.dash-att:hover span:first-child {
  color: #1f7a85;
}
.dash-pill {
  min-width: 28px;
  text-align: center;
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 10px;
}
.dash-pill--warn {
  background: #fdf1dc;
  color: #8a5a00;
}
.dash-pill--info {
  background: #e0f5f7;
  color: #1f7a85;
}
.dash-pill--zero {
  background: #f1f3f4;
  color: rgba(0, 0, 0, 0.4);
}
/* Статусы сделок */
.dash-deal-status--1 { background: #fdf1dc; color: #8a5a00; }
.dash-deal-status--2 { background: #e3f4e8; color: #1e6b37; }
.dash-deal-status--5 { background: #e0f5f7; color: #1f7a85; }
.dash-deal-status--6 { background: #e3f4e8; color: #1e6b37; }
</style>
