import React, { useEffect, useRef, useState, useMemo } from 'react';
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

const CATEGORIES = [
  { key: 'client', label: 'Selected_Work', indexLabel: 'Selected Work index', firstProjectId: 'go-banana' },
  { key: 'creative', label: 'Openprocessing_', indexLabel: 'OpenProcessing index' },
];

function getCategoryProjects(projects, category) {
  const categoryProjects = projects.filter(project =>
    project.category === category.key && project.id !== category.firstProjectId
  );
  const firstProject = projects.find(project => project.id === category.firstProjectId);
  return firstProject ? [firstProject, ...categoryProjects] : categoryProjects;
}

function generateLayout(count, featuredFirst = false) {
  const FULL    = { span: 'full',    class: 'project-full' };
  const HALF    = { span: 'half',    class: 'project-half' };
  const REGULAR = { span: 'regular', class: 'project-regular' };

  const ROW_TEMPLATES = [
    [FULL],
    [HALF, REGULAR],
    [REGULAR, HALF],
    [REGULAR, REGULAR, REGULAR],
  ];

  const layouts = [];
  let i = 0;
  let rowIndex = 0;

  if (featuredFirst) {
    layouts.push(FULL);
    i = 1;
    rowIndex = 1;
  }

  while (i < count) {
    const template = ROW_TEMPLATES[rowIndex % ROW_TEMPLATES.length];
    for (const item of template) {
      if (i >= count) break;
      layouts.push(item);
      i++;
    }
    rowIndex++;
  }

  return layouts;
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

function ProjectListItem({ project, index, refCallback, imageErrors, onImageError, onProjectClick, onTagClick }) {
  const hasError = imageErrors[project.id];
  const num = String(index + 1).padStart(2, '0');

  return (
    <Link
      to={`/case-study/${project.id}`}
      id={`project-${project.id}`}
      ref={refCallback}
      className="project-list-item"
      state={{ fromPortfolio: true }}
      onClick={() => onProjectClick(project, 'list')}
    >
      <span className="pli-num">{num}</span>
      <div className="pli-thumb">
        {hasError ? (
          <div className="pli-thumb-fallback">◼</div>
        ) : project.type === 'image' ? (
          <img src={project.src} alt={project.alt} onError={() => onImageError(project.id)} />
        ) : (
          <video
            src={project.src}
            className={project.containVideo ? 'project-video-contain' : undefined}
            autoPlay={!refCallback} muted loop playsInline preload={refCallback ? 'metadata' : 'auto'}
          />
        )}
      </div>
      <div className="pli-info">
        <h3 className="pli-title">{project.alt}</h3>
        <div className="pli-tags">
          {project.tags.map(tag => (
            <button
              key={tag}
              className="pli-tag-btn"
              onClick={(e) => { e.stopPropagation(); e.preventDefault(); onTagClick(tag); }}
            >[{tag}]</button>
          ))}
        </div>
      </div>
    </Link>
  );
}

function ProjectItem({ project, layoutClass, refCallback, imageErrors, onImageError, onProjectClick, onTagClick, index = 0, showOverlay = true }) {
  const hasError = imageErrors[project.id];

  return (
    <Link
      to={`/case-study/${project.id}`}
      id={`project-${project.id}`}
      className={`project-link ${layoutClass}`}
      aria-label={!showOverlay && project.type === 'video' ? project.alt : undefined}
      state={{ fromPortfolio: true }}
      onClick={() => onProjectClick(project, layoutClass)}
    >
      <div
        className="project-item"
        ref={refCallback}
        data-project-id={project.id}
        style={{ '--item-delay': `${Math.min(index, 5) * 0.05}s` }}
      >
        <div className="corner-bl" />
        <div className="corner-br" />

        {hasError ? (
          <ProjectPlaceholder projectId={project.id} />
        ) : project.type === 'image' ? (
          <img
            src={project.src}
            alt={project.alt}
            loading="lazy"
            onError={() => onImageError(project.id)}
            className="project-image"
          />
        ) : (
          <video
            src={project.src}
            className={project.containVideo ? 'project-video-contain' : undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            onError={() => onImageError(project.id)}
          />
        )}

        {showOverlay && (
          <div className="project-overlay">
            <h3 className="project-alt-text">{project.alt}</h3>
            <div className="project-tags">
              {project.tags.map(tag => (
                <button
                  key={tag}
                  className="project-tag-btn"
                  onClick={(e) => { e.stopPropagation(); e.preventDefault(); onTagClick(tag); }}
                >[{tag}]</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}

function ProjectsContainer({ selectedTag }) {
  const [projects, setProjects] = useState([]);
  const projectRefs = useRef([]);
  const indexItemRefs = useRef({});
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [imageErrors, setImageErrors] = useState({});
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

  // Global index map: project.id → ref slot
  const projectIndexMap = useMemo(() => {
    const map = {};
    let idx = 0;
    CATEGORIES.forEach(cat => {
      getCategoryProjects(projects, cat).forEach(p => {
        map[p.id] = idx++;
      });
    });
    return map;
  }, [projects]);

  // Scroll-triggered reveal for category sections
  useEffect(() => {
    if (projects.length === 0) return;
    const sections = document.querySelectorAll('.category-section');
    const sectionObs = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            sectionObs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -40px 0px' }
    );
    sections.forEach(s => sectionObs.observe(s));
    return () => sectionObs.disconnect();
  }, [projects, selectedTag]);

  // Project item reveal + video play/pause
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            const video = entry.target.querySelector('video');
            if (video) video.play().catch(() => {});
          } else {
            const video = entry.target.querySelector('video');
            if (video) video.pause();
          }
        });
      },
      { threshold: 0.08 }
    );

    projectRefs.current.forEach(ref => { if (ref) observer.observe(ref); });
    return () => observer.disconnect();
  }, [projects, isMobile, selectedTag]);

  // Track the topmost visible project to drive the sidebar index highlight
  useEffect(() => {
    if (isMobile || projects.length === 0) return;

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
  }, [projects, isMobile]);

  // Keep active index item in view within the sticky sidebar list
  useEffect(() => {
    if (!activeProjectId) return;
    const el = indexItemRefs.current[activeProjectId];
    if (el?.closest('details')?.open) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeProjectId]);

  const navigate = useNavigate();

  const handleTagClick = (tag) => {
    navigate(`/?tag=${encodeURIComponent(tag)}`);
  };

  const handleClearFilter = () => navigate('/');

  const handleImageError = (projectId) => {
    setImageErrors(prev => ({ ...prev, [projectId]: true }));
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

  if (projects.length === 0) {
    return <div className="projects-loading">Loading_</div>;
  }

  // ── Tag filter: flat grid across all categories ────────────────────────────
  if (selectedTag) {
    const filtered = projects.filter(p => p.tags.includes(selectedTag));
    const layouts = generateLayout(filtered.length, true);
    return (
      <div className="projects-all-categories">
        <div className="category-filter-label">
          Filtered by <span className="filter-tag">[{selectedTag}]</span>
          <button className="filter-dismiss" onClick={handleClearFilter} aria-label="Clear filter">×</button>
        </div>
        {isMobile ? (
          <div className="projects-list">
            {filtered.map((project, i) => (
              <ProjectListItem
                key={project.id}
                project={project}
                index={i}
                imageErrors={imageErrors}
                onImageError={handleImageError}
                onProjectClick={handleProjectClick}
                onTagClick={handleTagClick}
              />
            ))}
          </div>
        ) : (
          <div className="projects-container">
            {filtered.map((project, i) => (
              <ProjectItem
                key={project.id}
                project={project}
                layoutClass={layouts[i]?.class || 'project-full'}
                refCallback={el => (projectRefs.current[i] = el)}
                imageErrors={imageErrors}
                onImageError={handleImageError}
                onProjectClick={handleProjectClick}
                onTagClick={handleTagClick}
                index={i}
                showOverlay={true}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── Grouped by category ────────────────────────────────────────────────────
  return (
    <div className="projects-all-categories">
      {CATEGORIES.map(cat => {
        const catProjects = getCategoryProjects(projects, cat);
        if (catProjects.length === 0) return null;
        const layouts = cat.key === 'client'
          ? catProjects.map(() => ({ class: 'project-full' }))
          : generateLayout(catProjects.length, false);

        return (
          <section key={cat.key} className="category-section">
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
                      <span className="pi-name">{'//' + project.alt}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </details>

            <div className="category-content">
              {isMobile ? (
                <div className="projects-list">
                  {catProjects.map((project, i) => (
                    <ProjectListItem
                      key={project.id}
                      project={project}
                      index={i}
                      refCallback={el => (projectRefs.current[projectIndexMap[project.id]] = el)}
                      imageErrors={imageErrors}
                      onImageError={handleImageError}
                      onProjectClick={handleProjectClick}
                      onTagClick={handleTagClick}
                    />
                  ))}
                </div>
              ) : (
                <div className="projects-container">
                  {catProjects.map((project, i) => (
                    <ProjectItem
                      key={project.id}
                      project={project}
                      layoutClass={layouts[i]?.class || 'project-regular'}
                      refCallback={el => (projectRefs.current[projectIndexMap[project.id]] = el)}
                      imageErrors={imageErrors}
                      onImageError={handleImageError}
                      onProjectClick={handleProjectClick}
                      index={i}
                      showOverlay={false}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default ProjectsContainer;
