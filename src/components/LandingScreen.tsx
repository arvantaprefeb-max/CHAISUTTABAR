import React, { useState } from 'react';
import { ArrowRight, MoreVertical, Volume2, VolumeX } from 'lucide-react';
import { HeartOutlineDoodle, KulhadCupDoodle, LeafSprigDoodle } from './CafeDoodles';
import { HERO_IMAGE } from '../data/officialMenu';
import type { SiteSettings } from '../types/menu';

interface LandingScreenProps {
  settings: SiteSettings;
  audioMuted?: boolean;
  onToggleMute?: () => void;
  onOpenMenu: () => void;
  onOpenSpecial: () => void;
  onOpenAdmin: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  settings,
  audioMuted = false,
  onToggleMute,
  onOpenMenu,
  onOpenSpecial,
  onOpenAdmin,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const heroSrc = settings.heroImageUrl || HERO_IMAGE;

  return (
    <div className="min-h-screen bg-[#F6EEDC] text-[#315C43] relative overflow-hidden flex flex-col">
      {/* Subtle top header with discreet sound mute and three-dot admin trigger */}
      <header className="relative z-20 flex items-center justify-between px-5 sm:px-8 pt-5 pb-2 max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2 text-[#315C43]">
          <KulhadCupDoodle className="w-7 h-7" />
          <span className="text-xs font-medium tracking-[0.14em] uppercase text-[#594638] whitespace-nowrap">
            Table Menu
          </span>
        </div>
        <div className="flex items-center gap-1">
          {settings.musicEnabled && onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#594638]/65 hover:text-[#315C43] hover:bg-[#315C43]/8 transition-colors cursor-pointer"
              aria-label={audioMuted ? 'Unmute café sound' : 'Mute café sound'}
              title={audioMuted ? 'Unmute sound' : 'Mute sound'}
            >
              {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#594638]/60 hover:text-[#315C43] hover:bg-[#315C43]/8 transition-colors cursor-pointer"
            aria-label="Admin menu"
            title="Café Admin"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Welcome Canvas — balanced on mobile and desktop */}
      <main className="relative z-10 flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full px-5 sm:px-8 py-6 pb-24 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Brand Copy & Primary Action */}
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-[#594638] text-xs font-medium tracking-[0.12em] uppercase">
                <LeafSprigDoodle className="w-5 h-5 text-[#315C43]" />
                <span>Independent Indian Café</span>
              </div>

              <h1 className="font-display font-bold text-[#315C43] leading-[1.03] tracking-tight text-[clamp(2.6rem,6vw,4.5rem)] [text-wrap:balance]">
                {settings.welcomeHeading || settings.cafeName}
              </h1>

              <p className="text-sm sm:text-base font-medium tracking-[0.06em] uppercase text-[#594638] max-w-lg leading-relaxed">
                {settings.tagline}
              </p>

              {settings.welcomeSubtext && (
                <p className="text-sm sm:text-base text-[#594638]/90 max-w-md leading-relaxed">
                  {settings.welcomeSubtext}
                </p>
              )}
            </div>

            {/* Prominent OPEN MENU button inspired by reference design */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onOpenMenu}
                className="group inline-flex items-center gap-4 pl-7 pr-2.5 py-2.5 min-h-[54px] rounded-full bg-[#315C43] text-[#F6EEDC] font-medium text-sm tracking-[0.08em] uppercase shadow-md shadow-[#315C43]/20 hover:bg-[#244532] active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>Open Menu</span>
                <span className="w-9 h-9 rounded-full bg-[#F6EEDC] text-[#315C43] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </button>

              {settings.cafeHours && (
                <span className="text-xs text-[#594638] whitespace-nowrap">
                  {settings.cafeHours}
                </span>
              )}
            </div>

            {/* Today's Special Teaser Card */}
            {settings.todaySpecialEnabled && settings.todaySpecialTitle && (
              <div className="pt-4">
                <button
                  type="button"
                  onClick={onOpenSpecial}
                  className="w-full max-w-md text-left bg-white/95 hover:bg-white rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase text-[#594638]">
                      <span>Today’s Special</span>
                      <HeartOutlineDoodle className="w-3.5 h-3.5 text-[#D8B96C]" />
                    </div>
                    <p className="font-display text-base sm:text-lg font-semibold text-[#315C43] leading-snug">
                      {settings.todaySpecialTitle}
                    </p>
                    <p className="text-xs text-[#594638]/85 line-clamp-1">
                      {settings.todaySpecialPrice
                        ? `${settings.todaySpecialPrice} · ${settings.todaySpecialDescription}`
                        : settings.todaySpecialDescription}
                    </p>
                  </div>
                  <span className="w-10 h-10 shrink-0 rounded-full bg-[#D8B96C]/35 text-[#315C43] flex items-center justify-center group-hover:bg-[#D8B96C] transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Warm Editorial Hero Photograph */}
          <div className="lg:col-span-6 relative animate-fade-up [animation-delay:80ms]">
            <div className="relative aspect-[4/3] w-full rounded-[2rem] overflow-hidden bg-[#EDE2C9] shadow-lg shadow-[#594638]/10">
              {!imgFailed && heroSrc ? (
                <img
                  src={heroSrc}
                  alt="Steaming kulhad masala chai and golden butter maska bun at Chai Sutta Bar"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#A6B58A]/25 text-[#315C43] p-8 text-center">
                  <KulhadCupDoodle className="w-20 h-20 mb-3" />
                  <p className="font-display text-xl font-semibold">Freshly brewed kulhad chai</p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#315C43]/35 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-[#F6EEDC]">
                <p className="font-display text-lg sm:text-xl font-medium drop-shadow-sm">
                  Freshly brewed, always warm
                </p>
                <span className="text-xs tracking-[0.08em] uppercase bg-[#315C43]/75 backdrop-blur-sm px-3 py-1 rounded-full whitespace-nowrap">
                  22 Categories
                </span>
              </div>
            </div>

            {/* Delicate botanical accent */}
            <LeafSprigDoodle className="hidden sm:block absolute -top-7 -right-6 w-20 h-20 text-[#A6B58A]/70 rotate-12 pointer-events-none" />
            <LeafSprigDoodle className="hidden sm:block absolute -bottom-7 -left-6 w-16 h-16 text-[#315C43]/25 -rotate-45 pointer-events-none" />
          </div>
        </div>
      </main>
    </div>
  );
};
