/**
 * js/components/charts.js
 * Pengelolaan Chart.js (Doughnut Chart pengeluaran & Bar Chart arus kas bulanan).
 * Otomatis menyesuaikan warna teks/grid dengan Light Mode & Dark Mode.
 */

window.CatatKas = window.CatatKas || {};

window.CatatKas.Charts = (function () {
  let doughnutInstance = null;
  let barInstance = null;

  function isDarkMode() {
    return document.documentElement.classList.contains('dark');
  }

  function destroyAll() {
    if (doughnutInstance) {
      doughnutInstance.destroy();
      doughnutInstance = null;
    }
    if (barInstance) {
      barInstance.destroy();
      barInstance = null;
    }
  }

  function renderDashboardCharts() {
    if (typeof window.Chart === 'undefined') return;

    const Store = window.CatatKas.Store;
    const Fmt = window.CatatKas.Formatters;
    const { month, year } = Store.getState().activePeriod;

    const dark = isDarkMode();
    const textColor = dark ? '#cbd5e1' : '#475569';
    const gridColor = dark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)';
    const surfaceColor = dark ? '#111827' : '#ffffff';

    // 1. Doughnut Chart: Proporsi Pengeluaran per Kategori
    const doughnutCanvas = document.getElementById('chart-expense-doughnut');
    if (doughnutCanvas) {
      if (doughnutInstance) doughnutInstance.destroy();
      const breakdown = Store.getExpenseBreakdown(month, year);

      if (breakdown.length > 0) {
        doughnutInstance = new window.Chart(doughnutCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels: breakdown.map((b) => b.name),
            datasets: [
              {
                data: breakdown.map((b) => b.total),
                backgroundColor: breakdown.map((b) => b.color),
                borderColor: surfaceColor,
                borderWidth: 3,
                hoverOffset: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
              legend: {
                display: false,
              },
              tooltip: {
                backgroundColor: dark ? '#0f172a' : '#1e293b',
                padding: 12,
                cornerRadius: 10,
                callbacks: {
                  label: function (ctx) {
                    const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                    const pct = total > 0 ? ((ctx.raw / total) * 100).toFixed(1) : '0.0';
                    return ` ${ctx.label}: ${Fmt.formatRupiah(ctx.raw)} (${pct}%)`;
                  },
                },
              },
            },
          },
        });
      }
    }

    // 2. Bar Chart: Perbandingan Arus Kas Bulanan (6 Bulan)
    const barCanvas = document.getElementById('chart-cashflow-bar');
    if (barCanvas) {
      if (barInstance) barInstance.destroy();
      const series = Store.getMonthlyCashflowSeries(6);

      barInstance = new window.Chart(barCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: series.labels,
          datasets: [
            {
              label: 'Pemasukan',
              data: series.incomes,
              backgroundColor: '#10b981',
              borderRadius: 6,
              borderSkipped: false,
              barPercentage: 0.72,
              categoryPercentage: 0.65,
            },
            {
              label: 'Pengeluaran',
              data: series.expenses,
              backgroundColor: '#f43f5e',
              borderRadius: 6,
              borderSkipped: false,
              barPercentage: 0.72,
              categoryPercentage: 0.65,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false,
          },
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: {
                color: textColor,
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                boxHeight: 8,
                font: {
                  family: "'Plus Jakarta Sans', sans-serif",
                  size: 12,
                  weight: '600',
                },
              },
            },
            tooltip: {
              backgroundColor: dark ? '#0f172a' : '#1e293b',
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: function (ctx) {
                  return ` ${ctx.dataset.label}: ${Fmt.formatRupiah(ctx.raw)}`;
                },
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: {
                color: textColor,
                font: {
                  family: "'Plus Jakarta Sans', sans-serif",
                  size: 11,
                  weight: '600',
                },
              },
            },
            y: {
              beginAtZero: true,
              grid: { color: gridColor },
              border: { display: false },
              ticks: {
                color: textColor,
                font: {
                  family: "'JetBrains Mono', monospace",
                  size: 11,
                },
                callback: function (value) {
                  if (value === 0) return '0';
                  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(0)} Jt`;
                  if (value >= 1_000) return `${(value / 1_000).toFixed(0)} Rb`;
                  return value;
                },
              },
            },
          },
        },
      });
    }
  }

  return {
    renderDashboardCharts,
    destroyAll,
  };
})();
