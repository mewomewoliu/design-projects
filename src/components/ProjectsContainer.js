import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import posthog from 'posthog-js';
import { saveScroll, restoreScroll } from '../hooks/useScrollRestoration';
import ProjectModel from '../models/ProjectModel';
import ProjectPresenter from '../presenters/ProjectPresenter';
import './ProjectsContainer.css';

const DESIGN_QUOTES = [
  { text: 'Details are not the details.\nThey make the design.', attr: '— Charles Eames' },
  { text: 'Less,\nbut better.', attr: '— Dieter Rams' },
  { text: 'Good design is\nas little design\nas possible.', attr: '— Dieter Rams' },
  { text: 'Design is not\nhow it looks.\nDesign is how\nit works.', attr: '— Steve Jobs' },
  { text: 'Simplicity is the\nultimate sophistication.', attr: '— Leonardo da Vinci' },
  { text: 'Form follows\nfunction.', attr: '— Louis Sullivan' },
];

const GO_BANANA_PROJECT_ID = 'go-banana';

const CATEGORIES = [
  { key: 'client', label: 'Selected Work', indexLabel: 'Selected Work index', firstProjectId: GO_BANANA_PROJECT_ID },
  {
    key: 'creative',
    label: 'OpenProcessing',
    indexLabel: 'OpenProcessing index',
    layout: [
      'project-full',
      'project-half', 'project-regular',
      'project-regular', 'project-half',
      'project-regular', 'project-regular', 'project-regular',
    ],
  },
];

function getCategoryProjects(projects, category) {
  const categoryProjects = projects.filter(project =>
    project.category === category.key && project.id !== category.firstProjectId
  );
  const firstProject = projects.find(project => project.id === category.firstProjectId);
  return firstProject ? [firstProject, ...categoryProjects] : categoryProjects;
}

function getQuote(projectId) {
  const hash = String(projectId).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return DESIGN_QUOTES[hash % DESIGN_QUOTES.length];
}

function ProjectPlaceholder({ projectId }) {
  const quote = getQuote(projectId);
  return (
    <div className="project-placeholder">
      <span className="project-placeholder-mark">◼</span>
      <blockquote className="project-placeholder-quote">
        {quote.text.split('\n').map((line, i) => (
          <span key={i}>{line}<br /></span>
        ))}
      </blockquote>
      <cite className="project-placeholder-attr">{quote.attr}</cite>
    </div>
  );
}

function ProjectMedia({ project, src, poster, hasError, onMediaError }) {
  if (hasError && !poster) return <ProjectPlaceholder projectId={project.id} />;

  if (hasError || project.type === 'image') {
    const imageSrc = hasError ? poster : src;
    return (
      <img
        src={imageSrc}
        alt=""
        loading="lazy"
        onError={() => onMediaError(imageSrc)}
        className="project-image"
      />
    );
  }

  return (
    <video
      key={src}
      src={src}
      className={project.containVideo ? 'project-video-contain' : undefined}
      poster={poster}
      muted
      loop
      playsInline
      preload={src === project.mobileSrc ? 'auto' : 'metadata'}
      onError={() => onMediaError(src)}
    />
  );
}

function WorkCard({ project, src, poster, layoutClass, refCallback, hasError, onMediaError, onProjectClick, onTagClick, showDetails }) {
  const [name, year] = project.alt.split(/\s*\|\|\|\s*/);
  const [title, description] = name.split(': ', 2);
  const featured = project.id === GO_BANANA_PROJECT_ID;

  return (
    <article className={`work-card ${layoutClass}${featured ? ' work-card--featured' : ''}${showDetails ? ' work-card--details' : ''}`}>
      <Link
        to={`/case-study/${project.id}`}
        id={`project-${project.id}`}
        className="project-link work-card-link"
        aria-label={[name, year].filter(Boolean).join(' · ')}
        state={{ fromPortfolio: true }}
        onClick={() => onProjectClick(project, layoutClass)}
      >
        <div className="work-card-media project-reveal" ref={refCallback} data-project-id={project.id}>
          <ProjectMedia
            project={project}
            src={src}
            poster={poster}
            hasError={hasError}
            onMediaError={onMediaError}
          />
        </div>
        <div className="work-card-caption">
          <h3 className="work-card-title">{title}</h3>
          <p className="work-card-meta">{[description || project.tags[0], year].filter(Boolean).join(' · ')}</p>
        </div>
      </Link>
      <div className="work-card-tags">
        {project.tags.map(tag => (
          <button key={tag} type="button" className="pli-tag-btn" onClick={() => onTagClick(tag)}>[{tag}]</button>
        ))}
      </div>
    </article>
  );
}

