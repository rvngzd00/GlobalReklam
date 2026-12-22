'use strict';
// Node and the in-page router resolve the same public snapshot.
(function (root) {
  const aliases = {
    'reqemsal-marketinq': 'reqemsal-marketinq-strategiyasi',
    'seo-xidmetleri': 'seo-ve-reqemsal-movcudluq',
    'sosial-media-marketinq': 'sosial-media-marketinqi',
  };
  const service = (section) => section?.section_type === 'services';
  const sectionPath = (s) => (service(s) ? '/xidmetler/' + s.slug + '/' : '/' + s.slug + '/');
  function resolve(path, { sections, projects }) {
    const raw = path.replace(/^\/+|\/+$/g, '');
    if (!raw) return null;
    const slug = Object.hasOwn(aliases, raw) ? aliases[raw] : raw;
    const section = sections.find((s) => s.slug === slug || sectionPath(s) === '/' + slug + '/');
    if (section) return { type: 'section', section, canonical: sectionPath(section) };
    const project = projects.find((p) => p.slug === slug && !p.metadata?.section_content);
    if (project)
      return {
        type: 'project',
        section: sections.find((s) => s.id === project.section_id),
        project,
        canonical: '/' + project.slug + '/',
      };
    return { type: 'missing' };
  }
  const routes = { resolve, sectionPath, service, aliases };
  if (typeof module !== 'undefined') module.exports = routes;
  else root.GlobalReklamRoutes = routes;
})(globalThis);
