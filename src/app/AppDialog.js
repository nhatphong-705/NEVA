import React from "react";
import { View, Modal, Pressable, ScrollView, TextInput } from "react-native";
import { X } from "lucide-react-native";
import { T, B, Action, white, muted, box, spread, input } from "../ui";
import OrderReview from "../features/trading/OrderReview";
import PriceAlerts from "../features/trading/PriceAlerts";
export default function AppDialog({
  modal,
  show,
  page,
  lookup,
  review,
  source,
  alerts,
}) {
  const {
    query,
    search,
    results,
    spots,
    all,
    stockRow,
    equitySearch,
    directory,
    directoryError,
  } = lookup;
  const { a, perp, order, account, margin, free, ready, submit, fresh } =
    review;
  const { message, reload } = source;
  return (
    <Modal
      transparent
      animationType="none"
      visible={!!modal && modal !== "account"}
      onRequestClose={() => show("")}
    >
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 14,
          backgroundColor: "#030811bf",
        }}
      >
        <Pressable
          style={{ position: "absolute", inset: 0 }}
          onPress={() => show("")}
        />
        <View
          style={{
            ...box,
            width: "100%",
            maxWidth: 480,
            maxHeight:
              modal === "order" || modal === "alerts" ? "94%" : "82%",
            padding: 18,
            gap: 16,
          }}
        >
          <View style={spread}>
            <T s={18} f="bold">
              {
                {
                  search: page === 1 ? "Chọn hợp đồng" : "Tìm cổ phiếu",
                  info: "Nguồn dữ liệu",

                  order: "Xác nhận lệnh thử",
                  storage: "Lỗi lưu dữ liệu",
                  alerts: "Cảnh báo giá",
                }[modal]
              }
            </T>
            <B label="Đóng" on={() => show("")}>
              <X color={white} size={20} />
            </B>
          </View>
          {modal === "search" && (
            <>
              <TextInput
                autoFocus
                value={query}
                onChangeText={search}
                placeholder="Mã hoặc tên công ty"
                placeholderTextColor={muted}
                style={input}
              />
              <ScrollView keyboardShouldPersistTaps="handled">
                {(
                  results ||
                  (page === 3 ? spots.slice(0, 12) : all).filter((s) =>
                    (s.id + " " + s.name)
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                  )
                )
                  .map((s) =>
                    stockRow(
                      results ? spots.find((x) => x.id === s.id) || s : s,
                      true,
                    ),
                  )
                  .concat(
                    <T key="end" c={muted} s={12}>
                      {equitySearch && !directory
                        ? directoryError
                          ? "Không tải được danh mục Alpaca. Đóng và mở lại để thử lại."
                          : "Đang tải danh mục cổ phiếu Mỹ…"
                        : results?.length === 0
                          ? "Không tìm thấy mã phù hợp."
                          : "Chọn ngôi sao để thay đổi danh sách theo dõi."}
                    </T>,
                  )}
              </ScrollView>
            </>
          )}
          {modal === "order" && (!a.p || (perp && (!a.bid || !a.ask))) && (
            <T>Đang chờ báo giá hợp đồng…</T>
          )}
          {modal === "order" &&
            order &&
            a.p > 0 &&
            (!perp || (a.bid > 0 && a.ask > 0)) && (
              <OrderReview
                {...{ a, order, account, margin, free, ready, submit }}
                fresh={fresh()}
                edit={() => show("")}
              />
            )}
          {modal === "alerts" && (
            <ScrollView
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
            >
              <PriceAlerts {...alerts} />
            </ScrollView>
          )}
          {modal === "storage" && (
            <T>
              Không lưu được thay đổi. Vui lòng kiểm tra kết nối và thử lại.
            </T>
          )}
          {modal === "info" && perp && (
            <T>
              XYZ · Hyperliquid. Nến theo giao dịch hợp đồng, lãi/lỗ mở theo giá
              đánh dấu. Lệnh thử mua ở giá chào bán và bán ở giá chào mua, chưa
              mô phỏng trượt giá hoặc phí giao dịch. Ký quỹ duy trì bằng 0,5%
              giá trị vị thế. Funding mô phỏng theo tỷ lệ tại đầu giờ khi máy
              chủ có dữ liệu.
            </T>
          )}
          {modal === "info" && !perp && (
            <>
              <T>
                {message}
                {a.time
                  ? " · Giá khớp cuối " +
                    new Date(a.time).toLocaleString("vi-VN")
                  : ""}
                . WebSocket cập nhật mỗi giây khi phát sinh giao dịch. Dữ liệu
                chỉ gồm IEX.{" "}
              </T>
              <T c={muted}>
                Tăng mạnh xếp theo % thay đổi trong nhóm 12 cổ phiếu. Chỉ dùng
                để luyện tập.
              </T>
              {
                <Action
                  title="Tải lại"
                  on={() => {
                    reload();
                    show("");
                  }}
                />
              }
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
