const runtime = require("./chart-runtime");
// Runs entirely inside the chart frame. Only chart data crosses the bridge.
// Hermes cannot recover JavaScript source from a compiled function.
const renderer = `function renderer() {
  const L = window.LightweightCharts;
  const chart = L.createChart(document.body, {
    autoSize: true,
    layout: {
      background: { color: "#121a25" },
      textColor: "#a1b3c9",
      fontSize: 11,
      attributionLogo: true,
    },
    grid: { vertLines: { color: "#1e2a38" }, horzLines: { color: "#24303e" } },
    rightPriceScale: {
      borderVisible: false,
      scaleMargins: { top: 0.08, bottom: 0.26 },
    },
    timeScale: {
      borderVisible: false,
      timeVisible: true,
      secondsVisible: false,
    },
    handleScroll: { vertTouchDrag: false },
  });
  const vol = chart.addSeries(L.HistogramSeries, {
    priceScaleId: "volume",
    priceFormat: { type: "volume" },
    lastValueVisible: false,
    priceLineVisible: false,
  });
  vol.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
  let price,
    previous = [],
    mode;
  const usd = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "2-digit",
    day: "2-digit",
  });
  let notified = false;
  window.draw = ({ rows, line, r }) => {
    const key = r + "-" + line;
    if (key !== mode) {
      if (price) chart.removeSeries(price);
      price = line
        ? chart.addSeries(L.LineSeries, { color: "#46e1bc", lineWidth: 2 })
        : chart.addSeries(L.CandlestickSeries, {
            upColor: "#46e1bc",
            downColor: "#ff687f",
            borderVisible: false,
            wickUpColor: "#46e1bc",
            wickDownColor: "#ff687f",
          });
      chart.applyOptions({
        localization: {
          timeFormatter: (t) =>
            day.format(t * 1000) + (r < 3 ? " " + usd.format(t * 1000) : ""),
        },
        timeScale: {
          timeVisible: r < 3,
          tickMarkFormatter: (t, type) =>
            type >= 3 ? usd.format(t * 1000) : day.format(t * 1000),
        },
      });
      previous = [];
      mode = key;
    }
    const pricePoint = (b) => (line ? { time: b.time, value: b.close } : b);
    const volumePoint = (b) => ({
      time: b.time,
      value: b.volume,
      color: b.close >= b.open ? "#27796c" : "#833e52",
    });
    const incremental =
      previous.length &&
      rows.length >= previous.length &&
      rows.length <= previous.length + 1 &&
      previous
        .slice(0, -1)
        .every(
          (b, i) =>
            b.time === rows[i].time &&
            b.close === rows[i].close &&
            b.volume === rows[i].volume &&
            b.high === rows[i].high &&
            b.low === rows[i].low,
        );
    if (incremental) {
      for (const b of rows.slice(previous.length - 1)) {
        price.update(pricePoint(b));
        vol.update(volumePoint(b));
      }
    } else {
      price.setData(rows.map(pricePoint));
      vol.setData(rows.map(volumePoint));
      if (!previous.length || previous[0].time !== rows[0].time)
        chart.timeScale().fitContent();
    }
    previous = rows;
    if (!notified && rows.length && window.ReactNativeWebView) {
      requestAnimationFrame(() => {
        if (!notified && chart.paneSize().width && chart.paneSize().height) {
          notified = true;
          window.ReactNativeWebView.postMessage("drawn");
        }
      });
    }
  };
  window.addEventListener("message", (e) => {
    if (e.source === parent && e.data?.type === "neva-bars")
      window.draw(e.data);
  });
}`;
const html =
  '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{height:100%;margin:0;overflow:hidden;background:#121a25}</style></head><body><script>' +
  runtime +
  "\n;(" +
  renderer +
  ")();</script></body></html>";
module.exports = html;
