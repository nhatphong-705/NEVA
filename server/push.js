const endpoint = "https://exp.host/--/api/v2/push/send";

async function sendPush(tokens, payload) {
  const valid = tokens.filter((token) =>
    /^(?:Expo|Exponent)PushToken\[[A-Za-z0-9._-]+\]$/.test(token),
  );
  for (let i = 0; i < valid.length; i += 100) {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        valid.slice(i, i + 100).map((to) => ({
          to,
          sound: "default",
          channelId: "price-alerts",
          ...payload,
        })),
      ),
    });
    if (!response.ok) throw Error("Expo Push HTTP " + response.status);
    const result = await response.json();
    const failure = result.data?.find((ticket) => ticket.status === "error");
    if (failure)
      throw Error(failure.message || "Expo Push rejected notification");
  }
}

module.exports = { sendPush };
