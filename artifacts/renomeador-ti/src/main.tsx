import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const saved = localStorage.getItem("ti-renomeador-theme");
const isDark = saved !== "light";
if (isDark) {
  document.documentElement.classList.add("dark");
} else {
  document.documentElement.classList.add("light");
}

createRoot(document.getElementById("root")!).render(<App />);
