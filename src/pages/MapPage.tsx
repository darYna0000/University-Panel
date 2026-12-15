import React from 'react';
import './SecondaryPages.css';

const CAMPUS_BUILDINGS = [
  { code: 'Головний корпус', address: 'вул. Степана Бандери, 12' },
  { code: 'I н.к.', address: 'вул. Старосольських, 2/4' },
  { code: 'II н.к.', address: 'вул. Карпінського, 6' },
  { code: 'IV н.к.', address: 'вул. Митрополита Андрея, 5' },
  { code: 'V н.к.', address: 'вул. Степана Бандери, 28а' },
];

export const MapPage: React.FC = () => {
  return (
    <section>
      <h1 className="secondary-title">Мапа корпусів</h1>
      <div className="secondary-grid">
        {CAMPUS_BUILDINGS.map((b) => (
          <article key={b.code} className="info-card">
            <h2 className="info-card-title">{b.code}</h2>
            <p className="info-card-desc">{b.address}</p>
          </article>
        ))}
      </div>
    </section>
  );
};