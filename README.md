# Portfolio Command Deck

A Vite vanilla JavaScript portfolio with four primary views:

- Map (landing page)
- Intro, including About and Skills
- Projects
- Contact / Links

The project page includes expandable project detail sections so each project can grow from a compact showcase into a deeper case study.

The map uses a Three.js topographic landscape and HTML waypoint links to the existing About, Projects, Skills, and Contact content. Drag to rotate, switch between relief and overhead views, change between the portfolio's orange and blue accents, or pause ambient movement. The same landscape rotates through globe-like transitions between destinations.

Every section has a sticky **Return to map** link; the brand link, Map tab, footer link, and Escape key also return to the map. Existing `#intro`, `#projects/category/project-id`, and `#contact` URLs remain supported. `#intro/about` and `#intro/skills` link directly to the existing intro sections. Browser Back/Forward retains normal hash navigation.

System reduced-motion preferences disable navigation and ambient animation. HTML links remain usable with a CSS contour fallback while WebGL loads or if it is unavailable. Terrain drawing pauses in background tabs and when a static section has settled. The original project content, media, introductory video, portrait, skills, résumé, contact details, and branding are retained.

## Scripts

```bash
npm run dev
npm run build
npm run preview
npm test
```

Deploy command:
```
npx gh-pages -d dist
```

The local dev server is configured for `http://127.0.0.1:5173/` by default.
The site is up at https://lrlogan.github.io/Portfolio/
