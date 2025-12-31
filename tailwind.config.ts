import type { Config } from 'tailwindcss'
import daisyui from 'daisyui'

export default {
  content: [
    './src/renderer/index.html',
    './src/renderer/src/**/*.{vue,js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        // Custom brand colors can be added here
      }
    }
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        'vnforge-light': {
          'primary': '#6366f1',
          'secondary': '#a855f7',
          'accent': '#14b8a6',
          'neutral': '#374151',
          'base-100': '#ffffff',
          'base-200': '#f3f4f6',
          'base-300': '#e5e7eb',
          'info': '#3b82f6',
          'success': '#22c55e',
          'warning': '#f59e0b',
          'error': '#ef4444'
        }
      },
      {
        'vnforge-dark': {
          'primary': '#818cf8',
          'secondary': '#c084fc',
          'accent': '#2dd4bf',
          'neutral': '#1f2937',
          'base-100': '#111827',
          'base-200': '#1f2937',
          'base-300': '#374151',
          'info': '#60a5fa',
          'success': '#4ade80',
          'warning': '#fbbf24',
          'error': '#f87171'
        }
      },
      'light',
      'dark'
    ],
    darkTheme: 'vnforge-dark',
    base: true,
    styled: true,
    utils: true,
    logs: false
  }
} satisfies Config
