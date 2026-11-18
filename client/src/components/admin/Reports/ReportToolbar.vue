<template>
  <div class="rpt-toolbar">
    <v-row class="rpt-filters" align="center">
      <v-col cols="12" sm="6" md="2">
        <v-text-field
          :value="dateFrom"
          @input="$emit('update:dateFrom', $event)"
          label="Период с"
          type="date"
          outlined
          dense
          hide-details
        ></v-text-field>
      </v-col>
      <v-col cols="12" sm="6" md="2">
        <v-text-field
          :value="dateTo"
          @input="$emit('update:dateTo', $event)"
          label="По"
          type="date"
          outlined
          dense
          hide-details
        ></v-text-field>
      </v-col>
      <v-col cols="12" md="8" class="d-flex align-center flex-wrap">
        <v-btn
          elevation="0"
          color="#78C3CC"
          class="rpt-btn mr-4"
          dark
          height="40"
          @click="$emit('apply')"
        >
          <v-icon left>mdi-filter</v-icon>
          Применить</v-btn
        >
        <v-chip-group
          :value="period"
          mandatory
          active-class="rpt-chip--active"
          @change="$emit('update:period', $event)"
        >
          <v-chip
            v-for="p in periods"
            :key="p.value"
            :value="p.value"
            small
            outlined
          >
            {{ p.label }}
          </v-chip>
        </v-chip-group>
        <v-spacer />
        <v-btn
          elevation="0"
          color="#78C3CC"
          class="rpt-btn"
          outlined
          height="40"
          @click="$emit('print')"
        >
          <v-icon left>mdi-printer</v-icon>
          Печать</v-btn
        >
      </v-col>
    </v-row>

    <v-row v-if="$slots.extra" class="rpt-filters" align="center">
      <slot name="extra" />
    </v-row>

    <v-row v-if="kpis && kpis.length" class="rpt-kpis">
      <v-col v-for="k in kpis" :key="k.label" cols="6" md="3">
        <div class="rpt-kpi">
          <div class="rpt-kpi__label">{{ k.label }}</div>
          <div class="rpt-kpi__value">{{ k.value }}</div>
          <div v-if="k.hint" class="rpt-kpi__hint">{{ k.hint }}</div>
        </div>
      </v-col>
    </v-row>
  </div>
</template>

<script>
export default {
  props: {
    dateFrom: { type: String, default: "" },
    dateTo: { type: String, default: "" },
    period: { type: String, default: "month" },
    periods: { type: Array, required: true },
    kpis: { type: Array, default: () => [] },
  },
};
</script>
