import React, { useState, useEffect, useRef } from 'react';
import './Intro.css';

// ── Text scramble ───────────────────────────────────────────────────────────
const CHARS = '!<>-_\\/[]{}—=+*^?#';

function scramble(el, text) {
  let frame = 0;
  let rafId;
  const queue = text.split('').map((to) => ({
    to,
    start: Math.floor(Math.random() * 12),
    end: Math.floor(Math.random() * 16) + 14,
  }));

  const tick = () => {
    let out = '';
    let done = 0;
    queue.forEach(({ to, start, end }) => {
      if (frame >= end) {
        done++;
        out += to;
      } else if (frame >= start) {
        out += `<span class="scramble-char">${CHARS[Math.floor(Math.random() * CHARS.length)]}</span>`;
      } else {
        out += to;
      }
    });
    el.innerHTML = out;
    if (done < queue.length) {
      frame++;
      rafId = requestAnimationFrame(tick);
    }
  };
  tick();
  return () => cancelAnimationFrame(rafId);
}

const HEADLINE_START = 'Drive Research';
const HEADLINE_END = 'Design Code';

function Intro() {
  const [time, setTime] = useState('');
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [autoplayVideo] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const cancelRef = useRef(null);
  const videoRef = useRef(null);

  // Live Stockholm time
  useEffect(() => {
    const fmt = () =>
      new Date().toLocaleTimeString('en-SE', {
        timeZone: 'Europe/Stockholm',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    setTime(fmt());
    const id = setInterval(() => setTime(fmt()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => () => cancelRef.current?.(), []);

  const toggleVideo = () => {
    const video = videoRef.current;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  const handleMouseEnter = (event) => {
    if (!autoplayVideo) return;
    cancelRef.current?.();
    const text = event.currentTarget.firstElementChild;
    cancelRef.current = scramble(text, text.dataset.phrase);
  };

  const handleMouseLeave = (event) => {
    cancelRef.current?.();
    const text = event.currentTarget.firstElementChild;
    text.textContent = text.dataset.phrase;
  };

  return (
    <div className="hero">
      <div className="hero-stage">
        <div className="hero-copy hero-copy-start">
          <h1
            className="hero-phrase"
            aria-label={`${HEADLINE_START} ${HEADLINE_END}`}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <span data-phrase={HEADLINE_START} aria-hidden="true">{HEADLINE_START}</span>
          </h1>
          <p className="hero-lead">Mia is a Creative Designer</p>
        </div>

        <video
          ref={videoRef}
          className="hero-video"
          src="/media/videos/about-video.mp4"
          poster="/media/images/about-video-poster.jpg"
          width="834"
          height="1112"
          autoPlay={autoplayVideo}
          muted
          loop
          playsInline
          preload={autoplayVideo ? 'metadata' : 'none'}
          aria-hidden="true"
          onPlay={() => setIsVideoPlaying(true)}
          onPause={() => setIsVideoPlaying(false)}
        />

        <div className="hero-copy hero-copy-end">
          <p className="hero-phrase" aria-hidden="true" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
            <span data-phrase={HEADLINE_END}>{HEADLINE_END}</span>
            <span className="cursor-blink">_</span>
          </p>
          <div className="hero-meta">
            <span>[UI_Designer]</span>
            <span>[Creative_Designer]</span>
            <span>[Product_Designer]</span>
            <span>[AI_DESIGNER]</span>
            {time && <span className="hero-telemetry">{time} UTC+1</span>}
          </div>
        </div>
      </div>

      <button
        className="hero-video-toggle"
        type="button"
        aria-label={isVideoPlaying ? 'Pause background video' : 'Play background video'}
        onClick={toggleVideo}
      >
        <span aria-hidden="true">{isVideoPlaying ? 'Ⅱ' : '▶'}</span>
      </button>
    </div>
  );
}

export default Intro;
