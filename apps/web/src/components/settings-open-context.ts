"use client";

import { createContext } from "react";

// A responsive panel becoming a sheet must wait for the Settings dialog to close.
export const SettingsOpenContext = createContext(false);
