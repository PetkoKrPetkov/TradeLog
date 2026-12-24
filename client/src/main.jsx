import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'


import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode>
  // </React.StrictMode>,

  // Without this, router 7 renders the auth change before the navigation and
  // the route guards redirect first (login ended on /profile instead of /)
  <BrowserRouter useTransitions={false}>
    <App />
  </BrowserRouter>
);
