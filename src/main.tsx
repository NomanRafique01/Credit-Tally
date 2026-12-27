import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { QuickAddAccountWindow } from "./QuickAddAccountWindow";
import { ToastApp } from "./ToastApp";
import "./styles/tokens.css";

const windowParam =
  typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("window") : null;
const isToastWindow = windowParam === "toast";
const isQuickAddAccountWindow = windowParam === "quick-add-account";

if (isToastWindow) {
  document.documentElement.dataset.window = "toast";
} else if (isQuickAddAccountWindow) {
  document.documentElement.dataset.window = "quick-add-account";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isToastWindow ? <ToastApp /> : isQuickAddAccountWindow ? <QuickAddAccountWindow /> : <App />}
  </React.StrictMode>,
);
