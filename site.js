(() => {
  const data = window.PORTFOLIO || {};
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const works = Array.isArray(data.artworks) ? data.artworks : [];
  let currentList = works.slice(), currentIndex = 0, scale = 1, tx = 0, ty = 0, dragging = false, startX = 0, startY = 0, moved = false, lastTap = 0, pinchStart = 0;
  const viewer = $("#viewer"), img = $("#viewerImage"), stage = $("#viewerStage");

  function card(w, i) {
    const image = w.image ? `<img loading="lazy" src="${escapeHTML(w.image)}" alt="${escapeHTML(w.alt || w.title)}">` : `<div class="work-placeholder"><span>${escapeHTML(w.category || "WORK")}</span><b>Image<br>not added</b></div>`;
    return `<button class="work-card" data-work-id="${escapeHTML(w.id)}" aria-label="Open ${escapeHTML(w.title)}"><span class="work-image">${image}<span class="open-mark">↗</span></span><span class="work-card-info"><span><b>${escapeHTML(w.title || "Untitled")}</b><small>${escapeHTML(w.medium || w.category || "")}</small></span><small>${escapeHTML(w.year || "")}</small></span></button>`;
  }
  function openViewer(list, index) {
    currentList = list; currentIndex = index; renderViewer(); viewer.classList.add("is-open"); viewer.setAttribute("aria-hidden","false"); document.body.classList.add("viewer-open");
  }
  function closeViewer() {
    viewer?.classList.remove("is-open"); viewer?.setAttribute("aria-hidden","true"); document.body.classList.remove("viewer-open"); resetZoom();
  }
  function resetZoom() { scale=1; tx=0; ty=0; applyTransform(); }
  function applyTransform() { if(img) img.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`; }
  function renderViewer() {
    const w = currentList[currentIndex]; if(!w) return;
    $("#viewerCounter").textContent = `${String(currentIndex+1).padStart(2,"0")} / ${String(currentList.length).padStart(2,"0")}`;
    $("#viewerTitle").textContent = w.title || "Untitled";
    $("#viewerCategory").textContent = w.category || "";
    $("#viewerMeta").textContent = [w.year,w.medium,w.dimensions].filter(Boolean).join(" · ");
    $("#viewerDescription").textContent = w.description || w.shortDescription || "No description has been added.";
    img.src = w.image || ""; img.alt = w.alt || w.title || "Artwork";
    img.style.display = w.image ? "block" : "none"; $("#viewerEmpty").style.display = w.image ? "none" : "grid";
    $("#infoToggle").textContent = $("#viewerInfo").classList.contains("visible") ? "Information −" : "Information +";
    resetZoom();
  }
  function moveViewer(step) { if(!currentList.length) return; currentIndex=(currentIndex+step+currentList.length)%currentList.length; renderViewer(); }
  function bindCards(container, list) {
    if(!container) return;
    container.innerHTML = list.length ? list.map(card).join("") : `<div class="empty-state"><span class="eyebrow">The archive is being prepared</span><h3>Works will appear here.</h3><p>Add your artwork entries and image files in <code>content.js</code>.</p></div>`;
    $$(".work-card",container).forEach(btn => btn.addEventListener("click", () => {
      const i=list.findIndex(w=>String(w.id)===btn.dataset.workId); if(i>=0) openViewer(list,i);
    }));
  }
  function setupCollection() {
    const grid=$("#collectionGrid"), filters=$("#filters");
    if(!grid || !filters) return;
    const cats=data.categories || ["All"];
    filters.innerHTML=cats.map((c,i)=>`<button class="filter-btn ${i===0?"active":""}" data-filter="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join("");
    const render=cat=>{
      const list=cat==="All"?works:works.filter(w=>w.category===cat);
      currentList=list; grid.innerHTML=list.length?list.map(card).join(""):`<div class="empty-state"><span class="eyebrow">${escapeHTML(cat)}</span><h3>No works in this category yet.</h3><p>Add works to this category in <code>content.js</code>.</p></div>`;
      $("#workCount").textContent=`${String(list.length).padStart(2,"0")} works`;
      $$(".work-card",grid).forEach(btn=>btn.addEventListener("click",()=>{const i=list.findIndex(w=>String(w.id)===btn.dataset.workId);if(i>=0)openViewer(list,i)}));
    };
    filters.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;$$("button",filters).forEach(x=>x.classList.toggle("active",x===b));render(b.dataset.filter)});
    render("All");
  }
  function setupHome() {
    const statement=$("#homeStatement"); if(statement) statement.textContent=data.artist?.homeStatement || "";
    const manifest=$("#manifestoText"); if(manifest) manifest.textContent="Not everything that disappears is gone. Some things remain as light, weight, memory, or a change in the air.";
    const featured=(data.featuredIds||[]).map(id=>works.find(w=>w.id===id)).filter(Boolean);
    bindCards($("#featuredGrid"),featured.length?featured:works.slice(0,3));
    const hero=works.find(w=>w.image);
    if(hero && $("#heroArtwork")) { $("#heroArtwork").innerHTML=`<img src="${escapeHTML(hero.image)}" alt="${escapeHTML(hero.alt||hero.title)}">`; $("#heroCaption").textContent=[hero.title,hero.year].filter(Boolean).join(" / "); }
  }
  function setupAbout() {
    const s=$("#artistStatement"); if(s) s.innerHTML=escapeHTML(data.artist?.statement||"").split(/\n\s*\n/).map(p=>`<p>${p.replace(/\n/g," ")}</p>`).join("");
    const p=$("#practiceList"); if(p) p.textContent=(data.artist?.practices||[]).join(" / ");
    const l=$("#artistLocation"); if(l) l.textContent=data.artist?.location||"";
  }
  function setupContact() {
    const a=$("#emailLink"), email=data.artist?.email || "YOUR-EMAIL@example.com";
    if(a){a.href=`mailto:${email}`;a.textContent=`${email} ↗`;}
  }
  function setupViewer() {
    if(!viewer) return;
    $("#viewerClose").addEventListener("click",closeViewer);
    $("#viewerPrev").addEventListener("click",()=>moveViewer(-1));
    $("#viewerNext").addEventListener("click",()=>moveViewer(1));
    $("#infoToggle").addEventListener("click",()=>{const p=$("#viewerInfo");p.classList.toggle("visible");p.setAttribute("aria-hidden",String(!p.classList.contains("visible")));$("#infoToggle").textContent=p.classList.contains("visible")?"Information −":"Information +";});
    $("#zoomReset").addEventListener("click",resetZoom);
    document.addEventListener("keydown",e=>{if(!viewer.classList.contains("is-open"))return;if(e.key==="Escape")closeViewer();if(e.key==="ArrowRight")moveViewer(1);if(e.key==="ArrowLeft")moveViewer(-1);if(e.key==="+"||e.key==="="){scale=Math.min(4,scale+0.5);applyTransform()}if(e.key==="-"){scale=Math.max(1,scale-0.5);applyTransform()}});
    stage.addEventListener("wheel",e=>{if(!viewer.classList.contains("is-open"))return;e.preventDefault();scale=Math.max(1,Math.min(5,scale+(e.deltaY<0?.15:-.15)));applyTransform()},{passive:false});
    stage.addEventListener("pointerdown",e=>{if(e.pointerType==="touch")return;dragging=true;moved=false;startX=e.clientX-tx;startY=e.clientY-ty;stage.classList.add("dragging");});
    window.addEventListener("pointermove",e=>{if(!dragging)return;const nx=e.clientX-startX,ny=e.clientY-startY;if(Math.abs(nx-tx)+Math.abs(ny-ty)>3)moved=true;tx=nx;ty=ny;applyTransform()});
    window.addEventListener("pointerup",()=>{dragging=false;stage.classList.remove("dragging")});
    let touchStartX=0,touchStartY=0,touchStartDist=0,touchScale=1,touchMoved=false;
    stage.addEventListener("touchstart",e=>{if(e.touches.length===2){touchStartDist=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);touchScale=scale;return;}const t=e.touches[0];touchStartX=t.clientX;touchStartY=t.clientY;touchMoved=false;},{passive:true});
    stage.addEventListener("touchmove",e=>{if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);scale=Math.max(1,Math.min(5,touchScale*d/(touchStartDist||d)));applyTransform();e.preventDefault();return;}if(scale>1){const t=e.touches[0];tx+=t.clientX-touchStartX;ty+=t.clientY-touchStartY;touchStartX=t.clientX;touchStartY=t.clientY;touchMoved=true;applyTransform();e.preventDefault();}},{passive:false});
    stage.addEventListener("touchend",e=>{if(e.changedTouches.length && scale===1 && !touchMoved){const dx=e.changedTouches[0].clientX-touchStartX;if(Math.abs(dx)>55)moveViewer(dx<0?1:-1);}});
    stage.addEventListener("dblclick",()=>{scale=scale===1?2.5:1;tx=0;ty=0;applyTransform()});
  }
  function setupMenu(){const b=$(".menu-toggle"),n=$(".main-nav");if(!b||!n)return;b.addEventListener("click",()=>{const open=n.classList.toggle("open");b.setAttribute("aria-expanded",String(open));b.firstChild.textContent=open?"Close ":"Menu ";});}
  $("#year") && ($("#year").textContent=new Date().getFullYear());
  setupHome(); setupCollection(); setupAbout(); setupContact(); setupViewer(); setupMenu();
})();