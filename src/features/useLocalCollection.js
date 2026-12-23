import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export function useLocalCollection(email, name) {
  const key = "@neva/" + name + "/" + email.trim().toLowerCase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    AsyncStorage.getItem(key)
      .then((value) => {
        const parsed = value ? JSON.parse(value) : [];
        if (!Array.isArray(parsed)) throw Error("Invalid local collection");
        if (active) setItems(parsed);
      })
      .catch(() => {
        if (active) setError("Không đọc được dữ liệu đã lưu trên thiết bị.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [key]);

  const replace = useCallback(
    async (next) => {
      if (!Array.isArray(next)) throw Error("Collection must be an array");
      try {
        await AsyncStorage.setItem(key, JSON.stringify(next));
        setItems(next);
        setError("");
      } catch {
        setError("Không lưu được dữ liệu trên thiết bị.");
        throw Error("Không lưu được dữ liệu trên thiết bị.");
      }
    },
    [key],
  );

  return { items, loading, error, replace };
}
