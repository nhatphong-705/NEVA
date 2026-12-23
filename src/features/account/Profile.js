import React, { useState } from "react";
import {
  View,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import {
  X,
  LogOut,
  ArrowUpRight,
  Phone,
  MapPin,
  UserRound,
  Check,
  PencilLine,
  MonitorSmartphone,
  Wallet,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react-native";
import {
  T,
  B,
  Action,
  input,
  white,
  muted,
  bg,
  panel,
  row,
  spread,
  border,
} from "../../ui";
import { green, red, money } from "../../ui/format";
import { api } from "../../api/client";

const colors = [green, "#85baff", "#c3a5ff", "#ffb57f", "#ff93bd"];
const names = ["Xanh ngọc", "Xanh lam", "Tím", "Cam", "Hồng"];
const blank = { name: "", phone: "", city: "", accent: 0 };
const fields = [
  ["name", "Tên hiển thị", UserRound, 60],
  ["phone", "Số điện thoại", Phone, 24],
  ["city", "Thành phố", MapPin, 60],
];
export function Avatar({ profile, email, size = 36 }) {
  const parts = profile?.name?.trim().split(/\s+/);
  const initials = parts?.[0]
    ? parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : "")
    : email[0];
  const color = colors[profile?.accent || 0];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg,
        borderColor: color,
        borderWidth: 1.5,
      }}
    >
      <View
        style={{
          width: size - 7,
          height: size - 7,
          borderRadius: size,
          backgroundColor: color + "29",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <T s={size * 0.36} f="heavy" c={color}>
          {initials.toUpperCase()}
        </T>
      </View>
    </View>
  );
}
export default function Profile({
  email,
  portfolio,
  close,
  logout,
  save,
  value,
  goPortfolio,
}) {
  const { width } = useWindowDimensions(),
    mobile = width < 600,
    pad = width < 360 ? 15 : 23;
  const { profile = blank, account, watch, createdAt } = portfolio;
  const [draft, set] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, note] = useState(""),
    [hidden, hide] = useState(false),
    [confirm, ask] = useState(false);
  const active = draft || profile,
    accent = colors[active.accent],
    positions = Object.values(account.positions).filter((p) => p.size).length;
  function reset() {
    set(null);
    fail("");
    ask(false);
    note("");
  }
  async function act(edit) {
    if (busy) return;
    wait(true);
    fail("");
    note("");
    try {
      if (edit) {
        if (!(await save(draft))) throw Error();
        set(null);
        note("Đã lưu hồ sơ.");
      } else {
        const { revoked } = await api("revoke-others", {});
        ask(false);
        note(
          revoked ? "Đã đăng xuất các phiên khác." : "Chỉ có phiên hiện tại.",
        );
      }
    } catch (e) {
      fail(e.status ? e.message : "Không thể cập nhật. Hãy thử lại.");
    } finally {
      wait(false);
    }
  }
  const section = {
    paddingHorizontal: pad,
    paddingVertical: 18,
    gap: 15,
    borderTopWidth: 1,
    borderTopColor: border,
  };
  const dismiss = () => (draft || confirm ? reset() : close());
  return (
    <Modal transparent visible animationType="none" onRequestClose={dismiss}>
      <View
        style={{
          flex: 1,
          alignItems: "flex-end",
          backgroundColor: "#020810aa",
        }}
      >
        <Pressable
          accessibilityLabel="Đóng bảng hồ sơ"
          style={{ position: "absolute", inset: 0 }}
          onPress={dismiss}
        />
        <SafeAreaView
          style={{
            width: mobile ? "100%" : 460,
            flex: 1,
            backgroundColor: panel,
            borderLeftColor: border,
            borderLeftWidth: mobile ? 0 : 1,
          }}
        >
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View
              style={{
                ...spread,
                paddingLeft: pad,
                paddingRight: pad - 7,
                height: 59,
              }}
            >
              <T f="bold" s={18}>
                {draft ? "Chỉnh sửa hồ sơ" : "Hồ sơ cá nhân"}
              </T>
              <B label="Đóng" on={dismiss}>
                <X color={muted} size={22} />
              </B>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 20 }}
            >
              <View
                style={{
                  backgroundColor: "#101924",
                  padding: pad,
                  gap: 16,
                  overflow: "hidden",
                }}
              >
                <View
                  pointerEvents="none"
                  style={{ position: "absolute", right: -8, top: 0 }}
                >
                  <Svg width={215} height={148} viewBox="0 0 215 148">
                    {Array.from({ length: 19 }, (_, i) => (
                      <Path
                        key={i}
                        d={`M0 ${138 + i * 3} Q85 ${126 - i * 5} 125 ${70 + i * 3} T230 ${-56 + i * 6}`}
                        fill="none"
                        stroke={accent}
                        opacity={0.09 + i * 0.011}
                        strokeWidth={1.2}
                      />
                    ))}
                  </Svg>
                </View>
                <View style={{ ...row, gap: 15 }}>
                  <Avatar email={email} profile={active} size={72} />
                  <View style={{ flex: 1, gap: 5 }}>
                    <T f="heavy" s={21} style={{ flexShrink: 1 }}>
                      {active.name?.trim() || email.split("@")[0]}
                    </T>
                    <T s={13} c={muted}>
                      {email}
                    </T>
                    {createdAt && (
                      <T s={12} c={accent}>
                        Tham gia{" "}
                        {new Date(createdAt).toLocaleDateString("vi-VN")}
                      </T>
                    )}
                  </View>
                </View>
                {draft && (
                  <View style={{ gap: 8 }}>
                    <T c={muted} s={13}>
                      Màu đại diện
                    </T>
                    <View style={{ ...row, gap: 6 }}>
                      {colors.map((c, i) => (
                        <B
                          key={c}
                          label={names[i]}
                          on={() => set({ ...draft, accent: i })}
                          style={{
                            padding: 5,
                            borderColor:
                              active.accent === i ? c : "transparent",
                            borderWidth: 1,
                            borderRadius: 25,
                          }}
                        >
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 15,
                              backgroundColor: c,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {active.accent === i && (
                              <Check size={17} color={bg} />
                            )}
                          </View>
                        </B>
                      ))}
                    </View>
                  </View>
                )}
              </View>
              <View style={section}>
                <View style={spread}>
                  <T f="bold" s={16}>
                    Thông tin cá nhân
                  </T>
                  {!draft && (
                    <B
                      on={() => {
                        reset();
                        set({ ...profile });
                      }}
                    >
                      <PencilLine color={green} size={15} />
                      <T s={13} c={green}>
                        Chỉnh sửa
                      </T>
                    </B>
                  )}
                </View>
                {fields.map(([key, title, Icon, max]) => (
                  <View
                    key={key}
                    style={draft ? { gap: 7 } : { ...row, gap: 9 }}
                  >
                    <View style={{ ...row, gap: 8 }}>
                      <Icon size={16} color={muted} />
                      <T s={13} c={muted}>
                        {title}
                      </T>
                    </View>
                    {draft ? (
                      <TextInput
                        accessibilityLabel={title}
                        style={input}
                        maxLength={max}
                        autoCorrect={false}
                        keyboardType={key === "phone" ? "phone-pad" : "default"}
                        placeholder="Không bắt buộc"
                        placeholderTextColor={muted}
                        value={draft[key]}
                        onChangeText={(v) => set({ ...draft, [key]: v })}
                      />
                    ) : (
                      <T
                        style={{ flex: 1, textAlign: "right" }}
                        s={13}
                        c={profile[key] ? white : muted}
                      >
                        {profile[key] || "Chưa cập nhật"}
                      </T>
                    )}
                  </View>
                ))}
                {draft && (
                  <>
                    <Action
                      title={busy ? "Đang lưu…" : "Lưu thay đổi"}
                      on={busy ? undefined : () => act(true)}
                    />
                    <B on={busy ? undefined : reset}>
                      <T c={muted}>Hủy</T>
                    </B>
                  </>
                )}
              </View>
              {!draft && (
                <>
                  <View style={{ ...section, backgroundColor: "#101924" }}>
                    <View style={spread}>
                      <View style={{ ...row, gap: 9 }}>
                        <Wallet size={18} color={green} />
                        <T f="bold" s={16}>
                          Trade Demo
                        </T>
                      </View>
                      <B label="Ẩn hoặc hiện số dư" on={() => hide(!hidden)}>
                        {hidden ? (
                          <EyeOff size={18} color={muted} />
                        ) : (
                          <Eye size={18} color={muted} />
                        )}
                      </B>
                    </View>
                    <View style={{ gap: 4 }}>
                      <T c={muted} s={12}>
                        Tài sản ròng (USD)
                      </T>
                      <T s={27} f="heavy">
                        {hidden
                          ? "••••••"
                          : Number.isFinite(value)
                            ? "$" + money(value)
                            : "—"}
                      </T>
                    </View>
                    <View style={{ ...row, gap: 16 }}>
                      {[
                        ["Vị thế mở", positions],
                        ["Đang theo dõi", watch.length],
                      ].map(([label, n]) => (
                        <View style={{ flex: 1, gap: 5 }} key={label}>
                          <T c={muted} s={12}>
                            {label}
                          </T>
                          <T f="bold" s={18}>
                            {hidden ? "—" : n}
                          </T>
                        </View>
                      ))}
                    </View>
                    <B active on={goPortfolio} style={{ padding: 11 }}>
                      <T f="bold" c={green}>
                        Xem danh mục
                      </T>
                      <ArrowUpRight size={17} color={green} />
                    </B>
                  </View>
                  <View style={section}>
                    <View style={{ ...row, gap: 8 }}>
                      <ShieldCheck color={green} size={18} />
                      <T f="bold" s={16}>
                        Bảo mật
                      </T>
                    </View>
                    {confirm ? (
                      <>
                        <T style={{ lineHeight: 21 }}>
                          Đăng xuất tất cả phiên khác và giữ phiên này?
                        </T>
                        <View style={spread}>
                          <B on={reset}>
                            <T>Hủy</T>
                          </B>
                          <B on={() => act(false)}>
                            <T c={red}>Xác nhận đăng xuất</T>
                          </B>
                        </View>
                      </>
                    ) : (
                      <B
                        style={{
                          justifyContent: "flex-start",
                          paddingHorizontal: 0,
                        }}
                        on={() => {
                          reset();
                          ask(true);
                        }}
                      >
                        <MonitorSmartphone size={18} color={muted} />
                        <T s={13}>Đăng xuất các phiên khác</T>
                      </B>
                    )}
                  </View>
                </>
              )}
            </ScrollView>
            {!!(error || notice) && (
              <T
                style={{ paddingHorizontal: pad, paddingVertical: 10 }}
                c={error ? red : green}
              >
                {error || notice}
              </T>
            )}
            {!draft && (
              <View
                style={{ borderTopWidth: 1, borderColor: border, padding: 10 }}
              >
                <B on={() => logout().catch(() => {})}>
                  <LogOut color={red} size={18} />
                  <T c={red} f="bold">
                    Đăng xuất
                  </T>
                </B>
              </View>
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
