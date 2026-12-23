const stocks = [
  ["NVDA", "NVIDIA Corporation", "#80bd00"],
  ["AAPL", "Apple Inc.", "#fff"],
  ["TSLA", "Tesla, Inc.", "#ed263c"],
  ["MSFT", "Microsoft Corp.", "#fff"],
  ["AMZN", "Amazon.com", "#fff"],
  ["GOOGL", "Alphabet Inc.", "#fff"],
  ["META", "Meta Platforms", "#fff"],
  ["AMD", "Advanced Micro Devices", "#222933"],
  ["NFLX", "Netflix", "#161616"],
  ["JPM", "JPMorgan Chase", "#2865b0"],
  ["AVGO", "Broadcom", "#cc1333"],
  ["PLTR", "Palantir", "#fff"],
  ["SPY", "S&P 500 ETF", "#364d86"],
  ["QQQ", "Nasdaq 100 ETF", "#364d86"],
  ["DIA", "Dow Jones ETF", "#364d86"],
  ["IWM", "Russell 2000 ETF", "#364d86"],
].map(([id, name, color]) => ({ id, name, color }));

module.exports = { stocks };
