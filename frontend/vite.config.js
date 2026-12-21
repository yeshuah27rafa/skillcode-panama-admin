import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const verificationToken = env.VITE_GOOGLE_SITE_VERIFICATION || '';
  const safeVerificationToken = verificationToken.replace(/[&"<>]/g, (character) => ({
    '&': '&amp;',
    '"': '&quot;',
    '<': '&lt;',
    '>': '&gt;'
  })[character]);

  return {
    plugins: [
      react(),
      {
        name: 'google-site-verification',
        transformIndexHtml(html) {
          if (!safeVerificationToken) return html;
          return html.replace(
            '</head>',
            '    <meta name="google-site-verification" content="' + safeVerificationToken + '" />\n  </head>'
          );
        }
      }
    ]
  };
});
