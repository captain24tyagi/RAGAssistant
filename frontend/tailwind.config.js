/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Custom colors if needed, but standard tailwind colors are usually fine for "Gemini-like"
        // We can add specific grays or blues if we want to be very precise.
      }
    },
  },
  plugins: [],
}
