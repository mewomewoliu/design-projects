import React, { useEffect, useRef, useState } from 'react';
import './Blogs.css';

const MEDIUM_PROFILE = 'https://medium.com/@mewomewoliu';
const MEDIUM_FEED = 'https://medium.com/feed/@mewomewoliu';
const CARD_TONES = ['dark', 'white', 'red', 'blue'];
const DATE_FORMAT = new Intl.DateTimeFormat('en-SE', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function formatArticle(post) {
  const preview = document.createElement('template');
  preview.innerHTML = (post.description || post.content || '')
    .replace(/<\/(?:p|div|h[1-6]|li|blockquote|section|figure)>|<br\s*\/?>/gi, ' ');
  const text = preview.content.textContent.replace(/\s+/g, ' ').trim();
  const day = post.pubDate?.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);

  return {
    title: post.title,
    link: post.link,
    excerpt: text.length > 140 ? `${text.slice(0, 140).trimEnd()}…` : text,
    day,
    dateLabel: Number.isNaN(date.getTime()) ? '' : DATE_FORMAT.format(date),
  };
}

function ArticleFace({ post, decorative = false }) {
  const readLabel = <>Read on Medium <span aria-hidden="true">↗</span></>;

  return (
    <>
      <div className="article-card-meta">
        <span>Medium</span>
        {post.dateLabel && <time dateTime={post.day}>{post.dateLabel}</time>}
      </div>
      <div className="article-card-copy">
        <h2 className="article-card-title">{post.title}</h2>
        {post.excerpt && <p className="article-card-excerpt">{post.excerpt}</p>}
      </div>
      <div className="article-card-footer">
        {decorative ? (
          <span className="article-card-link">{readLabel}</span>
        ) : (
          <a className="article-card-link" href={post.link} target="_blank" rel="noopener noreferrer">
            {readLabel}
          </a>
        )}
      </div>
    </>
  );
}

function cardTilt(x) {
  return Math.max(-12, Math.min(12, x / 22));
}

