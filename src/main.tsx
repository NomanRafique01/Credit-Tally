import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ToastApp } from "./ToastApp";
import "./styles/tokens.css";

const isToastWindow =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("window") === "toast";

if (isToastWindow) {
  document.documentElement.dataset.window = "toast";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isToastWindow ? <ToastApp /> : <App />}</React.StrictMode>,
);
