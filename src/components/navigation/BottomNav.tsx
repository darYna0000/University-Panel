import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { HomeIcon, MapIcon, SettingsIcon } from '../common/Icons';
import './BottomNav.css';

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const isHomeSection =
    location.pathname === '/' ||
    location.pathname.startsWith('/schedule') ||
    location.pathname.startsWith('/search');

  return (
    <aside className="bottom-nav-wrapper" aria-label="Головна навігація">
      <nav className="bottom-nav">
        <div className="bottom-nav-brand">
          <span className="bottom-nav-brand-dot" />
          <span>UniSchedule</span>
        </div>

        <NavLink
          to="/"
          className={`bottom-nav-item ${isHomeSection ? 'bottom-nav-item--active' : ''}`}
        >
          <HomeIcon size={20} />
          <span>Головна</span>
        </NavLink>

        <NavLink
          to="/map"
          className={({ isActive }) =>
            `bottom-nav-item ${isActive ? 'bottom-nav-item--active' : ''}`
          }
        >
          <MapIcon size={20} />
          <span>Мапа</span>
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `bottom-nav-item ${isActive ? 'bottom-nav-item--active' : ''}`
          }
        >
          <SettingsIcon size={20} />
          <span>Налаштування</span>
        </NavLink>
      </nav>
    </aside>
  );
};