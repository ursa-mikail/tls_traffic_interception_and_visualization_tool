/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void:    '#080b10',
        panel:   '#0d1117',
        surface: '#161b22',
        border:  '#21262d',
        subtle:  '#30363d',
        muted:   '#6e7681',
        faint:   '#8b949e',
        body:    '#c9d1d9',
        bright:  '#e6edf3',
        cyan:    { DEFAULT: '#00d4ff', dim: '#004d5c' },
        emerald: { DEFAULT: '#00ff9d', dim: '#003d25' },
        amber:   { DEFAULT: '#ffb800', dim: '#3d2c00' },
        rose:    { DEFAULT: '#ff4d6d', dim: '#3d0016' },
        violet:  { DEFAULT: '#bf5af2', dim: '#2d0047' },
      },
      fontFamily: {
        mono:    ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
        display: ['"Space Grotesk"', 'sans-serif'],
        ui:      ['"IBM Plex Sans"', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan':       'scan 2s linear infinite',
        'flicker':    'flicker 0.15s infinite',
      },
      keyframes: {
        scan: { '0%': { transform: 'translateY(-100%)' }, '100%': { transform: 'translateY(100vh)' } },
        flicker: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.8' } },
      }
    }
  },
  plugins: []
}
