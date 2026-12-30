// Reads content.json, which Pages CMS edits.
(() => {
  const request = new XMLHttpRequest();
  request.open("GET", "content.json?t=" + Date.now(), false);
  request.send();
  const data = JSON.parse(request.responseText);
  data.artworks = (data.artworks || []).map((work, i) => ({
    ...work,
    id: "work-" + i,
    image: (work.image || "").replace(/^\//, ""),
    alt: work.title || "Artwork"
  }));
  data.featuredIds = data.artworks.filter(w => w.featured).map(w => w.id);
  window.PORTFOLIO = data;
})();
