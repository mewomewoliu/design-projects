import React, { useState, useRef } from 'react';
import './Intro.css';

function Intro() {
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [autoplayVideo] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const videoRef = useRef(null);

  const toggleVideo = () => {
    const video = videoRef.current;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  return (
    <div className="hero">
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
