<template>
  <div>
    <report-toolbar
      :date-from.sync="date_from"
      :date-to.sync="date_to"
      :period="period"
      :periods="periods"
      :kpis="kpis"
      @update:period="onPeriodChange"
      @apply="fetchReport"
      @print="printReport('commission_report')"
    />

    <v-card class="rpt-card" outlined>
      <div id="commission_report">
        <div class="print-logo">
          <table class="tg" style="width: 100%">
            <thead>
              <tr>
                <th style="width: 10%">
                  <img
                    width="100px"
                    alt="logo"
                    src="../../../assets/logo.png"
                  />
                </th>
                <th class="tg-baqh" colspan="3">
                  <div style="font-weight: normal">
                    <div>
                      <i>Кыргызская Фондовая Биржа</i>
                    </div>
                    <div>
                      <i>Кыргыз Фондулук Биржасы</i>
                    </div>
                    <div><i>Kyrgyz Stock Exchange</i></div>
                  </div>
                  <hr style="margin-bottom: 10px; margin-top: 10px" />
                  <h1>Отчет по структуре комиссионного сбора</h1>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="tg-0lax" colspan="4" style="border: none">
                  Период с: {{ formatDate(date_from) }} по:
                  {{ formatDate(date_to) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <v-simple-table class="table rpt-table">
          <template v-slot:default>
            <thead>
              <tr class="brdr">
                <th class="text-left">Участник торгов</th>
                <th class="text-right" width="14%">Число сделок</th>
                <th class="text-right" width="20%">Объём сделок, сом</th>
                <th class="text-right" width="20%">Комисс. сбор, сом</th>
                <th class="text-right" width="12%">Доля сбора</th>
              </tr>
            </thead>
            <tbody v-if="commission_reports.length > 0">
              <tr
                v-for="report in commission_reports"
                :key="report.id || report.username"
                class="brdr"
              >
                <td>{{ report.username }}</td>
                <td class="text-right num">
                  {{ formatInt(report.deal_count) }}
                </td>
                <td class="text-right num">{{ validPrice(report.costs) }}</td>
                <td class="text-right num">
                  {{ validPrice(report.precent) }}
                </td>
                <td class="text-right num text--secondary">
                  {{ share(report.precent) }}
                </td>
              </tr>
              <tr class="brdr rpt-total">
                <td>
                  Итого за период
                  <span class="rpt-total__hint"
                    >(каждая сделка учтена один раз)</span
                  >
                </td>
                <td class="text-right num">
                  {{ formatInt(summary.deals) }}
                </td>
                <td class="text-right num">
                  {{ validPrice(summary.volume) }}
                </td>
                <td class="text-right num">
                  {{ validPrice(summary.commission) }}
                </td>
                <td class="text-right num">100%</td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td colspan="5" class="text-center py-4 text--disabled">
                  За выбранный период сделок нет
                </td>
              </tr>
            </tbody>
          </template>
        </v-simple-table>
      </div>
    </v-card>
  </div>
</template>

<script>
import { mapActions, mapState } from "vuex";
import reportMixin from "./reportMixin";
import ReportToolbar from "./ReportToolbar.vue";

export default {
  mixins: [reportMixin],
  components: { ReportToolbar },
  methods: {
    ...mapActions("report", ["GET_COMMISSION_REPORT"]),
    fetchReport() {
      this.GET_COMMISSION_REPORT({
        date_from: this.date_from,
        date_to: this.date_to,
      });
    },
    share(value) {
      const total = this.summary.commission;
      if (!total) return "—";
      return `${((Number(value) / total) * 100).toFixed(1).replace(".", ",")}%`;
    },
  },
  computed: {
    ...mapState("report", ["commission_reports"]),
    summary() {
      const rows = this.commission_reports || [];
      const first = rows[0] || {};
      return {
        volume: Number(first.total_volume) || 0,
        deals: Number(first.total_deals) || 0,
        commission: this.sumBy(rows, "precent"),
        members: rows.length,
      };
    },
    kpis() {
      const s = this.summary;
      return [
        { label: "Объём сделок, сом", value: this.validPrice(s.volume) },
        {
          label: "Комиссионный сбор, сом",
          value: this.validPrice(s.commission),
          hint: "с продавца и покупателя",
        },
        { label: "Сделок", value: this.formatInt(s.deals) },
        { label: "Участников", value: this.formatInt(s.members) },
      ];
    },
  },
};
</script>
