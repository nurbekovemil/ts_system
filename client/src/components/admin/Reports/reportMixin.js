// Общая логика вкладок отчётов: быстрые периоды, форматирование чисел и дат.
// Компонент должен реализовать метод fetchReport().

const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default {
  data: () => ({
    date_from: "",
    date_to: "",
    period: "month",
    periods: [
      { value: "month", label: "Этот месяц" },
      { value: "prev_month", label: "Прошлый месяц" },
      { value: "quarter", label: "Квартал" },
      { value: "year", label: "Год" },
    ],
  }),
  methods: {
    validPrice(number) {
      return new Intl.NumberFormat("ru", {
        style: "decimal",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(number) || 0);
    },
    formatInt(number) {
      return new Intl.NumberFormat("ru").format(Number(number) || 0);
    },
    formatDate(iso) {
      return iso ? iso.split("-").reverse().join(".") : "—";
    },
    dealsWord(n) {
      const m10 = n % 10;
      const m100 = n % 100;
      if (m10 === 1 && m100 !== 11) return "сделка";
      if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "сделки";
      return "сделок";
    },
    sumBy(list, field) {
      return (list || []).reduce((s, el) => s + (Number(el[field]) || 0), 0);
    },
    periodRange(period) {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth();
      switch (period) {
        case "prev_month":
          return [new Date(y, m - 1, 1), new Date(y, m, 0)];
        case "quarter":
          return [new Date(y, Math.floor(m / 3) * 3, 1), now];
        case "year":
          return [new Date(y, 0, 1), now];
        default:
          return [new Date(y, m, 1), now];
      }
    },
    onPeriodChange(period) {
      this.period = period;
      this.applyPeriod(period);
    },
    applyPeriod(period) {
      if (!period) return;
      const [from, to] = this.periodRange(period);
      this.date_from = toISO(from);
      this.date_to = toISO(to);
      this.fetchReport();
    },
    async printReport(elementId) {
      await this.$htmlToPaper(elementId, { styles: ["../../Print.css"] });
    },
  },
  mounted() {
    this.applyPeriod(this.period);
  },
};
