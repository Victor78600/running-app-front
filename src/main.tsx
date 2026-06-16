import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from "react-router-dom";
import './index.css'
import App from './App'
import AuthContextWrapper from "./context/AuthContext";
import { QueryClient, QueryClientProvider} from '@tanstack/react-query'

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');

const queryClient = new QueryClient()

const ProvidersApp: any = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  )
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <AuthContextWrapper>
        <ProvidersApp />
      </AuthContextWrapper>
    </BrowserRouter>
  </StrictMode>
)
