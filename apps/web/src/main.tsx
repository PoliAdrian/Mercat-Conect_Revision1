import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/plus-jakarta-sans/800.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import './index.css'
import { I18nProvider } from './i18n'
import { AuthProvider } from './state/auth'
import { PresentationProvider } from './state/presentation'
import { ServerTimeProvider } from './state/servertime'
import { LiveProvider } from './state/live'
import { ToastProvider } from './state/toast'
import App from './App'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <PresentationProvider>
        <BrowserRouter>
          <AuthProvider>
            <ServerTimeProvider>
              <ToastProvider>
                <LiveProvider>
                  <App />
                </LiveProvider>
              </ToastProvider>
            </ServerTimeProvider>
          </AuthProvider>
        </BrowserRouter>
      </PresentationProvider>
    </I18nProvider>
  </StrictMode>,
)
