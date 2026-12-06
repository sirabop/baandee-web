/** ธีมเดียวใช้ร่วมกันทุกหน้า (เดิมก๊อปซ้ำอยู่ในแต่ละไฟล์ HTML) */
const font = ['Plus Jakarta Sans', 'Prompt', 'sans-serif'];

module.exports = {
  content: ['./*.html', './assets/js/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'surface-bright': '#f7faf7', 'on-secondary-container': '#316e52', primary: '#003e23',
        'inverse-primary': '#99d4ad', 'tertiary-fixed': '#92f7c3', 'tertiary-fixed-dim': '#75daa8',
        surface: '#f7faf7', 'primary-container': '#1e5638', 'secondary-fixed': '#b1f0ce',
        'on-background': '#181c1b', 'inverse-on-surface': '#eef1ee', 'outline-variant': '#c0c9c0',
        'surface-container-high': '#e6e9e6', 'on-tertiary': '#ffffff', 'on-primary-container': '#90caa3',
        'on-secondary': '#ffffff', 'on-primary': '#ffffff', error: '#ba1a1a', 'error-container': '#ffdad6',
        'on-surface-variant': '#404942', 'tertiary-container': '#00583a', 'surface-container-highest': '#e0e3e0',
        'secondary-container': '#aeeecb', 'inverse-surface': '#2d3130', 'surface-tint': '#326949',
        'surface-container-lowest': '#ffffff', 'surface-dim': '#d8dbd8', 'surface-variant': '#e0e3e0',
        'surface-container': '#ecefec', 'on-secondary-fixed-variant': '#0e5138', secondary: '#2c694e',
        tertiary: '#003e28', 'surface-container-low': '#f1f4f1', 'on-tertiary-fixed': '#002113',
        'on-tertiary-container': '#6cd09f', 'on-secondary-fixed': '#002114', 'on-primary-fixed-variant': '#185033',
        outline: '#717972', 'primary-fixed-dim': '#99d4ad', 'secondary-fixed-dim': '#95d4b3', 'on-surface': '#181c1b',
        'on-error-container': '#93000a', 'primary-fixed': '#b5f0c8', background: '#f7faf7',
        'on-tertiary-fixed-variant': '#005235', 'on-error': '#ffffff', 'on-primary-fixed': '#002110',
        brand: { 900: '#1e5638', 800: '#166534', 50: '#f0fdf4' },
      },
      spacing: {
        'space-lg': '1.25rem', 'space-xs': '0.25rem', 'space-xl': '1.75rem', margin: '1.25rem',
        'space-sm': '0.5rem', gutter: '1rem', 'space-md': '0.875rem',
      },
      fontFamily: {
        sans: font,
        'body-md': font, 'display-lg': font, 'label-md': font, 'headline-md': font, 'display-lg-mobile': font,
        'headline-lg': font, 'label-sm': font, 'body-sm': font, 'body-lg': font, 'headline-sm': font,
      },
      fontSize: {
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'display-lg': ['36px', { lineHeight: '44px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '28px', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '38px', fontWeight: '700' }],
        'headline-lg': ['24px', { lineHeight: '32px', fontWeight: '700' }],
        'label-sm': ['11px', { lineHeight: '14px', fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'headline-sm': ['18px', { lineHeight: '24px', fontWeight: '600' }],
      },
    },
  },
};
