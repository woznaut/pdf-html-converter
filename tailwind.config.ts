import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ucsd: {
          navy:       "#182B49",
          blue:       "#00629B",
          yellow:     "#FFCD00",
          gold:       "#C69214",
          turquoise:  "#00C6D7",
          sand:       "#F5F0E6",
          green:      "#6E963B",
          magenta:    "#D462AD",
        },
      },
      fontFamily: {
        heading: ["Teko", "sans-serif"],
        body:    ["Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
