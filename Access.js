import React, { useState } from "react";
import {
  View,
  ScrollView,
  TextInput,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Text,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react-native";
import {
  T,
  B,
  Action,
  row,
  spread,
  box,
  input,
  muted,
  white,
  border,
  bg,
} from "./ui";
import { green, red } from "./Chart";
import { api, session, base } from "./client";

export default function Access({ children }) {
  const [user, setUser] = useState(null),
    [mode, change] = useState("login"),
    [email, address] = useState(""),
    [phrase, write] = useState(""),
    [words, reveal] = useState(""),
    [error, notify] = useState(""),
    [busy, wait] = useState(false),
    [visible, show] = useState(false);
  const { width } = useWindowDimensions(),
    wide = width >= 880;
  const register = mode === "register";
  function reset(next) {
    change(next);
    notify("");
    write("");
    reveal("");
    show(false);
  }
  function clear() {
    session("", null);
    setUser(null);
    reset("login");
    address("");
  }
  async function logout() {
    try {
      await api("logout", {});
    } finally {
      clear();
    }
  }
  async function submit() {
    if (busy) return;
    if (words) {
      reset("login");
      return;
    }
    wait(true);
    notify("");
    try {
      const data = await api(mode, {
        email: email.trim(),
        ...(!register ? { phrase } : {}),
      });
      if (register) reveal(data.phrase);
      else {
        session(data.token, clear);
        reset("login");
        setUser(data);
      }
    } catch (e) {
      notify(
        e.status
          ? e.message
          : "Không kết nối được NEVA tại " +
              base +
              ". Kiểm tra Wi-Fi và thử lại.",
      );
    } finally {
      wait(false);
    }
  }
  if (user) return children(user, logout);
  const caption = words
    ? "Lưu sáu từ của bạn"
    : register
      ? "Tạo tài khoản"
      : "Đăng nhập";
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: wide ? 46 : 16,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: wide ? 1010 : 480,
            alignSelf: "center",
            flexDirection: wide ? "row" : "column",
            gap: wide ? 70 : 25,
            alignItems: wide ? "center" : "stretch",
          }}
        >
          <View style={{ ...(wide ? { flex: 1 } : {}), gap: 22 }}>
            <View style={{ ...row, gap: 10 }}>
              <Svg width={39} height={39} viewBox="0 0 36 34">
                <Path
                  fill={green}
                  d="M1 32V10L9 2v22zM12 2h7l6 12V7l8-6v30h-7L12 10z"
                />
                <Path fill="#2aa58f" d="M12 15l8 12-8 6z" />
              </Svg>
              <T s={30} f="heavy">
                Neva
              </T>
            </View>
            {wide && (
              <>
                <View style={{ gap: 9 }}>
                  <T s={35} f="heavy">
                    Không gian đầu tư
                  </T>
                  <T s={35} f="heavy" c={green}>
                    của riêng bạn
                  </T>
                </View>
                <T s={16} c={muted} style={{ lineHeight: 26 }}>
                  Theo dõi cổ phiếu, thử chiến lược giao dịch và xem lại tín
                  hiệu bất thường sau mỗi phiên.
                </T>
                <Svg viewBox="0 0 440 122" width="100%" height={135}>
                  {Array.from({ length: 16 }, (_, i) => (
                    <Path
                      key={i}
                      d={`M0 ${35 + i * 5} C100 ${145 - i * 6} 118 ${-55 + i * 9} 230 ${62 + i * 3} S350 ${20 + i * 8} 440 ${10 + i * 3}`}
                      stroke={i < 8 ? green : "#769cef"}
                      opacity={0.3 + i * 0.03}
                      strokeWidth={1.5}
                      fill="none"
                    />
                  ))}
                </Svg>
              </>
            )}
          </View>
          <View
            style={{
              ...box,
              width: wide ? 442 : "100%",
              padding: wide ? 32 : 19,
              gap: 19,
            }}
          >
            {!words && (
              <View
                style={{
                  ...row,
                  backgroundColor: bg,
                  borderRadius: 10,
                  padding: 4,
                }}
              >
                {[
                  ["login", "Đăng nhập"],
                  ["register", "Đăng ký"],
                ].map(([key, name]) => (
                  <B
                    key={key}
                    label={name}
                    active={mode === key}
                    on={busy ? undefined : () => reset(key)}
                    style={{ flex: 1, padding: 10 }}
                  >
                    <T f="bold" c={mode === key ? green : muted}>
                      {name}
                    </T>
                  </B>
                ))}
              </View>
            )}
            <T s={25} f="heavy">
              {caption}
            </T>
            {words ? (
              <>
                <T c={muted} style={{ lineHeight: 21 }}>
                  Ghi lại theo thứ tự từ 1 đến 6. Sáu từ chỉ hiển thị một lần.
                  Bạn cần chúng để đăng nhập với {email.trim()}.
                </T>
                <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
                  {words.split(" ").map((word, i) => (
                    <View
                      key={i}
                      style={{
                        ...row,
                        gap: 7,
                        backgroundColor: bg,
                        padding: 10,
                        borderRadius: 8,
                        minWidth: "46%",
                        flexGrow: 1,
                      }}
                    >
                      <T c={green} s={12}>
                        {i + 1}
                      </T>
                      <Text
                        selectable
                        style={{
                          fontFamily: "bold",
                          fontSize: 15,
                          color: white,
                        }}
                      >
                        {word}
                      </Text>
                    </View>
                  ))}
                </View>
                <T c="#ffc367" s={13}>
                  Không chia sẻ sáu từ này. NEVA chưa hỗ trợ khôi phục khi mất
                  cụm từ.
                </T>
              </>
            ) : (
              <>
                <View style={{ gap: 8 }}>
                  <T>Email</T>
                  <TextInput
                    accessibilityLabel="Email"
                    autoCapitalize="none"
                    editable={!busy}
                    keyboardType="email-address"
                    autoCorrect={false}
                    placeholder="Email của bạn"
                    placeholderTextColor={muted}
                    value={email}
                    onChangeText={address}
                    style={input}
                  />
                </View>
                {register ? (
                  <View style={{ ...row, gap: 12 }}>
                    <KeyRound color={green} size={22} />
                    <T c={muted} style={{ flex: 1, lineHeight: 21 }}>
                      NEVA sẽ tạo sáu từ ngẫu nhiên làm mật khẩu riêng cho tài
                      khoản này.
                    </T>
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    <T>Sáu từ đăng nhập</T>
                    <View style={{ ...input, ...row, padding: 3 }}>
                      <TextInput
                        accessibilityLabel="Sáu từ đăng nhập"
                        style={{
                          ...input,
                          flex: 1,
                          borderWidth: 0,
                          padding: 9,
                          minWidth: 0,
                        }}
                        placeholder="Nhập 6 từ cách nhau bằng dấu cách"
                        placeholderTextColor={muted}
                        secureTextEntry={!visible}
                        autoCorrect={false}
                        autoCapitalize="none"
                        onSubmitEditing={submit}
                        value={phrase}
                        onChangeText={write}
                      />
                      <B
                        label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        on={() => show(!visible)}
                      >
                        {visible ? (
                          <EyeOff size={18} color={muted} />
                        ) : (
                          <Eye size={18} color={muted} />
                        )}
                      </B>
                    </View>
                  </View>
                )}
              </>
            )}
            {error && <T c={red}>{error}</T>}
            <Action
              on={busy ? undefined : submit}
              title={
                busy
                  ? "Đang xử lý…"
                  : words
                    ? "Tôi đã lưu, đến đăng nhập"
                    : register
                      ? "Tạo sáu từ đăng nhập"
                      : "Vào NEVA"
              }
            />
            <View style={{ ...row, gap: 8 }}>
              <ShieldCheck size={16} color={muted} />
              <T s={12} c={muted} style={{ flex: 1 }}>
                Chỉ dùng từ do NEVA cấp. Không nhập cụm khôi phục ví.
              </T>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
