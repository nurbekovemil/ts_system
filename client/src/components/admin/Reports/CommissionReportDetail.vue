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
      @print="printReport('commission_report_detail')"
    />

    <v-card class="rpt-card" outlined>
      <div id="commission_report_detail">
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
                  <h1>Отчет по комиссионным сборам</h1>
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
                <th class="text-left" width="11%">Дата</th>
                <th class="text-left" width="10%">№ сделки</th>
                <th class="text-left" width="11%">Роль</th>
                <th class="text-left">Товар</th>
                <th class="text-right" width="12%">Цена, сом</th>
                <th class="text-right" width="17%">Объём сделки, сом</th>
                <th class="text-right" width="14%">Комисс. сбор, сом</th>
              </tr>
            </thead>

            <template v-if="sortedCommissionReports.length > 0">
              <tbody
                v-for="report in sortedCommissionReports"
                :key="report.id"
              >
                <tr class="brdr rpt-group">
                  <td colspan="7">
                    <b>{{ report.username }}</b>
                    <span class="rpt-group__count">
                      · {{ report.deals.length }}
                      {{ dealsWord(report.deals.length) }}
                    </span>
                  </td>
                </tr>
                <tr
                  class="brdr"
                  v-for="(subrep, index) in report.deals"
                  :key="subrep.id + '' + index"
                >
                  <td>{{ subrep.created_at }}</td>
                  <td>
                    <span v-if="subrep.deal_number"
                      >ТС-{{ subrep.deal_number }}</span
                    >
                    <span v-else class="text--disabled">—</span>
                  </td>
                  <td>
                    <span
                      :class="[
                        'rpt-role',
                        subrep.role === 'seller'
                          ? 'rpt-role--seller'
                          : 'rpt-role--buyer',
                      ]"
                    >
                      {{ subrep.role === "seller" ? "Продавец" : "Покупатель" }}
                    </span>
                  </td>
                  <td>{{ subrep.title }}</td>
                  <td class="text-right num">{{ validPrice(subrep.price) }}</td>
                  <td class="text-right num">{{ validPrice(subrep.cost) }}</td>
                  <td class="text-right num">
                    {{ validPrice(subrep.commission_report) }}
                  </td>
                </tr>
                <tr class="brdr rpt-subtotal">
                  <td colspan="5" class="text--secondary">
                    Итого по участнику
                  </td>
                  <td class="text-right num">
                    {{ validPrice(sumBy(report.deals, "cost")) }}
                  </td>
                  <td class="text-right num">
                    {{ validPrice(sumBy(report.deals, "commission_report")) }}
                  </td>
                </tr>
              </tbody>
              <tbody>
                <tr class="brdr rpt-total">
                  <td colspan="5">
                    Итого за период
                    <span class="rpt-total__hint"
                      >(каждая сделка учтена один раз)</span
                    >
                  </td>
                  <td class="text-right num">
                    {{ validPrice(summary.volume) }}
                  </td>
                  <td class="text-right num">
                    {{ validPrice(summary.commission) }}
                  </td>
                </tr>
              </tbody>
            </template>
            <tbody v-else>
              <tr>
                <td colspan="7" class="text-center py-4 text--disabled">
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
    ...mapActions("report", ["GET_COMMISSION_REPORT_DETAIL"]),
    fetchReport() {
      this.GET_COMMISSION_REPORT_DETAIL({
        date_from: this.date_from,
        date_to: this.date_to,
      });
    },
  },
  computed: {
    ...mapState("report", ["commission_reports_detail"]),
    sortedCommissionReports() {
      const toDate = (s) => new Date(s.split(".").reverse().join("-"));
      return (this.commission_reports_detail || []).map((report) => ({
        ...report,
        deals: [...(report.deals || [])].sort(
          (a, b) => toDate(b.created_at) - toDate(a.created_at)
        ),
      }));
    },
    summary() {
      const uniqueDeals = new Map();
      let commission = 0;
      this.sortedCommissionReports.forEach((r) => {
        r.deals.forEach((d) => {
          uniqueDeals.set(d.deal_id || d.id, Number(d.cost) || 0);
          commission += Number(d.commission_report) || 0;
        });
      });
      let volume = 0;
      uniqueDeals.forEach((cost) => (volume += cost));
      return {
        volume,
        commission,
        deals: uniqueDeals.size,
        members: this.sortedCommissionReports.length,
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
