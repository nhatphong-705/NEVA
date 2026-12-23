import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
};

export async function exportPortfolioCsv(account, positions) {
  const rows = [
    [
      "Loại",
      "Mã",
      "Thời gian",
      "Chiều",
      "Số lượng",
      "Giá",
      "Giá trị",
      "Lãi/lỗ đã chốt",
    ],
    ...account.history.map((trade) => [
      trade.kind || "Giao dịch",
      trade.id,
      new Date(trade.time).toISOString(),
      trade.side == null ? "" : trade.side > 0 ? "Mua" : "Bán",
      trade.qty,
      trade.price,
      trade.qty * trade.price,
      trade.realized,
    ]),
    ...positions.map((position) => [
      position.perp ? "Vị thế PERP" : "Vị thế cổ phiếu",
      position.id,
      "",
      position.size > 0 ? "Long" : "Short",
      Math.abs(position.size),
      position.p,
      Math.abs(position.size) * position.p,
      "",
    ]),
  ];
  const contents =
    "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const filename =
    "neva-portfolio-" + new Date().toISOString().slice(0, 10) + ".csv";

  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([contents], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  if (!FileSystem.cacheDirectory)
    throw Error("Không tìm thấy thư mục tạm để xuất tệp.");
  const uri = FileSystem.cacheDirectory + filename;
  await FileSystem.writeAsStringAsync(uri, contents, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (!(await Sharing.isAvailableAsync()))
    throw Error("Thiết bị không hỗ trợ chia sẻ tệp CSV.");
  await Sharing.shareAsync(uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle: "Xuất danh mục NEVA",
  });
}
