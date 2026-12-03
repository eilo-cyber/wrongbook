const activeCharts = new Set();

function cssVar(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function ensureDefaults() {
  if (ensureDefaults.done) return;
  ensureDefaults.done = true;
  const font = cssVar('--font', 'sans-serif');
  Chart.defaults.font.family = font;
  Chart.defaults.color = cssVar('--muted', '#8b8479');
  Chart.defaults.borderColor = cssVar('--line', '#e8e1d5');
}

export function palette() {
  return {
    text: cssVar('--text', '#24211c'),
    muted: cssVar('--muted', '#8b8479'),
    line: cssVar('--line', '#e8e1d5'),
    surface: cssVar('--surface', '#fffdf9'),
    math: cssVar('--math', '#4d63d8'),
    english: cssVar('--english', '#c4682a'),
    success: cssVar('--success', '#2f7d5b'),
    accent: cssVar('--accent', '#4057d6'),
  };
}

function register(chart) {
  activeCharts.add(chart);
  return chart;
}

export function destroyCharts() {
  activeCharts.forEach((chart) => {
    try {
      chart.destroy();
    } catch {
      /* 忽略已经销毁的图表 */
    }
  });
  activeCharts.clear();
}

function tooltipOptions(colors) {
  return {
    backgroundColor: colors.surface,
    titleColor: colors.text,
    bodyColor: colors.text,
    borderColor: colors.line,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    displayColors: false,
  };
}

export function makeDoughnut(canvas, { labels, data, colors, centerLabel = '' }) {
  ensureDefaults();
  const pal = palette();
  return register(new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: pal.surface,
        borderWidth: 2,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: pal.text,
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 7,
            boxHeight: 7,
            padding: 14,
            font: { size: 12 },
          },
        },
        tooltip: tooltipOptions(pal),
      },
    },
  }));
}

export function makeBar(canvas, { labels, data, color, horizontal = false }) {
  ensureDefaults();
  const pal = palette();
  return register(new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: color,
        hoverBackgroundColor: color,
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 22,
      }],
    },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: tooltipOptions(pal),
      },
      scales: {
        x: {
          grid: { color: pal.line },
          border: { display: false },
          ticks: {
            color: pal.muted,
            precision: 0,
            font: { size: 12 },
          },
        },
        y: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: pal.muted,
            font: { size: horizontal ? 11 : 12 },
            precision: 0,
          },
        },
      },
    },
  }));
}