function ArticleDeck({ posts }) {
  const [order, setOrder] = useState(() => posts.map((_, index) => index));
  const [dealt, setDealt] = useState(0);
  const [exiting, setExiting] = useState(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const [tones] = useState(() => shuffle(CARD_TONES));
  const drag = useRef(null);
  const frontCard = useRef(null);
  const count = posts.length;
  const remaining = order.length - dealt;
  const index = order[dealt];
  const activePost = posts[index];
  const canDraw = remaining > 0 && !isShuffling;
  const toneAt = i => tones[i % tones.length];

  const refill = animate => {
    const nextOrder = shuffle(order);
    if (count > 1 && nextOrder.every((id, position) => id === order[position])) {
      nextOrder.push(nextOrder.shift());
    }
    setOrder(nextOrder);
    setDealt(0);
    setIsShuffling(animate);
  };

  const drawCard = (direction, x = 0, y = 0) => {
    if (!canDraw || drag.current) return;

    const card = frontCard.current;
    if (card.contains(document.activeElement)) {
      card.parentElement.focus({ preventScroll: true });
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const travel = (window.innerWidth + card.offsetWidth) / 2;
      setExiting({
        index,
        style: {
          '--headline-length': activePost.title.length,
          '--exit-x': `${x}px`,
          '--exit-y': `${y}px`,
          '--exit-tilt': `${cardTilt(x)}deg`,
          '--exit-target-x': `${direction * travel}px`,
          '--exit-target-tilt': `${direction * 23}deg`,
        },
      });
    } else {
      setExiting(null);
      if (remaining === 1) {
        refill(false);
        return;
      }
    }

    setDealt(dealt + 1);
  };

  const finishExit = () => {
    setExiting(current => current === exiting ? null : current);
    if (remaining === 0) refill(true);
  };

  const startDrag = event => {
    if (!canDraw || drag.current || !event.isPrimary || event.button !== 0) return;
    if (event.target.closest('a') || !event.target.closest('.article-card')) return;

    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastMoveTime: event.timeStamp,
      velocity: 0,
      axis: null,
      width: frontCard.current.offsetWidth,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = event => {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const x = event.clientX - gesture.startX;
    const y = event.clientY - gesture.startY;

    if (!gesture.axis && Math.max(Math.abs(x), Math.abs(y)) >= 6) {
      gesture.axis = Math.abs(x) >= Math.abs(y) ? 'horizontal' : 'vertical';
    }
    if (gesture.axis !== 'horizontal') return;

    if (event.clientX !== gesture.lastX) {
      gesture.velocity = (event.clientX - gesture.lastX) / Math.max(1, event.timeStamp - gesture.lastMoveTime);
      gesture.lastX = event.clientX;
      gesture.lastMoveTime = event.timeStamp;
    }

    event.currentTarget.classList.add('article-deck-stage--dragging');
    const { style } = frontCard.current;
    style.setProperty('--drag-x', `${x}px`);
    style.setProperty('--drag-y', `${y * 0.6}px`);
    style.setProperty('--drag-tilt', `${cardTilt(x)}deg`);
  };

  const finishDrag = event => {
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return;
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    drag.current = null;
    event.currentTarget.classList.remove('article-deck-stage--dragging');
    const { style } = frontCard.current;
    style.removeProperty('--drag-x');
    style.removeProperty('--drag-y');
    style.removeProperty('--drag-tilt');

    const x = event.clientX - gesture.startX;
    const y = event.clientY - gesture.startY;
    const distance = Math.abs(x);
    const releaseThreshold = Math.min(56, Math.max(28, gesture.width * 0.1));
    const isFlick = distance >= 16 && event.timeStamp - gesture.lastMoveTime < 80 && Math.sign(x) * gesture.velocity > 0.35;

    if (event.type === 'pointerup' && gesture.axis === 'horizontal' && (distance >= releaseThreshold || isFlick)) {
      drawCard(Math.sign(x), x, y * 0.6);
    }
  };

  const handleKeys = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    drawCard(event.key === 'ArrowRight' ? -1 : 1);
  };

  const backs = order.slice(isShuffling ? dealt : dealt + 1).reverse();

  return (
    <section className="article-deck" aria-label="Medium articles" onKeyDown={handleKeys}>
      <div
        className="article-deck-stage"
        style={{ '--headline-length': activePost?.title.length }}
        data-swipeable={canDraw || undefined}
        tabIndex={0}
        role="group"
        aria-label="Article stack"
        aria-describedby="article-deck-hint"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
      >
        {backs.map((id, layer) => {
          const depth = remaining - layer - 1;
          return (
            <div
              key={id}
              className={`article-card article-card--back${isShuffling ? ' article-card--returning' : ''}`}
              data-tone={toneAt(id)}
              style={{
                '--card-depth': depth,
                '--card-side': depth % 2 ? 1 : -1,
                '--deal-order': layer,
              }}
              aria-hidden="true"
              onAnimationEnd={isShuffling && depth === 0 ? () => setIsShuffling(false) : undefined}
            />
          );
        })}
        {canDraw && (
          <article key={index} className="article-card article-card--front" data-tone={toneAt(index)} ref={frontCard}>
            <ArticleFace post={activePost} />
          </article>
        )}
        {exiting && (
          <div
            key={`exit-${exiting.index}`}
            className="article-card article-card--exiting"
            data-tone={toneAt(exiting.index)}
            style={exiting.style}
            aria-hidden="true"
            onAnimationEnd={finishExit}
          >
            <ArticleFace post={posts[exiting.index]} decorative />
          </div>
        )}
      </div>
      <div className="article-deck-position">
        <span className="article-deck-count" role="status">{isShuffling ? 'Shuffling cards…' : `${remaining} of ${count} remaining`}</span>
        <span id="article-deck-hint" className="article-deck-hint">Swipe, drag, or use arrow keys</span>
      </div>
    </section>
  );
}

function Blogs() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    const fetchPosts = async () => {
      try {
        const response = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(MEDIUM_FEED)}`,
          { signal: controller.signal }
        );
        if (!response.ok) return;

        const data = await response.json();
        if (data.status === 'ok' && Array.isArray(data.items)) {
          const articles = data.items.filter(post => post.title && /^https?:\/\//i.test(post.link));
          setPosts(articles.map(formatArticle));
        }
      } catch {
        // The profile link below is available when the feed fails to load.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchPosts();
    return () => controller.abort();
  }, []);

  if (loading) return <p className="blogs-state" role="status">Loading articles</p>;
  if (!posts.length) {
    return (
      <p className="blogs-state">
        The article feed is unavailable. <a href={MEDIUM_PROFILE} target="_blank" rel="noopener noreferrer">Browse articles on Medium ↗</a>
      </p>
    );
  }

  return <ArticleDeck posts={posts} />;
}

export default Blogs;
