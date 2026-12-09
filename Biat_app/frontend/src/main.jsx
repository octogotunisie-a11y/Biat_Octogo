import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

// Styles globaux
import 'bootstrap-icons/font/bootstrap-icons.css'
import './styles.css'
import './styles/animations.css'

// Prévenir le débordement horizontal
document.body.style.width = '100vw'
document.body.style.maxWidth = '100vw'
document.body.style.overflowX = 'hidden'

// Rendu
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)