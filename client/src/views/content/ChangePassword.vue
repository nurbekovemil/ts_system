<template>
  <v-card
    class="mx-xs-5 mx-auto my-12 py-5 px-10"
    max-width="420"
    min-height="400"
    flat
    color="rgb(255, 255, 255)"
    @keyup.13="handleSubmit"
  >
    <div class="d-flex justify-center">
      <v-avatar size="100" tile>
        <v-icon size="100" color="#78C3CC">mdi-lock-reset</v-icon>
      </v-avatar>
    </div>
    <v-card-subtitle class="text-center"> Смена пароля </v-card-subtitle>
    <v-alert
      v-if="user.password_expired"
      type="info"
      dense
      text
      class="text-body-2"
    >
      Срок действия пароля истёк. Пароль необходимо менять раз в месяц —
      задайте новый пароль, чтобы продолжить работу.
    </v-alert>
    <v-form ref="form" v-model="valid" lazy-validation>
      <v-text-field
        class="pb-1"
        v-model="old_password"
        :append-icon="show.old ? 'mdi-eye' : 'mdi-eye-off'"
        :type="show.old ? 'text' : 'password'"
        @click:append="show.old = !show.old"
        label="Текущий пароль"
        prepend-inner-icon="mdi-lock"
        dense
        outlined
        :rules="[rules.empty]"
      ></v-text-field>
      <v-text-field
        class="pb-1"
        v-model="new_password"
        :append-icon="show.new ? 'mdi-eye' : 'mdi-eye-off'"
        :type="show.new ? 'text' : 'password'"
        @click:append="show.new = !show.new"
        label="Новый пароль"
        prepend-inner-icon="mdi-lock-plus"
        dense
        outlined
        hint="Не менее 8 символов, буквы и цифры"
        persistent-hint
        :rules="[rules.empty, rules.length, rules.strength, rules.notSame]"
      ></v-text-field>
      <v-text-field
        class="pt-3"
        v-model="confirm_password"
        :type="show.new ? 'text' : 'password'"
        label="Повторите новый пароль"
        prepend-inner-icon="mdi-lock-check"
        dense
        outlined
        :rules="[rules.empty, rules.match]"
      ></v-text-field>
    </v-form>

    <v-btn
      dark
      elevation="2"
      color="#78C3CC"
      :loading="loading"
      @click="handleSubmit"
      block
    >
      Сменить пароль
    </v-btn>
    <v-btn color="grey" small text block class="mt-4" @click="LOGOUT">
      Выйти
    </v-btn>
  </v-card>
</template>
<script>
import { mapActions, mapState } from "vuex";
export default {
  data() {
    return {
      valid: true,
      loading: false,
      show: { old: false, new: false },
      old_password: "",
      new_password: "",
      confirm_password: "",
      rules: {
        empty: (v) => !!(v && v.trim()) || "Поле не может быть пустым.",
        length: (v) =>
          (v && v.length >= 8) || "Пароль должен быть не менее 8 символов.",
        strength: (v) =>
          (/[A-Za-zА-Яа-яЁё]/.test(v) && /\d/.test(v)) ||
          "Пароль должен содержать буквы и цифры.",
        notSame: (v) =>
          v != this.old_password || "Новый пароль совпадает с текущим.",
        match: (v) => v == this.new_password || "Пароли не совпадают.",
      },
    };
  },
  computed: {
    ...mapState("user", ["user"]),
  },
  methods: {
    ...mapActions("user", ["CHANGE_PASSWORD", "LOGOUT"]),
    async handleSubmit() {
      if (!this.$refs.form.validate()) return;
      this.loading = true;
      await this.CHANGE_PASSWORD({
        old_password: this.old_password,
        new_password: this.new_password,
      });
      this.loading = false;
    },
  },
};
</script>
