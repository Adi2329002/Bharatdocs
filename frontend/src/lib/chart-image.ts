import type { ChartType } from "chart.js";

const COLORS = ["#4e79a7", "#f28e2b", "#59a14f", "#e15759", "#b07aa1", "#76b7b2", "#edc948", "#9c755f"];

/** Draws a chart in the browser and returns it as a PNG data URL. */
export async function createChartImage(type: ChartType, labels: string[], values: number[]) {
  const { Chart } = await import("chart.js/auto");
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 600;
  const isRound = type === "pie" || type === "doughnut";
  const chart = new Chart(canvas, {
    type,
    data: {
      labels,
      datasets: [{ data: values, backgroundColor: isRound ? COLORS : COLORS[0], borderColor: isRound ? "#fff" : COLORS[0] }],
    },
    options: {
      animation: false,
      responsive: false,
      devicePixelRatio: 1,
      font: { size: 20 },
      plugins: { legend: { display: isRound } },
    },
    plugins: [
      {
        id: "white-background",
        beforeDraw: ({ ctx, width, height }) => {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, width, height);
        },
      },
    ],
  });
  const image = canvas.toDataURL("image/png");
  chart.destroy();
  return image;
}
