// Loads and normalizes the Pages CMS portfolio data before site.js renders.
window.PORTFOLIO_READY = fetch(new URL("content.json?t=" + Date.now(), document.currentScript.src), {
  cache: "no-store"
}).then(response => {
  if (!response.ok) throw new Error(`Could not load content.json (${response.status}).`);
  return response.json();
}).then(data => {
  data.artist = data.artist || {};
  data.categories = Array.isArray(data.categories) ? data.categories : [];
  data.artworks = (Array.isArray(data.artworks) ? data.artworks : []).map((work, index) => {
    const image = String(work.image || "").trim();
    return {
      ...work,
      id: `work-${index}`,
      image: /^https?:\/\//i.test(image) ? image : image.replace(/^\/+|^\.\//, ""),
      alt: work.alt || work.title || "Artwork"
    };
  });
  data.featuredIds = data.artworks.filter(work => work.featured).map(work => work.id);
  window.PORTFOLIO = data;
  return data;
}).catch(error => {
  console.error("Portfolio content could not be loaded.", error);
  const emptyPortfolio = { artist: {}, categories: [], artworks: [], featuredIds: [] };
  window.PORTFOLIO = emptyPortfolio;
  return emptyPortfolio;
});
