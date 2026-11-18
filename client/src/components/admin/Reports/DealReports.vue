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
      @print="printReport('reportList')"
    >
      <template #extra>
        <v-col cols="12" md="4">
          <v-text-field
            v-model="search_name"
            placeholder="Наименование участника"
            prepend-inner-icon="mdi-magnify"
            dense
            outlined
            clearable
            hide-details
            :disabled="!is_members"
            @keyup.enter="fetchReport"
          ></v-text-field>
        </v-col>
        <v-col cols="12" md="3" class="d-flex align-center">
          <v-checkbox
            class="mt-0 pt-0"
            hide-details
            v-model="is_members"
            label="Показать участников"
          ></v-checkbox>
        </v-col>
      </template>
    </report-toolbar>

    <v-card class="rpt-card" outlined>
      <div id="reportList">
        <v-simple-table class="table rpt-table">
          <template v-slot:default>
            <thead>
              <tr>
                <th class="text-left" width="7%">№ сделки</th>
                <th class="text-left" width="9%">Дата</th>
                <th class="text-left">Товар</th>
                <th class="text-left" width="9%">Код ТНВЭД</th>
                <template v-if="is_members">
                  <th class="text-left" width="13%">Продавец</th>
                  <th class="text-left" width="13%">Покупатель</th>
                </template>
                <th class="text-right" width="8%">Кол-во</th>
                <th class="text-left" width="5%">Ед.</th>
                <th class="text-right" width="9%">Цена, сом</th>
                <th class="text-right" width="12%">Сумма сделки, сом</th>
              </tr>
            </thead>
            <tbody v-if="deals.length > 0">
              <tr v-for="deal in deals" :key="deal.id">
                <td>{{ deal.id }}</td>
                <td>{{ deal.created_at }}</td>
                <td>{{ deal.prod_title }}</td>
                <td>{{ deal.code_tnved }}</td>
                <template v-if="is_members">
                  <td :class="isSearched(deal.user_from_name) && 'rpt-match'">
                    {{ deal.user_from_name }}
                  </td>
                  <td :class="isSearched(deal.user_to_name) && 'rpt-match'">
                    {{ deal.user_to_name }}
                  </td>
                </template>
                <td class="text-right num">{{ validPrice(deal.amount) }}</td>
                <td>{{ deal.prod_weight }}</td>
                <td class="text-right num">{{ validPrice(deal.price) }}</td>
                <td class="text-right num">{{ validPrice(deal.cost) }}</td>
              </tr>
              <tr class="rpt-total">
                <td :colspan="is_members ? 6 : 4">Итого за период</td>
                <td class="text-right num">
                  <template v-if="singleUnit">{{
                    validPrice(sumBy(deals, "amount"))
                  }}</template>
                </td>
                <td>{{ singleUnit || "" }}</td>
                <td></td>
                <td class="text-right num">
                  {{ validPrice(sumBy(deals, "cost")) }}
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td
                  :colspan="is_members ? 10 : 8"
                  class="text-center py-4 text--disabled"
                >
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
import { mapState, mapActions } from "vuex";
import reportMixin from "./reportMixin";
import ReportToolbar from "./ReportToolbar.vue";

export default {
  mixins: [reportMixin],
  components: { ReportToolbar },
  data: () => ({
    search_name: "",
    is_members: false,
  }),
  computed: {
    ...mapState("report", ["deals"]),
    // Количество суммируем, только если у всех сделок одна единица измерения
    singleUnit() {
      const units = new Set(this.deals.map((d) => d.prod_weight));
      return units.size === 1 ? [...units][0] : null;
    },
    kpis() {
      const volume = this.sumBy(this.deals, "cost");
      const count = this.deals.length;
      const members = new Set();
      this.deals.forEach((d) => {
        members.add(d.user_from_name);
        members.add(d.user_to_name);
      });
      return [
        { label: "Объём сделок, сом", value: this.validPrice(volume) },
        { label: "Сделок", value: this.formatInt(count) },
        {
          label: "Средняя сумма сделки, сом",
          value: this.validPrice(count ? volume / count : 0),
        },
        { label: "Участников", value: this.formatInt(members.size) },
      ];
    },
  },
  methods: {
    ...mapActions("report", ["GET_DEAL_REPORTS"]),
    fetchReport() {
      this.GET_DEAL_REPORTS({
        search_name: this.search_name || "",
        date_from: this.date_from,
        date_to: this.date_to,
        is_members: this.is_members,
      });
    },
    isSearched(name) {
      const q = (this.search_name || "").trim().toLowerCase();
      return q !== "" && (name || "").toLowerCase().includes(q);
    },
  },
};
</script>
