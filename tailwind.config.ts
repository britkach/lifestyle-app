import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { cream: "#FAF6EF", ink: "#22304A", accent: "#C2410C" } } },
  plugins: [],
};
export default config;
