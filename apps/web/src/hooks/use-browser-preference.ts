"use client";

import { useSyncExternalStore } from "react";

const initial = () => null;

export function browserPreference(key: string) {
  function subscribe(notify: () => void) {
    window.addEventListener("storage", notify);
    window.addEventListener(key, notify);
    return () => {
      window.removeEventListener("storage", notify);
      window.removeEventListener(key, notify);
    };
  }
  function read() {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  }
  function set(value: string) {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(key));
  }
  function useValue() {
    return useSyncExternalStore(subscribe, read, initial);
  }
  return { set, useValue };
}
