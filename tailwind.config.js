// export default {
//   content: ["./index.html","./src/**/*.{js,ts,jsx,tsx}"],
//   theme: { extend: {} },
//   plugins: [],
// }

// tailwind.config.js
export default {
  content: ['./index.html','./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          purple:  '#A5268A',
          gold:    '#C0992E',
          charcoal:'#333333',
          soft:    '#EFEFEF',
        },
      },
    },
  },
  plugins: [],
};
