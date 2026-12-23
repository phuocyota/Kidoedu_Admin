import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import App from './App';
import ChristmasTheme from './components/christmas/ChristmasTheme';
import { consumeSsoHandoff } from './utils/ssoHandoff';

consumeSsoHandoff();

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ChristmasTheme variant="light" />
    <App />
  </BrowserRouter>,
);
