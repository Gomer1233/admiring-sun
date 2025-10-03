import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// (опционально) ваш глобальный CSS, если есть другие стили
import "./index.css";

// 1) Подключаем Tailwind через CDN ДО рендера React
function loadTailwindCDN(): Promise<void> {
  return new Promise((resolve) => {
    // если уже подключали — выходим
    if (document.querySelector('script[data-tailwind-cdn="1"]'))
      return resolve();

    const s = document.createElement("script");
    s.src = "https://cdn.tailwindcss.com";
    s.setAttribute("data-tailwind-cdn", "1");
    s.onload = () => resolve();
    document.head.appendChild(s);
  });
}

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);

// 2) Гарантируем, что Tailwind уже загружен, и только потом рендерим React
loadTailwindCDN().then(() => {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
