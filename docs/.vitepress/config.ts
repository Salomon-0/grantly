import { defineConfig } from "vitepress";

// Project pages live under /<repo>/. CI sets DOCS_BASE from the repository name.
const base = process.env.DOCS_BASE ?? "/grantly/";

const labels = {
  en: {
    guide: "Guide",
    adapters: "Adapters",
    reference: "Reference",
    items: {
      start: "Getting started",
      roles: "Roles, inheritance & wildcards",
      ownership: "Ownership rules",
      tenant: "Multi-tenant",
      audit: "Audit hook",
      explain: "Explain",
      filtering: "Query filters",
      matrix: "Permission matrix",
      ts: "TypeScript",
      api: "API",
      errors: "Errors",
      perf: "Performance",
      cmp: "Comparison with CASL & Casbin",
    },
    cmpShort: "Comparison",
    copyright: "Copyright © 2026 Lary Salomon",
    license: "Released under the MIT License.",
  },
  fr: {
    guide: "Guide",
    adapters: "Adaptateurs",
    reference: "Référence",
    items: {
      start: "Démarrage",
      roles: "Rôles, héritage et wildcards",
      ownership: "Règles de propriété",
      tenant: "Multi-tenant",
      audit: "Hook d'audit",
      explain: "Explain",
      filtering: "Filtres de requêtes",
      matrix: "Matrice des permissions",
      ts: "TypeScript",
      api: "API",
      errors: "Erreurs",
      perf: "Performance",
      cmp: "Comparaison avec CASL et Casbin",
    },
    cmpShort: "Comparaison",
    copyright: "Copyright © 2026 Lary Salomon",
    license: "Publié sous licence MIT.",
  },
} as const;

const theme = (lang: "en" | "fr", prefix: string) => {
  const t = labels[lang];
  return {
    nav: [
      { text: t.guide, link: `${prefix}/guide/getting-started` },
      { text: t.adapters, link: `${prefix}/adapters/nestjs` },
      { text: "API", link: `${prefix}/api` },
      { text: t.cmpShort, link: `${prefix}/comparison` },
    ],
    sidebar: [
      {
        text: t.guide,
        items: [
          { text: t.items.start, link: `${prefix}/guide/getting-started` },
          { text: t.items.roles, link: `${prefix}/guide/roles` },
          { text: t.items.ownership, link: `${prefix}/guide/ownership` },
          { text: t.items.tenant, link: `${prefix}/guide/multi-tenant` },
          { text: t.items.audit, link: `${prefix}/guide/audit` },
          { text: t.items.explain, link: `${prefix}/guide/explain` },
          { text: t.items.filtering, link: `${prefix}/guide/filtering` },
          { text: t.items.matrix, link: `${prefix}/guide/matrix` },
          { text: t.items.ts, link: `${prefix}/guide/typescript` },
        ],
      },
      {
        text: t.adapters,
        items: [
          { text: "NestJS", link: `${prefix}/adapters/nestjs` },
          { text: "Express", link: `${prefix}/adapters/express` },
          { text: "Fastify", link: `${prefix}/adapters/fastify` },
          { text: "Prisma", link: `${prefix}/adapters/prisma` },
          { text: "Drizzle", link: `${prefix}/adapters/drizzle` },
        ],
      },
      {
        text: t.reference,
        items: [
          { text: t.items.api, link: `${prefix}/api` },
          { text: t.items.errors, link: `${prefix}/errors` },
          { text: t.items.perf, link: `${prefix}/performance` },
          { text: t.items.cmp, link: `${prefix}/comparison` },
        ],
      },
    ],
    footer: { message: t.license, copyright: t.copyright },
  };
};

export default defineConfig({
  title: "grantly",
  base,
  cleanUrls: true,
  lastUpdated: false,
  head: [["meta", { name: "theme-color", content: "#4f46e5" }]],
  locales: {
    root: {
      label: "English",
      lang: "en",
      description: "Tiny, fully-typed roles & permissions for Node.js",
      themeConfig: theme("en", ""),
    },
    fr: {
      label: "Français",
      lang: "fr",
      link: "/fr/",
      description: "Rôles et permissions minuscules et entièrement typés pour Node.js",
      themeConfig: {
        ...theme("fr", "/fr"),
        outlineTitle: "Sur cette page",
        docFooter: { prev: "Page précédente", next: "Page suivante" },
        darkModeSwitchLabel: "Apparence",
        sidebarMenuLabel: "Menu",
        returnToTopLabel: "Retour en haut",
        langMenuLabel: "Changer de langue",
        skipToContentLabel: "Aller au contenu",
        lightModeSwitchTitle: "Passer au thème clair",
        darkModeSwitchTitle: "Passer au thème sombre",
      },
    },
  },
  themeConfig: {
    search: {
      provider: "local",
      options: {
        locales: {
          fr: {
            translations: {
              button: { buttonText: "Rechercher", buttonAriaLabel: "Rechercher" },
              modal: {
                noResultsText: "Aucun résultat pour",
                resetButtonTitle: "Effacer la recherche",
                footer: { selectText: "sélectionner", navigateText: "naviguer", closeText: "fermer" },
              },
            },
          },
        },
      },
    },
    outline: [2, 3],
  },
});
