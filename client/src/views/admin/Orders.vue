<template lang="">
   <div>
      <!-- Продажа / покупка переключаются внутри списка -->
      <order-list />
      <add/>
      <edit/>
   </div>
</template>
<script>


import OrderList from "@/components/admin/Orders/List.vue";
import Add from '@/components/admin/Orders/Add.vue'
import Edit from '@/components/admin/Orders/Edit.vue'
export default {
   components: {
      OrderList,
      Add,
      Edit
   },

};
</script>
<style lang="">
</style>