import React from 'react';

interface DoodleProps {
  className?: string;
}

export const LeafSprigDoodle: React.FC<DoodleProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 54C20 40 34 26 52 12"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M22 42C16 36 16 26 24 22C28 30 28 38 22 42Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M32 32C30 22 36 14 46 14C46 24 40 30 32 32Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M32 36C40 34 48 38 50 46C40 46 34 42 32 36Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

export const KulhadCupDoodle: React.FC<DoodleProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <path
      d="M18 14C18 11 20 10 20 7M24 14C24 11 26 10 26 7M30 14C30 11 32 10 32 7"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M13 19H35L31.5 39C31.2 40.7 29.7 42 28 42H20C18.3 42 16.8 40.7 16.5 39L13 19Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M14.5 24.5H33.5" stroke="currentColor" strokeWidth="1.1" strokeDasharray="2 2.5" />
    <ellipse cx="24" cy="19" rx="11" ry="2.2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export const HeartOutlineDoodle: React.FC<DoodleProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M14 23C14 23 5 17.5 5 10.6C5 7.4 7.5 5 10.4 5C12.2 5 13.4 5.9 14 7.1C14.6 5.9 15.8 5 17.6 5C20.5 5 23 7.4 23 10.6C23 17.5 14 23 14 23Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const CategoryDoodle: React.FC<{ iconKey: string; className?: string }> = ({
  iconKey,
  className = 'w-8 h-8',
}) => {
  switch (iconKey) {
    case 'cup':
      return <KulhadCupDoodle className={className} />;
    case 'coffee':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 20H32V30C32 35.5 27.5 40 22 40H21C15.5 40 11 35.5 11 30V20Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M32 23H35C37.8 23 40 25.2 40 28C40 30.8 37.8 33 35 33H32" stroke="currentColor" strokeWidth="1.5" />
          <path d="M17 15C17 12.5 19 11.5 19 9M25 15C25 12.5 27 11.5 27 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'glass':
    case 'shake':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M16 14H32L29.5 40H18.5L16 14Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 14L27 6L33 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17.5 23C20.5 21 27.5 25 30.5 23" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'citrus':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="13" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="9" stroke="currentColor" strokeWidth="1.1" strokeDasharray="3 2" />
          <path d="M24 15V33M15 24H33" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'bowl':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M9 22H39C39 31.4 32.3 38 24 38C15.7 38 9 31.4 9 22Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M17 17C19 14 22 14 24 17C26 14 29 14 31 17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M18 41H30" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'dumpling':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 31C10 21 16 14 24 14C32 14 38 21 38 31C38 34 34 36 24 36C14 36 10 34 10 31Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M24 14V24M18 16L21 24M30 16L27 24" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'pizza':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 9L38 35C30 39 18 39 10 35L24 9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12.5 31C19.5 34.5 28.5 34.5 35.5 31" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="24" cy="21" r="2" fill="currentColor" />
          <circle cx="19" cy="27" r="1.8" fill="currentColor" />
          <circle cx="28" cy="28" r="1.8" fill="currentColor" />
        </svg>
      );
    case 'sandwich':
    case 'bun':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 25C10 18 16 14 24 14C32 14 38 18 38 25H10Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11 29C15 31 19 27 24 29C29 31 33 27 37 29" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M11 33H37C37 35.2 35.2 37 33 37H15C12.8 37 11 35.2 11 33Z" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'burger':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 22C10 15.5 16 11 24 11C32 11 38 15.5 38 22H10Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 27H40" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M11 31H37V34C37 36.2 35.2 38 33 38H15C12.8 38 11 36.2 11 34V31Z" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'fries':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 22L17 39H31L33 22H15Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 22V12M22 22V9M26 22V11M30 22V14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'wrap':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M14 34L28 12C31 10 36 13 34 17L20 38C16 40 12 37 14 34Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M22 24L29 29" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'cake':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="21" width="26" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11 27C15 29 19 25 24 27C29 29 33 25 37 27" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="24" cy="17" r="3" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    default:
      return <LeafSprigDoodle className={className} />;
  }
};
