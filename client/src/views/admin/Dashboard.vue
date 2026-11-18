<template>
  <v-row>
    <template v-if="user.role == 'ADMIN'">
      <v-col cols="12" md="12">
        <overview />
      </v-col>
    </template>
    <template v-if="user.role == 'USER'">
      <v-col cols="12" md="6">
        <processing-offers />
      </v-col>
    </template>
  </v-row>
</template>
<script>
import Overview from "../../components/admin/Dashboard/Overview.vue";
import ProcessingOffers from "../../components/admin/Dashboard/ProcessingOffers.vue";
import { mapState } from "vuex";
export default {
  components: {
    Overview,
    ProcessingOffers,
  },
  computed: {
    ...mapState("user", ["user"]),
  },
};
</script>
<style>
</style>