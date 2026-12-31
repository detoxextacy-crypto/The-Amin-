(async () => {
  const data = await (window.PORTFOLIO_READY || Promise.resolve(window.PORTFOLIO || {}));
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const works = Array.isArray(data.artworks) ? data.artworks : [];
  const viewer = $("#viewer");
  const stage = $("#viewerStage");
  const viewerImage = $("#viewerImage");
  let currentList = works;
  let currentIndex = 0;
  let opener = null;
  let pageScrollY = 0;
  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let gesture = null;
  let lastTouchTap = 0;
  let ignoreDoubleClickUntil = 0;
  const pointers = new Map();
  const maxZoom = 5;

  function makePlaceholder(label) {
    const placeholder = document.createElement("div");
    placeholder.className = "work-placeholder";
    const category = document.createElement("span");
    category.textContent = label || "WORK";
    const title = document.createElement("b");
    title.textContent = "Image not available";
    placeholder.append(category, title);
    return placeholder;
  }

  function makeCard(work, list) {
    const title = work.title || "Untitled";
    const card = document.createElement("button");
    card.type = "button";
    card.className = "work-card";
    card.dataset.workId = work.id;
    card.setAttribute("aria-label", `Open artwork: ${title}`);

    const imageFrame = document.createElement("span");
    imageFrame.className = "work-image";
    if (work.image) {
      const image = document.createElement("img");
      image.loading = "lazy";
      image.decoding = "async";
      image.src = work.image;
      image.alt = work.alt || title;
      image.addEventListener("error", () => image.replaceWith(makePlaceholder(work.category)));
      imageFrame.append(image);
    } else {
      imageFrame.append(makePlaceholder(work.category));
    }

    const openMark = document.createElement("span");
    openMark.className = "open-mark";
    openMark.setAttribute("aria-hidden", "true");
    openMark.textContent = "↗";
    imageFrame.append(openMark);

    const info = document.createElement("span");
    info.className = "work-card-info";
    const titleAndMedium = document.createElement("span");
    const titleElement = document.createElement("b");
    titleElement.textContent = title;
    titleAndMedium.append(titleElement);
    const medium = work.medium || work.category;
    if (medium) {
      const mediumElement = document.createElement("small");
      mediumElement.textContent = medium;
      titleAndMedium.append(mediumElement);
    }
    info.append(titleAndMedium);
    if (work.year) {
      const year = document.createElement("small");
      year.textContent = work.year;
      info.append(year);
    }

    card.append(imageFrame, info);
    card.addEventListener("click", () => {
      const index = list.findIndex(item => item.id === work.id);
      if (index >= 0) openViewer(list, index, card);
    });
    return card;
  }

  function renderCards(container, list, emptyTitle, emptyText) {
    if (!container) return;
    container.replaceChildren();
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const title = document.createElement("h3");
      title.textContent = emptyTitle;
      const message = document.createElement("p");
      message.textContent = emptyText;
      empty.append(title, message);
      container.append(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    list.forEach(work => fragment.append(makeCard(work, list)));
    container.append(fragment);
  }

  function updateImageTransform() {
    if (viewerImage) {
      viewerImage.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
    }
  }

  function clampPan() {
    if (!stage || !viewerImage) return;
    const width = viewerImage.clientWidth || stage.clientWidth;
    const height = viewerImage.clientHeight || stage.clientHeight;
    const maxX = Math.max(0, (width * scale - stage.clientWidth) / 2);
    const maxY = Math.max(0, (height * scale - stage.clientHeight) / 2);
    translateX = Math.max(-maxX, Math.min(maxX, translateX));
    translateY = Math.max(-maxY, Math.min(maxY, translateY));
    updateImageTransform();
  }

  function resetZoom() {
    scale = 1;
    translateX = 0;
    translateY = 0;
    updateImageTransform();
  }

  function toggleZoom() {
    scale = scale === 1 ? 2.5 : 1;
    translateX = 0;
    translateY = 0;
    clampPan();
  }

  function setText(id, value) {
    const element = $(`#${id}`);
    if (element) element.textContent = value || "";
    return element;
  }

  function renderViewer() {
    const work = currentList[currentIndex];
    if (!work || !viewer) return;

    const counter = $("#viewerCounter");
    if (counter) counter.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(currentList.length).padStart(2, "0")}`;
    setText("viewerTitle", work.title || "Untitled");

    const categoryRow = $("#viewerCategoryRow");
    const category = setText("viewerCategory", work.category);
    if (categoryRow) categoryRow.hidden = !work.category;

    for (const [field, id] of [["year", "viewerYear"], ["medium", "viewerMedium"], ["dimensions", "viewerDimensions"]]) {
      const value = work[field] || "";
      const row = $(`#${id}Row`);
      setText(id, value);
      if (row) row.hidden = !value;
    }
    if (category) category.hidden = !work.category;

    const description = work.description || work.shortDescription || "";
    const descriptionElement = setText("viewerDescription", description);
    if (descriptionElement) descriptionElement.hidden = !description;

    if (viewerImage) {
      viewerImage.onerror = () => {
        viewerImage.hidden = true;
        const empty = $("#viewerEmpty");
        if (empty) {
          empty.textContent = "This artwork image could not be loaded.";
          empty.hidden = false;
        }
      };
      viewerImage.hidden = !work.image;
      viewerImage.alt = work.alt || work.title || "Artwork";
      if (work.image) {
        viewerImage.src = work.image;
        viewerImage.loading = "eager";
        viewerImage.decoding = "async";
      }
    }
    const empty = $("#viewerEmpty");
    if (empty) {
      empty.hidden = Boolean(work.image);
      if (!work.image) empty.textContent = "No image is available for this work.";
    }
    resetZoom();
  }

  function openViewer(list, index, card) {
    if (!viewer || !list[index]) return;
    currentList = list;
    currentIndex = index;
    opener = card || document.activeElement;
    renderViewer();
    pageScrollY = window.scrollY;
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    document.body.classList.add("viewer-open");
    document.body.style.position = "fixed";
    document.body.style.top = `-${pageScrollY}px`;
    document.body.style.width = "100%";
    $("#viewerClose")?.focus({ preventScroll: true });
  }

  function closeViewer() {
    if (!viewer) return;
    viewer.classList.remove("is-open");
    viewer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("viewer-open");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
    window.scrollTo({ top: pageScrollY, behavior: "instant" });
    $("#viewerInfo")?.classList.remove("visible");
    $("#viewerInfo")?.setAttribute("aria-hidden", "true");
    $("#viewerInfo")?.setAttribute("inert", "");
    $("#infoToggle")?.setAttribute("aria-expanded", "false");
    pointers.clear();
    gesture = null;
    resetZoom();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  function moveViewer(step) {
    if (!currentList.length) return;
    currentIndex = (currentIndex + step + currentList.length) % currentList.length;
    renderViewer();
  }

  function setupHome() {
    const statement = $("#homeStatement");
    if (statement) statement.textContent = data.artist?.homeStatement || "";

    const categoryList = $("#practiceCategories");
    if (categoryList) {
      const categories = [...new Set([
        ...(Array.isArray(data.categories) ? data.categories : []),
        ...works.map(work => work.category).filter(Boolean)
      ])].filter(category => category && category !== "All");
      categoryList.replaceChildren();
      categories.forEach(category => {
        const link = document.createElement("a");
        link.className = "practice-category";
        link.href = `collection.html?category=${encodeURIComponent(category)}`;
        const label = document.createElement("span");
        label.textContent = category;
        const arrow = document.createElement("b");
        arrow.textContent = "↗";
        link.append(label, arrow);
        categoryList.append(link);
      });
    }

    const featured = (data.featuredIds || []).map(id => works.find(work => work.id === id)).filter(Boolean);
    renderCards($("#featuredGrid"), featured.length ? featured : works.slice(0, 3),
      "A portfolio in progress", "Selected works will appear here as they are added.");

    const hero = featured.find(work => work.image) || works.find(work => work.image);
    const heroArtwork = $("#heroArtwork");
    if (heroArtwork) {
      heroArtwork.replaceChildren();
      if (hero?.image) {
        const image = document.createElement("img");
        image.src = hero.image;
        image.alt = hero.alt || hero.title || "Selected artwork";
        image.loading = "eager";
        image.decoding = "async";
        image.fetchPriority = "high";
        image.addEventListener("error", () => {
          heroArtwork.replaceChildren(makePlaceholder("SELECTED WORK"));
        });
        heroArtwork.append(image);
        setText("heroCaption", [hero.title, hero.year].filter(Boolean).join(" / ") || "Selected work");
      } else {
        const placeholder = document.createElement("div");
        placeholder.className = "hero-art-placeholder";
        const heading = document.createElement("strong");
        heading.textContent = "Works coming into view.";
        const caption = document.createElement("small");
        caption.textContent = "New work will appear here as it is added.";
        placeholder.append(heading, caption);
        heroArtwork.append(placeholder);
        setText("heroCaption", "Selected work");
      }
    }
  }

  function setupCollection() {
    const grid = $("#collectionGrid");
    const filters = $("#filters");
    if (!grid || !filters) return;

    const categories = [...new Set([
      "All",
      ...(Array.isArray(data.categories) ? data.categories : []),
      ...works.map(work => work.category).filter(Boolean)
    ])];
    filters.replaceChildren();
    categories.forEach((category, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `filter-btn${index === 0 ? " active" : ""}`;
      button.dataset.filter = category;
      button.textContent = category;
      button.setAttribute("aria-pressed", String(index === 0));
      filters.append(button);
    });

    function render(category) {
      const list = category === "All" ? works : works.filter(work => work.category === category);
      currentList = list;
      renderCards(grid, list,
        category === "All" ? "The archive is taking shape" : `No ${category.toLowerCase()} works yet`,
        "Works will appear here as they are added through Pages CMS.");
      const count = $("#workCount");
      if (count) {
        count.textContent = `${String(list.length).padStart(2, "0")} ${list.length === 1 ? "work" : "works"}`;
        count.setAttribute("aria-live", "polite");
      }
    }

    filters.addEventListener("click", event => {
      const button = event.target.closest("button[data-filter]");
      if (!button) return;
      $$(".filter-btn", filters).forEach(item => {
        const active = item === button;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      const selected = button.dataset.filter;
      const params = new URLSearchParams(window.location.search);
      if (selected === "All") params.delete("category");
      else params.set("category", selected);
      const query = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
      render(selected);
    });
    const requestedCategory = new URLSearchParams(window.location.search).get("category");
    const initialCategory = categories.includes(requestedCategory) ? requestedCategory : "All";
    $$(".filter-btn", filters).forEach(button => {
      const active = button.dataset.filter === initialCategory;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    render(initialCategory);
  }

  function setupAbout() {
    const statement = $("#artistStatement");
    if (statement) {
      statement.replaceChildren();
      (data.artist?.statement || "").split(/\n\s*\n/).filter(Boolean).forEach(paragraph => {
        const element = document.createElement("p");
        element.textContent = paragraph;
        statement.append(element);
      });
    }
    const practices = $("#practiceList");
    if (practices) practices.textContent = (data.artist?.practices || []).join(" / ");
    const location = $("#artistLocation");
    if (location) location.textContent = data.artist?.location || "";
  }

  function setupContact() {
    const email = $("#emailLink");
    if (email) {
      const address = data.artist?.email || "";
      email.href = address ? `mailto:${address}` : "";
      email.textContent = address;
      email.hidden = !address;
    }
  }

  function setupViewer() {
    if (!viewer || !stage || !viewerImage) return;
    $("#viewerClose")?.addEventListener("click", closeViewer);
    $("#viewerPrev")?.addEventListener("click", () => moveViewer(-1));
    $("#viewerNext")?.addEventListener("click", () => moveViewer(1));
    $("#zoomReset")?.addEventListener("click", resetZoom);

    const info = $("#viewerInfo");
    const infoToggle = $("#infoToggle");
    infoToggle?.addEventListener("click", () => {
      const expanded = !info?.classList.contains("visible");
      info?.classList.toggle("visible", expanded);
      info?.setAttribute("aria-hidden", String(!expanded));
      if (info) {
        if (expanded) info.removeAttribute("inert");
        else info.setAttribute("inert", "");
      }
      infoToggle.setAttribute("aria-expanded", String(expanded));
      infoToggle.textContent = expanded ? "Information −" : "Information +";
    });

    function focusableControls() {
      return $$('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])', viewer)
        .filter(element => !element.closest("[hidden]") && element.getClientRects().length);
    }

    document.addEventListener("keydown", event => {
      if (!viewer.classList.contains("is-open")) {
        if (event.key === "Escape") closeMenu();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeViewer();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        moveViewer(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveViewer(-1);
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        scale = Math.min(maxZoom, scale + 0.5);
        clampPan();
      } else if (event.key === "-") {
        event.preventDefault();
        scale = Math.max(1, scale - 0.5);
        clampPan();
      } else if (event.key === "Tab") {
        const controls = focusableControls();
        if (!controls.length) return;
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    stage.addEventListener("wheel", event => {
      if (!viewer.classList.contains("is-open")) return;
      event.preventDefault();
      scale = Math.max(1, Math.min(maxZoom, scale + (event.deltaY < 0 ? 0.2 : -0.2)));
      clampPan();
    }, { passive: false });

    function distance(first, second) {
      return Math.hypot(first.x - second.x, first.y - second.y);
    }

    stage.addEventListener("pointerdown", event => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      stage.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      if (pointers.size >= 2) {
        const [first, second] = [...pointers.values()];
        gesture = {
          type: "pinch",
          distance: distance(first, second) || 1,
          scale,
          translateX,
          translateY,
          pinched: true
        };
        lastTouchTap = 0;
      } else {
        gesture = {
          type: scale > 1 || event.pointerType === "mouse" ? "pan" : "swipe",
          x: event.clientX,
          y: event.clientY,
          startX: event.clientX,
          startY: event.clientY,
          translateX,
          translateY,
          at: Date.now(),
          moved: false,
          pinched: false,
          pointerType: event.pointerType
        };
        if (scale > 1) stage.classList.add("dragging");
      }
    });

    stage.addEventListener("pointermove", event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      if (!gesture) return;
      if (pointers.size >= 2 && gesture.type === "pinch") {
        const [first, second] = [...pointers.values()];
        scale = Math.max(1, Math.min(maxZoom, gesture.scale * distance(first, second) / gesture.distance));
        translateX = gesture.translateX;
        translateY = gesture.translateY;
        clampPan();
      } else if (pointers.size === 1 && gesture.type === "pan") {
        const point = pointers.get(event.pointerId);
        const dx = point.x - gesture.x, dy = point.y - gesture.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) gesture.moved = true;
        translateX = gesture.translateX + dx;
        translateY = gesture.translateY + dy;
        clampPan();
      } else if (pointers.size === 1 && gesture.type === "swipe") {
        const point = pointers.get(event.pointerId);
        if (Math.abs(point.x - gesture.startX) + Math.abs(point.y - gesture.startY) > 10) gesture.moved = true;
      }
    });

    function finishPointer(event) {
      const finished = gesture;
      if (event.type === "pointercancel") {
        pointers.clear();
        gesture = null;
        stage.classList.remove("dragging");
        return;
      }
      if (pointers.has(event.pointerId)) {
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      }
      const point = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);
      stage.classList.remove("dragging");

      if (pointers.size) {
        const remaining = [...pointers.values()][0];
        gesture = {
          type: scale > 1 ? "pan" : "swipe",
          x: remaining.x,
          y: remaining.y,
          startX: remaining.x,
          startY: remaining.y,
          translateX,
          translateY,
          at: Date.now(),
          moved: false,
          pinched: true,
          pointerType: remaining.type
        };
        return;
      }
      gesture = null;
      if (!finished || !point || finished.type === "pinch" || finished.pinched) return;

      const dx = point.x - finished.startX;
      const dy = point.y - finished.startY;
      if (finished.type === "swipe" && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        moveViewer(dx < 0 ? 1 : -1);
        return;
      }
      if (finished.pointerType === "touch" && !finished.moved && Date.now() - finished.at < 280) {
        const now = Date.now();
        if (now - lastTouchTap < 350) {
          lastTouchTap = 0;
          ignoreDoubleClickUntil = now + 500;
          toggleZoom();
        } else {
          lastTouchTap = now;
        }
      }
    }
    stage.addEventListener("pointerup", finishPointer);
    stage.addEventListener("pointercancel", finishPointer);

    stage.addEventListener("dblclick", event => {
      if (event.pointerType === "touch" || Date.now() < ignoreDoubleClickUntil || Date.now() - lastTouchTap < 500) return;
      toggleZoom();
    });

    viewer.addEventListener("click", event => {
      if (event.target === viewer) closeViewer();
    });
    window.addEventListener("resize", clampPan);
  }

  function closeMenu() {
    const button = $(".menu-toggle");
    const navigation = $(".main-nav");
    if (!button || !navigation) return;
    navigation.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "Open navigation");
    button.firstChild.textContent = "Menu ";
  }

  function setupMenu() {
    const button = $(".menu-toggle");
    const navigation = $(".main-nav");
    if (!button || !navigation) return;
    button.addEventListener("click", () => {
      const open = navigation.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      button.firstChild.textContent = open ? "Close " : "Menu ";
    });
    navigation.addEventListener("click", event => {
      if (event.target.closest("a")) closeMenu();
    });
    document.addEventListener("click", event => {
      if (!navigation.contains(event.target) && !button.contains(event.target)) closeMenu();
    });
  }

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
  setupHome();
  setupCollection();
  setupAbout();
  setupContact();
  setupViewer();
  setupMenu();
})();
