'use client';

import { useMemo, useState, Fragment, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, Share2, Check, X, Clock, Users } from 'lucide-react';
import AdminExhaustedModal from './AdminExhaustedModal';

interface TimeSlot {
  day: number;
  start: string;
  end: string;
}

interface Tutor {
  id: string;
  name: string;
  color: string;
  bgColor: string;
  borderColor: string;
  profileImage: string;
  schedule: TimeSlot[];
}

const LEVEL_THEMES = {
  기초: {
    bgColor: 'rgba(34, 160, 107, 0.1)',
    borderColor: 'rgba(34, 160, 107, 0.25)',
    accentColor: '#22a06b',
    color: '#1b7a52',
  },
  초급: {
    bgColor: 'rgba(59, 130, 246, 0.1)',
    borderColor: 'rgba(59, 130, 246, 0.25)',
    accentColor: '#3b82f6',
    color: '#2563eb',
  },
  중급: {
    bgColor: 'rgba(139, 92, 246, 0.1)',
    borderColor: 'rgba(139, 92, 246, 0.25)',
    accentColor: '#8b5cf6',
    color: '#6d28d9',
  },
} as const;

type LessonLevel = keyof typeof LEVEL_THEMES;
type GroupStatus = '모집중' | '마감';

const LEVELS = ['전체', '기초', '초급', '중급'] as const;
type LevelFilter = (typeof LEVELS)[number];

interface GroupLesson {
  id: string;
  title: string;
  level: LessonLevel;
  status: GroupStatus;
  schedule: TimeSlot[];
}

interface TutorBlock {
  id: string;
  tutorName: string;
  profileImage: string;
  color: string;
  bgColor: string;
  borderColor: string;
  timeText: string;
  startSlot: number;
  endSlot: number;
  col: number;
  colTotal: number;
  hasTopOverlap: boolean;
}

interface GroupBlock {
  id: string;
  groupId: string;
  day: number;
  title: string;
  level: LessonLevel;
  status: GroupStatus;
  color: string;
  bgColor: string;
  borderColor: string;
  accentColor: string;
  timeText: string;
  startSlot: number;
  endSlot: number;
  col: number;
  colTotal: number;
  tutor: Tutor | null;
}

const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const FULL_DAYS = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
const START_HOUR = 10;
const END_HOUR = 22;
const SLOT_HEIGHT = 30;
const TIME_COL_W = 48;
const HEADER_H = 40;

const timeToSlots = (timeStr: string) => {
  const [h, m] = timeStr.split(':').map(Number);
  return (h - START_HOUR) * 2 + m / 30;
};

