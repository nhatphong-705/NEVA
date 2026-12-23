import { authorized, base } from "./client";

export async function readNews(path) {
  const response = await authorized(base + "/news" + path);
  if (!response.ok) throw Error("news");
  return response.json();
}