function ProjectsContainer({ selectedTag }) {
  const [projects, setProjects] = useState([]);
  const projectRefs = useRef(new Map());
  const indexItemRefs = useRef({});
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [mediaErrors, setMediaErrors] = useState({});
  const [activeProjectId, setActiveProjectId] = useState(null);
  const { key: locationKey } = useLocation();

  useEffect(() => {
    const model = new ProjectModel();
    const presenter = new ProjectPresenter(model, {
      renderProjects: (data) => {
        setProjects(data);
      }
    });
    presenter.presentProjects();

    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Restore saved scroll after projects are in the DOM
  useEffect(() => {
    if (projects.length === 0) return;
    restoreScroll(locationKey);
  }, [projects, locationKey]);

  // Drive crop and playback near the viewport, including after a source fails over.
  useEffect(() => {
    let frameId = null;
    const visibleFrames = new Set();

    const updateCrops = () => {
      frameId = null;
      const viewportHeight = window.innerHeight;
      const scrollOffset = window.scrollY + document.body.scrollTop;
      const revealDistance = viewportHeight * (isMobile ? 0.32 : 0.52);

      const crops = Array.from(visibleFrames, frame => {
        const { top } = frame.getBoundingClientRect();
        const distanceInView = Math.min(viewportHeight * 0.94 - top, scrollOffset);
        const progress = Math.max(0, Math.min(1, distanceInView / revealDistance));
        return [frame, (1 - progress).toFixed(3)];
      });

      crops.forEach(([frame, crop]) => {
        if (frame.style.getPropertyValue('--reveal-crop') !== crop) frame.style.setProperty('--reveal-crop', crop);
      });
    };

    const scheduleCrop = () => {
      if (visibleFrames.size && frameId === null) frameId = requestAnimationFrame(updateCrops);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
          const video = target.querySelector('video');
          if (isIntersecting) {
            visibleFrames.add(target);
            if (video) video.play().catch(() => {});
          } else {
            visibleFrames.delete(target);
            if (boundingClientRect.top >= window.innerHeight) target.style.removeProperty('--reveal-crop');
            if (video) video.pause();
          }
        });
        scheduleCrop();
      },
      { threshold: 0.08 }
    );

    const resizeObserver = new ResizeObserver(scheduleCrop);
    document.querySelectorAll(selectedTag ? '.work-grid' : '.category-section')
      .forEach(section => resizeObserver.observe(section));
    projectRefs.current.forEach(frame => observer.observe(frame));
    document.body.addEventListener('scroll', scheduleCrop, { passive: true });
    window.addEventListener('scroll', scheduleCrop, { passive: true });
    window.addEventListener('resize', scheduleCrop);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      observer.disconnect();
      resizeObserver.disconnect();
      document.body.removeEventListener('scroll', scheduleCrop);
      window.removeEventListener('scroll', scheduleCrop);
      window.removeEventListener('resize', scheduleCrop);
    };
  }, [projects, isMobile, selectedTag, mediaErrors]);

  // Track the topmost visible project to drive the sidebar index highlight
  useEffect(() => {
    if (isMobile || selectedTag || projects.length === 0) return;

    const visibleIds = new Set();
    const allProjectsOrdered = CATEGORIES.flatMap(cat => getCategoryProjects(projects, cat));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const id = entry.target.dataset.projectId;
        if (entry.isIntersecting) visibleIds.add(id);
        else visibleIds.delete(id);
      });
      const active = allProjectsOrdered.find(p => visibleIds.has(String(p.id)));
      setActiveProjectId(active ? active.id : null);
    }, {
      rootMargin: '0px 0px -40% 0px',
      threshold: 0,
    });

    document.querySelectorAll('[data-project-id]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [projects, isMobile, selectedTag]);

  // Keep active index item in view within the sticky sidebar list
  useEffect(() => {
    if (!activeProjectId) return;
    const el = indexItemRefs.current[activeProjectId];
    if (!el?.closest('details')?.open) return;

    const list = el.parentElement;
    const item = el.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    const offset = item.top < bounds.top ? item.top - bounds.top : Math.max(0, item.bottom - bounds.bottom);
    if (offset) list.scrollBy({ top: offset });
  }, [activeProjectId]);

  const navigate = useNavigate();

  const handleTagClick = (tag) => {
    navigate(`/?tag=${encodeURIComponent(tag)}`);
  };

  const handleClearFilter = () => navigate('/');

  const handleMediaError = (src) => {
    setMediaErrors(prev => ({ ...prev, [src]: true }));
  };

  const handleProjectClick = (project, layoutClass) => {
    saveScroll(locationKey);
    posthog.capture('project_clicked', {
      project_id: project.id,
      project_title: project.alt,
      project_category: project.category,
      project_tags: project.tags,
      layout_type: layoutClass,
      media_type: project.type,
      filtered_by_tag: selectedTag || null,
      device_type: isMobile ? 'mobile' : 'desktop',
    });
  };

  const handleIndexClick = (projectId) => {
    const projectLink = document.getElementById(`project-${projectId}`);
    projectLink?.focus({ preventScroll: true });
    projectLink?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderProject = (project, showDetails = false, layoutClass = 'project-full') => {
    const { mobileSrc, poster } = project;
    const src = isMobile && mobileSrc && !mediaErrors[mobileSrc] ? mobileSrc : project.src;
    return (
      <WorkCard
        key={project.id}
        project={project}
        src={src}
        poster={mediaErrors[poster] ? undefined : poster}
        layoutClass={layoutClass}
        refCallback={frame => {
          if (frame) projectRefs.current.set(project.id, frame);
          else projectRefs.current.delete(project.id);
        }}
        hasError={mediaErrors[src]}
        onMediaError={handleMediaError}
        onProjectClick={handleProjectClick}
        onTagClick={handleTagClick}
        showDetails={showDetails}
      />
    );
  };

  if (projects.length === 0) {
    return <div className="projects-loading">Loading_</div>;
  }

  // ── Tag filter across all categories ──────────────────────────────────────
  if (selectedTag) {
    const filtered = projects.filter(p => p.tags.includes(selectedTag));
    return (
      <div className="projects-all-categories">
        <div className="category-filter-label">
          Filtered by <span className="filter-tag">[{selectedTag}]</span>
          <button className="filter-dismiss" onClick={handleClearFilter} aria-label="Clear filter">×</button>
        </div>
        <div className="work-grid">
          {filtered.map(project => renderProject(project, true))}
        </div>
      </div>
    );
  }

  // ── Grouped by category ────────────────────────────────────────────────────
  return (
    <div className="projects-all-categories">
      {CATEGORIES.map(cat => {
        const catProjects = getCategoryProjects(projects, cat);
        if (catProjects.length === 0) return null;

        return (
          <section
            key={cat.key}
            className={`category-section${cat.layout ? ' category-section--creative' : ''}`}
            aria-label={cat.label}
          >
            <details className="category-sidebar">
              <summary className="category-sidebar-header" aria-label={cat.indexLabel}>
                <span className="category-index-square" aria-hidden="true" />
                <span className="category-name">{cat.label}</span>
                <span className="category-count" aria-hidden="true">[{String(catProjects.length).padStart(2, '0')}]</span>
              </summary>
              <ol className="project-index">
                {catProjects.map((project, i) => (
                  <li
                    key={project.id}
                    className={`project-index-item${activeProjectId === project.id ? ' is-active' : ''}`}
                    ref={el => { indexItemRefs.current[project.id] = el; }}
                  >
                    <button className="project-index-button" type="button" onClick={() => handleIndexClick(project.id)}>
                      <span className="pi-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                      <span className="pi-name">{project.alt.split(/\s*(?:\|\|\||: )\s*/)[0]}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </details>

            <div className="work-grid">
              {catProjects.map((project, index) => {
                const layoutClass = cat.layout?.[index % cat.layout.length];
                return renderProject(project, false, layoutClass);
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default ProjectsContainer;
