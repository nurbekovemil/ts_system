<template>
  <v-card flat outlined>
    <v-tabs v-model="tab" class="reports-tabs">
      <v-tab>Сделки</v-tab>
      <v-tab>Отчет по структуре комисс</v-tab>
      <v-tab>Отчет по комисс. по сборам</v-tab>
    </v-tabs>
    <v-divider />
    <v-tabs-items v-model="tab">
      <v-tab-item class="reports-pane">
        <deal-reports />
      </v-tab-item>
      <v-tab-item class="reports-pane">
        <commission-report />
      </v-tab-item>
      <v-tab-item class="reports-pane">
        <commission-report-detail />
      </v-tab-item>
    </v-tabs-items>
  </v-card>
</template>

<script>
import CommissionReport from "../../components/admin/Reports/CommissionReport.vue";
import CommissionReportDetail from "../../components/admin/Reports/CommissionReportDetail.vue";
import DealReports from "../../components/admin/Reports/DealReports.vue";
export default {
  data: () => ({
    tab: 0,
  }),
  components: { DealReports, CommissionReport, CommissionReportDetail },
};
</script>

<style src="../../assets/admin-ui.css"></style>
