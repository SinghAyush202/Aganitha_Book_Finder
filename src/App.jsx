
import React from 'react';
import AlexBookFinderApp from './components/parent';
import './App.css';

const App = () => {
  return (
    <div className="app-container">
      
      <header className="app-header">
        <div className="header-bg"></div>
        <div className="header-content">
          <div className="header-left">
            <div className="logo-container">
              <div className="logo-icon">📚</div>
              <h1 className="app-title">
                <span className="title-alex">Alex's</span>
                <span className="title-book">Book Finder</span>
              </h1>
            </div>
            <p className="app-subtitle">Discover your next favorite read</p>
          </div>
          <div className="header-right">
            <div className="header-stats">
              <div className="stat-item">
                <span className="stat-number">10M+</span>
                <span className="stat-label">Books</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">500+</span>
                <span className="stat-label">Languages</span>
              </div>
            </div>
          </div>
        </div>
        <div className="header-wave">
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
            <path d="m0,60l50,10c50,10 150,30 250,30c100,0 200,-20 300,-20c100,0 200,20 300,20c100,0 200,-20 300,-20c100,0 200,20 250,30l50,10l0,40l-1200,0z" fill="currentColor"></path>
          </svg>
        </div>
      </header>

      <main className="app-main">
        <AlexBookFinderApp />
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-left">
            <p>&copy; 2025 Alex's Book Finder. Made with ❤️ for book lovers.</p>
          </div>
          <div className="footer-right">
            <div className="footer-links">
              <a href="#about">About</a>
              <a href="#contact">Contact</a>
              <a href="#privacy">Privacy</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App