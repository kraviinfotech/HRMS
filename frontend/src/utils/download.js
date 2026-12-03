import { api } from "../api/client.js";

export async function downloadFromApi(path, filename, params) {
  let response;
  try {
    response = await api.get(path, { params, responseType: "blob" });
  } catch (error) {
    const data = error.response?.data;
    if (data instanceof Blob && data.type.includes("json")) {
      let payload;
      try {
        payload = JSON.parse(await data.text());
      } catch {
        throw error;
      }
      if (payload.message) throw new Error(payload.message);
    }
    throw error;
  }

  const url = URL.createObjectURL(new Blob([response.data]));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
