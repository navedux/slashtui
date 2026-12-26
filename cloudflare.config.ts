// slashui.dev: plain files on Cloudflare, and no code. CONTRIBUTING.md says how they get there.
export default {
  worker: {
    name: 'slashtui',
    compatibilityDate: '2026-12-26',
    domains: ['slashui.dev'],
    assets: {notFoundHandling: '404-page'},
  },
};
