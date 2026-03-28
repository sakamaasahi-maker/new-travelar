import { User } from "firebase/auth";

export type AppState = "onboarding" | "mode_selection" | "quick_chat" | "project_dashboard" | "project_create" | "project_chat";
export type ChatMessage = { role: "user" | "ai"; content: string; id: string };

export type ProjectData = {
  id: string;
  name: string;
  destination: string;
  dates: string;
  members: string;
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
};

export type UserSettings = {
  theme: "monotone" | "ocean" | "forest" | "sunset";
  colorScheme: "light" | "dark" | "system";
  fontSize: "small" | "medium" | "large";
  calendarId: string;
  defaultReminderMinutes: number;
  enableNotifications: boolean;
};

export type Toast = {
  id: string;
  message: string;
  type: "success" | "error" | "info";
};