const fmt = (h: number, m: number) =>
  `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

function UnifiedScheduleContent() {
  const searchParams = useSearchParams();
  const isShared = searchParams.get('share') === 'true';

  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<LevelFilter>('전체');
  const [selectedGroup, setSelectedGroup] = useState<GroupBlock | null>(null);
  const [copied, setCopied] = useState(false);

  // Easter egg state for Admin Modal (Triple tap on Sunday header)
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [sundayTapCount, setSundayTapCount] = useState(0);
  const [lastSundayTapTime, setLastSundayTapTime] = useState(0);

  const handleSundayHeaderTap = () => {
    const now = Date.now();
    if (now - lastSundayTapTime < 1500) {
      const newCount = sundayTapCount + 1;
      setSundayTapCount(newCount);
      if (newCount >= 3) {
        setIsAdminModalOpen(true);
        setSundayTapCount(0);
        setLastSundayTapTime(0);
        return;
      }
    } else {
      setSundayTapCount(1);
    }
    setLastSundayTapTime(now);
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?share=true`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy share link:', err);
    }
  };

  const tutors: Tutor[] = useMemo(() => [
    {
      id: 'miku',
      name: '미쿠 센세',
      color: '#0f93e0',
      bgColor: 'rgba(15, 147, 224, 0.065)',
      borderColor: 'rgba(15, 147, 224, 0.2)',
      profileImage: '/img/miku.png',
      schedule: [
        { day: 0, start: '10:00', end: '22:00' },
        { day: 1, start: '10:00', end: '17:00' },
        { day: 2, start: '10:00', end: '17:00' },
        { day: 3, start: '10:00', end: '22:00' },
        { day: 4, start: '10:00', end: '22:00' },
        { day: 5, start: '10:00', end: '16:00' },
      ],
    },
    {
      id: 'ayumi',
      name: '아유미 센세',
      color: '#ff9500',
      bgColor: 'rgba(255, 149, 0, 0.08)',
      borderColor: 'rgba(255, 149, 0, 0.24)',
      profileImage: '/img/ayumi.png',
      schedule: [
        { day: 1, start: '17:00', end: '22:00' },
        { day: 2, start: '17:00', end: '22:00' },
        { day: 5, start: '16:00', end: '19:00' },
      ],
    },
  ], []);

  const groups: GroupLesson[] = useMemo(() => [
    // ---------------- 화요일 (day: 1) ----------------
    {
      id: 'tue-18',
      title: '중급 회화',
      level: '중급',
      status: '모집중',
      schedule: [{ day: 1, start: '18:00', end: '19:00' }],
    },
    {
      id: 'tue-19',
      title: '초급 회화',
      level: '초급',
      status: '모집중',
      schedule: [{ day: 1, start: '19:00', end: '20:00' }],
    },
    {
      id: 'tue-20',
      title: '기초 문법',
      level: '기초',
      status: '모집중',
      schedule: [{ day: 1, start: '20:00', end: '21:00' }],
    },

    // ---------------- 수요일 (day: 2) ----------------
    {
      id: 'wed-11',
      title: '기초 문법',
      level: '기초',
      status: '모집중',
      schedule: [{ day: 2, start: '11:00', end: '12:00' }],
    },
    {
      id: 'wed-19',
      title: '중급 회화',
      level: '중급',
      status: '모집중',
      schedule: [{ day: 2, start: '19:00', end: '20:00' }],
    },
    {
      id: 'wed-20',
      title: '초급 회화',
      level: '초급',
      status: '모집중',
      schedule: [{ day: 2, start: '20:00', end: '21:00' }],
    },

    // ---------------- 금요일 (day: 4) ----------------
    {
      id: 'fri-18',
      title: '중급 회화',
      level: '중급',
      status: '모집중',
      schedule: [{ day: 4, start: '18:00', end: '19:00' }],
    },
  ], []);

  const totalSlots = (END_HOUR - START_HOUR) * 2;

  const groupBlocksByDay: GroupBlock[][] = useMemo(() => {
    const days: GroupBlock[][] = Array.from({ length: 7 }, () => []);

    groups.forEach(group => {
      const theme = LEVEL_THEMES[group.level];

      group.schedule.forEach((slot, slotIndex) => {
        const startSlot = timeToSlots(slot.start);
        const endSlot = timeToSlots(slot.end);

        const matchedTutor =
          tutors.find(tutor =>
            tutor.schedule.some(
              tSlot =>
                tSlot.day === slot.day &&
                timeToSlots(tSlot.start) <= startSlot &&
                timeToSlots(tSlot.end) >= endSlot
            )
          ) ?? null;

        days[slot.day].push({
          id: `${group.id}-${slot.day}-${slotIndex}`,
          groupId: group.id,
          day: slot.day,
          title: group.title,
          level: group.level,
          status: group.status,
          color: theme.color,
          bgColor: theme.bgColor,
          borderColor: theme.borderColor,
          accentColor: theme.accentColor,
          timeText: `${slot.start}~${slot.end}`,
          startSlot,
          endSlot,
          col: 0,
          colTotal: 1,
          tutor: matchedTutor,
        });
      });
    });

    days.forEach(dayBlocks => {
      for (let i = 0; i < dayBlocks.length; i++) {
        for (let j = i + 1; j < dayBlocks.length; j++) {
          const a = dayBlocks[i];
          const b = dayBlocks[j];
          if (a.startSlot < b.endSlot && a.endSlot > b.startSlot) {
            b.col = Math.max(b.col, a.col + 1);
            const total = Math.max(a.colTotal, b.col + 1);
            a.colTotal = total;
            b.colTotal = total;
          }
        }
      }
    });

    return days;
  }, [groups, tutors]);

  const tutorBlocksByDay: TutorBlock[][] = useMemo(() => {
    const days: TutorBlock[][] = Array.from({ length: 7 }, () => []);

    tutors.forEach(tutor => {
      tutor.schedule.forEach(slot => {
        const startSlot = timeToSlots(slot.start);
        const endSlot = timeToSlots(slot.end);

        const hasTopOverlap = groupBlocksByDay[slot.day].some(
          gb => gb.startSlot < startSlot + 2 && gb.endSlot > startSlot
        );

        days[slot.day].push({
          id: `${tutor.id}-${slot.day}`,
          tutorName: tutor.name,
          profileImage: tutor.profileImage,
          color: tutor.color,
          bgColor: tutor.bgColor,
          borderColor: tutor.borderColor,
          timeText: `${slot.start}~${slot.end}`,
          startSlot,
          endSlot,
          col: 0,
          colTotal: 1,
          hasTopOverlap,
        });
      });
    });

    days.forEach(dayBlocks => {
      dayBlocks.sort((a, b) => a.startSlot - b.startSlot);
      for (let i = 0; i < dayBlocks.length; i++) {
        for (let j = i + 1; j < dayBlocks.length; j++) {
          if (dayBlocks[j].startSlot < dayBlocks[i].endSlot) {
            const group = [dayBlocks[i], dayBlocks[j]];
            group.forEach((b, idx) => {
              b.col = idx;
              b.colTotal = group.length;
            });
          }
        }
      }
    });

    return days;
  }, [tutors, groupBlocksByDay]);

  const timeRows = Array.from({ length: totalSlots + 1 }, (_, i) => ({
    hour: START_HOUR + Math.floor(i / 2),
    min: (i % 2) * 30,
    isHour: i % 2 === 0,
  }));

  const gridTemplateColumns = `${TIME_COL_W}px repeat(${DAYS.length}, 1fr)`;
  const gridTemplateRows = `${HEADER_H}px repeat(${totalSlots + 1}, ${SLOT_HEIGHT}px)`;

  return (
    <main>
      <div className="sch-page">
        <div className="sch-header">
          <div className={`sch-title-wrapper ${isShared ? 'no-back' : ''}`}>
            {!isShared && (
              <Link href="/" className="sch-back-button" aria-label="이전 페이지로 이동">
                <ChevronLeft size={24} />
              </Link>
            )}
            <h1 className="sch-title">운영 시간표</h1>
            <button
              type="button"
              className={`sch-share-button ${copied ? 'copied' : ''}`}
              onClick={handleShare}
              aria-label="공유 링크 복사"
            >
              {copied ? (
                <>
                  <Check size={14} />
                  <span>복사됨!</span>
                </>
              ) : (
                <>
                  <Share2 size={14} />
                  <span>공유</span>
                </>
              )}
            </button>
          </div>
          <p className="sch-notice">
            좌우 스크롤로 전체 요일을 확인하세요.<br />
            그룹레슨을 누르면 상세 정보를 확인할 수 있습니다.
          </p>

          {/* Level Filter Bar */}
          <div className="sch-filter-bar">
            {LEVELS.map(lvl => {
              const theme = lvl !== '전체' ? LEVEL_THEMES[lvl] : null;
              const isActive = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  className={`sch-filter-btn ${isActive ? 'active' : ''}`}
                  onClick={() => setSelectedLevel(lvl)}
                >
                  {theme && (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        backgroundColor: theme.accentColor,
                        marginRight: 6,
                      }}
                    />
                  )}
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="sch-scroll-area">
          <div
            className="sch-grid"
            style={{ gridTemplateColumns, gridTemplateRows }}
          >
            <div className="sch-corner" style={{ gridRow: 1, gridColumn: 1 }} />

            {DAYS.map((day, di) => (
              <div
                key={day}
                className={`sch-day-header${di === 5 ? ' saturday' : di === 6 ? ' sunday' : ''}${hoveredCol === di ? ' highlighted' : ''}`}
                style={{
                  gridRow: 1,
                  gridColumn: di + 2,
                  userSelect: 'none',
                }}
                onClick={di === 6 ? handleSundayHeaderTap : undefined}
              >
                {day}
              </div>
            ))}

            {/* Time labels + row cells */}
            {timeRows.map(({ hour, min, isHour }, i) => (
              <Fragment key={`row-${i}`}>
                <div
                  className={`sch-time-label${isHour ? ' on-hour' : ''}${hoveredRow === i ? ' highlighted' : ''}`}
                  style={{
                    gridRow: i + 2,
                    gridColumn: 1,
                    userSelect: 'none',
                  }}
                >
                  {isHour && <span>{fmt(hour, min)}</span>}
                </div>
                {DAYS.map((_, di) => (
                  <div
                    key={`cell-${i}-${di}`}
                    className={`sch-cell${isHour ? ' on-hour' : ''}${di === 6 && i < totalSlots ? ' sunday-col' : ''}${hoveredCol === di ? ' col-highlighted' : ''}${hoveredRow === i ? ' row-highlighted' : ''}`}
                    style={{ gridRow: i + 2, gridColumn: di + 2 }}
                    onMouseEnter={() => {
                      setHoveredCol(di);
                      setHoveredRow(i);
                    }}
                    onMouseLeave={() => {
                      setHoveredCol(null);
                      setHoveredRow(null);
                    }}
                  />
                ))}
              </Fragment>
            ))}

            {/* Background Layer: Tutor Operating Hours */}
            {DAYS.map((_, di) =>
              tutorBlocksByDay[di].map(block => {
                const topRow = block.startSlot + 2;
                const rowSpan = block.endSlot - block.startSlot;
                const pct = 100 / block.colTotal;
                const left = `calc(${block.col * pct}% + 1px)`;
                const width = `calc(${pct}% - 2px)`;

                return (
                  <div
                    key={block.id}
                    className="sch-block sch-tutor-block"
                    style={{
                      gridRow: `${topRow} / span ${rowSpan}`,
                      gridColumn: di + 2,
                      left,
                      width,
                      backgroundColor: block.bgColor,
                      borderColor: block.borderColor,
                      borderLeftColor: block.color,
                      color: block.color,
                    }}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const y = e.clientY - rect.top;
                      const slotOffset = Math.floor(y / SLOT_HEIGHT);
                      setHoveredCol(di);
                      setHoveredRow(block.startSlot + slotOffset);
                    }}
                    onMouseLeave={() => {
                      setHoveredCol(null);
                      setHoveredRow(null);
                    }}
                  >
                    {!block.hasTopOverlap && (
                      <div className="sch-block-inner top">
                        <div className="sch-tutor-header-row">
                          <div className="sch-block-avatar">
                            <Image
                              src={block.profileImage}
                              alt={block.tutorName}
                              width={18}
                              height={18}
                              className="sch-avatar-img"
                            />
                          </div>
                          <span className="sch-block-name">{block.tutorName}</span>
                        </div>
                        <span className="sch-block-time">{block.timeText}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Foreground Layer: Minimal Group Lesson Cards */}
            {DAYS.map((_, di) =>
              groupBlocksByDay[di].map(block => {
                const topRow = block.startSlot + 2;
                const rowSpan = block.endSlot - block.startSlot;
                const pct = 100 / block.colTotal;
                const left = `calc(${block.col * pct}% + 8px)`;
                const width = `calc(${pct}% - 11px)`;
                const isDimmed = selectedLevel !== '전체' && block.level !== selectedLevel;
                const isClosed = block.status === '마감';

                return (
                  <button
                    key={block.id}
                    type="button"
                    className={`sch-group-card${isDimmed ? ' dimmed' : ''}${isClosed ? ' closed' : ''}`}
                    style={{
                      gridRow: `${topRow} / span ${rowSpan}`,
                      gridColumn: di + 2,
                      left,
                      width,
                    }}
                    onClick={() => setSelectedGroup(block)}
                    aria-label={`${FULL_DAYS[block.day]} ${block.timeText} ${block.title} (${block.status}) 상세보기`}
                  >
                    <div className="sch-group-card-top">
                      <span
                        className="sch-group-status-dot"
                        style={{
                          backgroundColor: isClosed ? '#d1d5db' : block.accentColor,
                        }}
                        aria-hidden="true"
                      />
                      <span className="sch-group-card-title">{block.title}</span>
                    </div>
                    <span className="sch-group-card-time">{block.timeText}</span>
                  </button>
                );
              })
            )}

            {/* Sunday holiday overlay */}
            <div
              className="sch-holiday"
              style={{
                gridRow: `2 / span ${totalSlots}`,
                gridColumn: 8,
              }}
            >
              정기휴무
            </div>

            {/* Active Crosshair Guides */}
            {hoveredCol !== null && (
              <div
                className="sch-col-guide"
                style={{
                  gridRow: `2 / span ${totalSlots + 1}`,
                  gridColumn: hoveredCol + 2,
                }}
              />
            )}
            {hoveredRow !== null && (
              <div
                className="sch-row-guide"
                style={{
                  gridRow: hoveredRow + 2,
                  gridColumn: `2 / span ${DAYS.length}`,
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Group Lesson Detail Dialog */}
      {selectedGroup && (
        <div
          className="sch-modal-overlay"
          onClick={() => setSelectedGroup(null)}
        >
          <div
            className="sch-modal-content sch-group-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-modal-title"
          >
            <button
              type="button"
              className="close-btn"
              onClick={() => setSelectedGroup(null)}
              aria-label="닫기"
            >
              <X size={20} />
            </button>

            <div className="sch-group-modal-badges">
              <span
                className="sch-level-pill"
                style={{
                  backgroundColor: selectedGroup.bgColor,
                  color: selectedGroup.color,
                  borderColor: selectedGroup.borderColor,
                }}
              >
                {selectedGroup.level}
              </span>
              <span
                className={`sch-status-pill ${selectedGroup.status === '마감' ? 'closed' : 'open'}`}
              >
                <span className="dot" />
                {selectedGroup.status}
              </span>
            </div>

            <h2 id="group-modal-title" className="sch-modal-title sch-group-modal-title">
              {selectedGroup.title}
            </h2>

            <div className="sch-group-detail-card">
              <div className="detail-row">
                <div className="detail-label">
                  <Clock size={14} />
                  <span>수업 시간</span>
                </div>
                <div className="detail-value">
                  매주 {FULL_DAYS[selectedGroup.day]} {selectedGroup.timeText}
                </div>
              </div>

              <div className="detail-row">
                <div className="detail-label">
                  <Users size={14} />
                  <span>진행 방식</span>
                </div>
                <div className="detail-value">그룹레슨</div>
              </div>

              {selectedGroup.tutor && (
                <div className="detail-row">
                  <div className="detail-label">
                    <span className="detail-tutor-avatar">
                      <Image
                        src={selectedGroup.tutor.profileImage}
                        alt={selectedGroup.tutor.name}
                        width={18}
                        height={18}
                        className="avatar-img"
                      />
                    </span>
                    <span>담당 센세</span>
                  </div>
                  <div
                    className="detail-value"
                    style={{ color: selectedGroup.tutor.color }}
                  >
                    {selectedGroup.tutor.name}
                  </div>
                </div>
              )}
            </div>

            <p className="sch-group-modal-notice">
              참여 신청 및 문의는 "당근 또는 카카오톡"으로 부탁드립니다.<br />
            </p>

            <button
              type="button"
              className="sch-group-modal-confirm"
              onClick={() => setSelectedGroup(null)}
            >
              확인
            </button>
          </div>
        </div>
      )}

      <AdminExhaustedModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
      />
    </main>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={null}>
      <UnifiedScheduleContent />
    </Suspense>
  );
}
