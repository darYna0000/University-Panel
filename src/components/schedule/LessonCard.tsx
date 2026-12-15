import React, { useState } from 'react';
import { LessonItem, LessonType, WeekParity } from '../../types/schedule';
import { ChevronRightIcon, LinkChainIcon, PinIcon } from '../common/Icons';
import './LessonCard.css';

interface LessonCardProps {
  lesson: LessonItem;
  alternateLesson?: LessonItem;
}

const LESSON_TYPE_LABELS: Record<LessonType, string> = {
  lecture: 'Лекція',
  practice: 'Практика',
  lab: 'Лабораторна',
  exam: 'Екзамен',
};

const PARITY_LABELS: Record<WeekParity, string> = {
  numerator: 'чисельник',
  denominator: 'знаменник',
};

const PARITY_LABELS_CAP: Record<WeekParity, string> = {
  numerator: 'Чисельник',
  denominator: 'Знаменник',
};

export const LessonCard: React.FC<LessonCardProps> = ({ lesson, alternateLesson }) => {
  const [altExpanded, setAltExpanded] = useState(false);

  const typeParts = [LESSON_TYPE_LABELS[lesson.lessonType]];
  if (lesson.weekParity !== 'both') {
    typeParts.push(PARITY_LABELS[lesson.weekParity]);
  }
  if (lesson.subgroup !== 0) {
    typeParts.push(`${lesson.subgroup} підгрупа`);
  }

  return (
    <article className="lesson-card">
      <div className="lesson-time-col">
        <span className="lesson-start">{lesson.startTime}</span>
        <span className="lesson-end">{lesson.endTime}</span>
        <span className="lesson-pair-num">{lesson.pairNumber} пара</span>
      </div>

      <div className="lesson-content-col">
        <div className="lesson-meta-type">{typeParts.join(' · ')}</div>
        <h3 className="lesson-subject">{lesson.subject}</h3>

        <div className="lesson-teacher-place">
          <span>{lesson.teacher}</span>
          <span>·</span>
          <span className="lesson-place-inline">
            <PinIcon size={13} />
            <span>
              {lesson.building}, {lesson.room}
            </span>
          </span>
        </div>

        {lesson.materials.length > 0 && (
          <div className="lesson-links">
            {lesson.materials.map((mat) => (
              <a
                key={mat.id}
                href={mat.url}
                target="_blank"
                rel="noopener noreferrer"
                className="lesson-link"
              >
                <LinkChainIcon size={13} />
                <span>{mat.label}</span>
              </a>
            ))}
          </div>
        )}

        {alternateLesson && alternateLesson.weekParity !== 'both' && (
          <div className="lesson-alt-wrap">
            <button
              type="button"
              className="lesson-alt-toggle"
              onClick={() => setAltExpanded((prev) => !prev)}
            >
              <span
                className={`lesson-alt-chevron ${
                  altExpanded ? 'lesson-alt-chevron--open' : ''
                }`}
              >
                <ChevronRightIcon size={14} />
              </span>
              <span className="lesson-alt-preview">
                {PARITY_LABELS_CAP[alternateLesson.weekParity]} · {alternateLesson.subject}
              </span>
            </button>

            {altExpanded && (
              <div className="lesson-alt-details">
                <div className="lesson-meta-type">
                  {LESSON_TYPE_LABELS[alternateLesson.lessonType]} ·{' '}
                  {PARITY_LABELS[alternateLesson.weekParity]}
                </div>
                <div className="lesson-alt-subject">{alternateLesson.subject}</div>
                <div className="lesson-teacher-place">
                  <span>{alternateLesson.teacher}</span>
                  <span>·</span>
                  <span>
                    {alternateLesson.building}, {alternateLesson.room}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};