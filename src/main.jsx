import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { startPwaUpdates } from '@/lib/pwaUpdates'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

startPwaUpdates();
