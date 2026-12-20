const pictures = [
  "WhatsApp Image 2026-12-20 at 13.06.58 (1).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58 (2).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58 (3).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58 (4).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58 (5).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58 (6).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.58.jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (1).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (2).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (3).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (4).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (5).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (6).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (7).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (8).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (9).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59 (10).jpeg",
  "WhatsApp Image 2026-12-20 at 13.06.59.jpeg",
  "WhatsApp Image 2026-12-20 at 13.07.00 (1).jpeg",
  "WhatsApp Image 2026-12-20 at 13.07.00 (2).jpeg",
  "WhatsApp Image 2026-12-20 at 13.07.00 (3).jpeg",
  "WhatsApp Image 2026-12-20 at 13.07.00 (4).jpeg",
  "WhatsApp Image 2026-12-20 at 13.07.00.jpeg",
];

const layers = document.querySelectorAll(".background__image");
const contentCard = document.querySelector(".content-card");
const photoModeToggle = document.querySelector(".photo-mode-toggle");
const progressSteps = document.querySelectorAll(".progress__step");
const progressButtons = document.querySelectorAll(".progress__step button");
const stepPanels = document.querySelectorAll(".step-panel");
const shareMessage = document.querySelector("#share-message");
const copyShareMessage = document.querySelector("#copy-share-message");
const copyStatus = document.querySelector("#copy-status");
const whatsappShare = document.querySelector("#whatsapp-share");
const summaryContent = document.querySelector("#summary-content");
const finishShareButton = document.querySelector("#finish-share-button");
const summaryShare = document.querySelector("#summary-share");
const categoryFilter = document.querySelector("#category-filter");
const venueFilter = document.querySelector("#venue-filter");
const dateFromFilter = document.querySelector("#date-from-filter");
const dateToFilter = document.querySelector("#date-to-filter");
const weekdayFilters = document.querySelectorAll('input[name="weekday-filter"]');
const eventCount = document.querySelector("#event-count");
const eventList = document.querySelector("#event-list");
const eventDetails = document.querySelector("#event-details");
const eventDetailsTitle = document.querySelector("#event-details-title");
const eventDetailsCategory = document.querySelector("#event-details-category");
const eventDetailsVenue = document.querySelector("#event-details-venue");
const eventDetailsDescription = document.querySelector("#event-details-description");
const eventDatePrevious = document.querySelector("#event-date-previous");
const eventDateNext = document.querySelector("#event-date-next");
const eventCalendarTitle = document.querySelector("#event-calendar-title");
const eventCalendarGrid = document.querySelector("#event-calendar-grid");
const eventCalendarSelectedDate = document.querySelector("#event-calendar-selected-date");
const eventDetailsLink = document.querySelector("#event-details-link");
const mainEventNext = document.querySelector("#main-event-next");
const activityLists = {
  restaurants: document.querySelector("#restaurant-list"),
  museums: document.querySelector("#museum-list"),
  activities: document.querySelector("#activity-list"),
};
let activeLayer = 0;
let pictureIndex = 0;
let currentStep = 1;
let highestReachedStep = 1;
let events = [];
let selectedMainEvent = null;
let selectedDateIndex = 0;
const activityItemsBySource = {};

const eventsUrl = "data/events-2026-12-20T12-31-33Z.json";
const activitySources = [
  {
    key: "restaurants",
    url: "data/restaurants.json",
    label: (item) => item.nationality,
    details: (item) => [
      ["Beispiel", item.example],
      ["Besonderheit", item.particularity],
    ],
  },
  {
    key: "museums",
    url: "data/museums.json",
    label: (item) => item.name,
    details: (item) => [
      ["Beschreibung", item.description],
      ["Bezirk", item.District],
    ],
  },
  {
    key: "activities",
    url: "data/activities.json",
    label: (item) => item.name,
    details: (item) => [
      ["Beschreibung", item.description],
      ["Zu beachten", item.limitations],
    ],
  },
];

function setBackground(layer, picture) {
  layer.style.backgroundImage = `url("pictures/${encodeURIComponent(picture).replaceAll("%2F", "/")}")`;
}

setBackground(layers[0], pictures[0]);
setBackground(layers[1], pictures[1]);

photoModeToggle.addEventListener("click", () => {
  const photoModeEnabled = contentCard.classList.toggle("content-card--photo-mode");
  photoModeToggle.setAttribute("aria-pressed", String(photoModeEnabled));
  photoModeToggle.textContent = photoModeEnabled ? "Zurück" : "Fotomodus";
});

function showStep(step) {
  if (
    step < 1 ||
    step > stepPanels.length ||
    step > highestReachedStep ||
    (step >= 3 && !selectedMainEvent)
  ) {
    return;
  }

  currentStep = step;
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  if (step === 4) {
    renderSummary();
  }
  stepPanels.forEach((panel) => {
    const isActive = Number(panel.dataset.panel) === step;
    panel.hidden = !isActive;
    panel.classList.toggle("step-panel--active", isActive);
  });

  progressSteps.forEach((progressStep, index) => {
    progressStep.classList.toggle("progress__step--active", index + 1 === step);
    progressStep.classList.toggle("progress__step--complete", index + 1 < step);
  });

  progressButtons.forEach((button, index) => {
    const stepNumber = index + 1;
    button.disabled =
      stepNumber > highestReachedStep || (stepNumber >= 3 && !selectedMainEvent);
    if (stepNumber === step) {
      button.setAttribute("aria-current", "step");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

document.querySelectorAll("[data-next-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const nextStep = Number(button.dataset.nextStep);
    highestReachedStep = Math.max(highestReachedStep, nextStep);
    showStep(nextStep);
  });
});

document.querySelectorAll("[data-previous-step]").forEach((button) => {
  button.addEventListener("click", () => showStep(Number(button.dataset.previousStep)));
});

progressButtons.forEach((button) => {
  button.addEventListener("click", () => showStep(Number(button.dataset.step)));
});

function formatDate(date) {
  return new Intl.DateTimeFormat("de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function dateKey(date) {
  return date.slice(0, 10);
}

function dateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function renderEventCalendar() {
  if (!selectedMainEvent) {
    return;
  }

  const selectedDate = selectedMainEvent.dates[selectedDateIndex];
  const selectedDateKey = dateKey(selectedDate);
  const selectedCalendarDate = dateFromKey(selectedDateKey);
  const year = selectedCalendarDate.getFullYear();
  const month = selectedCalendarDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const eventDateKeys = new Set(selectedMainEvent.dates.map(dateKey));

  eventCalendarTitle.textContent = new Intl.DateTimeFormat("de-AT", {
    month: "long",
    year: "numeric",
  }).format(selectedCalendarDate);
  eventCalendarSelectedDate.textContent = `Ausgewählter Termin: ${formatDate(selectedDate)}`;
  eventDatePrevious.disabled = selectedDateIndex === 0;
  eventDateNext.disabled = selectedDateIndex === selectedMainEvent.dates.length - 1;
  eventCalendarGrid.replaceChildren();

  for (let index = 0; index < mondayOffset; index += 1) {
    const emptyDay = document.createElement("span");
    emptyDay.className = "calendar__day calendar__day--empty";
    emptyDay.setAttribute("aria-hidden", "true");
    eventCalendarGrid.append(emptyDay);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayKey = [
      year,
      String(month + 1).padStart(2, "0"),
      String(day).padStart(2, "0"),
    ].join("-");
    const dayButton = document.createElement("button");
    dayButton.className = "calendar__day";
    dayButton.type = "button";
    dayButton.textContent = String(day);
    dayButton.setAttribute("role", "gridcell");
    dayButton.classList.toggle("calendar__day--event", eventDateKeys.has(dayKey));
    dayButton.classList.toggle("calendar__day--selected", dayKey === selectedDateKey);
    dayButton.disabled = !eventDateKeys.has(dayKey);
    if (eventDateKeys.has(dayKey)) {
      dayButton.addEventListener("click", () => {
        selectedDateIndex = selectedMainEvent.dates.findIndex((date) => dateKey(date) === dayKey);
        renderEventCalendar();
      });
    }
    eventCalendarGrid.append(dayButton);
  }
}

function addFilterOptions(select, values, allLabel) {
  select.replaceChildren(new Option(allLabel, ""));
  values.forEach((value) => select.add(new Option(value, value)));
}

function renderEventList() {
  const dateFrom = dateFromFilter.value;
  const dateTo = dateToFilter.value;
  const selectedWeekdayFilter = document.querySelector(
    'input[name="weekday-filter"]:checked',
  ).value;
  const weekdays = {
    saturday: [6],
    weekend: [0, 6],
    "friday-sunday": [0, 5, 6],
  }[selectedWeekdayFilter];

  if (dateFrom && dateTo && dateFrom > dateTo) {
    eventCount.textContent = "Der Zeitraum ist ungültig.";
    eventList.replaceChildren();
    const invalidRangeMessage = document.createElement("p");
    invalidRangeMessage.className = "event-list__empty";
    invalidRangeMessage.textContent = "Das Anfangsdatum muss vor dem Enddatum liegen.";
    eventList.append(invalidRangeMessage);
    return;
  }

  const filteredEvents = events.filter((event) => {
    const matchesCategory = !categoryFilter.value || event.category === categoryFilter.value;
    const matchesVenue = !venueFilter.value || event.venue === venueFilter.value;
    const matchesDateFilters = event.dates.some((date) => {
      const eventDate = dateKey(date);
      const matchesRange =
        (!dateFrom || eventDate >= dateFrom) && (!dateTo || eventDate <= dateTo);
      const matchesWeekday = !weekdays || weekdays.includes(dateFromKey(eventDate).getDay());
      return matchesRange && matchesWeekday;
    });
    return matchesCategory && matchesVenue && matchesDateFilters;
  });

  if (selectedMainEvent && !filteredEvents.includes(selectedMainEvent)) {
    selectedMainEvent = null;
    eventDetails.hidden = true;
    mainEventNext.disabled = true;
    showStep(currentStep);
  }

  eventCount.textContent = `${filteredEvents.length} Veranstaltungen`;
  eventList.replaceChildren();

  if (!filteredEvents.length) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "event-list__empty";
    emptyMessage.textContent = "Keine Veranstaltungen für diese Filter gefunden.";
    eventList.append(emptyMessage);
    return;
  }

  filteredEvents.forEach((event) => {
    const item = document.createElement("button");
    item.className = "event-list__item";
    item.type = "button";
    item.setAttribute("role", "listitem");
    item.classList.toggle("event-list__item--selected", event === selectedMainEvent);

    const title = document.createElement("strong");
    title.textContent = event.title;
    const metadata = document.createElement("span");
    const dateLabel =
      event.dates.length > 1 ? "mehrere Veranstalltungen" : formatDate(event.dates[0]);
    metadata.textContent = `${dateLabel} · ${event.venue}`;
    item.append(title, metadata);
    item.addEventListener("click", () => selectMainEvent(event));
    eventList.append(item);
  });
}

function selectMainEvent(event) {
  selectedMainEvent = event;
  selectedDateIndex = 0;
  mainEventNext.disabled = false;
  eventDetails.hidden = false;
  eventDetailsTitle.textContent = event.title;
  eventDetailsCategory.textContent = event.category || "Keine Kategorie";
  eventDetailsVenue.textContent = event.venue;
  eventDetailsDescription.textContent =
    event.description || "Für diese Veranstaltung liegt keine Beschreibung vor.";
  renderEventCalendar();
  eventDetailsLink.href = event.link;
  renderEventList();
}

async function loadEvents() {
  try {
    const response = await fetch(eventsUrl);
    if (!response.ok) {
      throw new Error(`Eventdaten konnten nicht geladen werden (${response.status}).`);
    }
    const snapshot = await response.json();
    events = Array.isArray(snapshot.events) ? snapshot.events : [];
    if (!events.length) {
      throw new Error("Keine Veranstaltungen in der Datendatei gefunden.");
    }

    const categories = [...new Set(events.map((event) => event.category).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, "de"),
    );
    const venues = [...new Set(events.map((event) => event.venue).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "de"),
    );
    addFilterOptions(categoryFilter, categories, "Alle Kategorien");
    addFilterOptions(venueFilter, venues, "Alle Spielstätten");
    renderEventList();
  } catch (error) {
    eventCount.textContent = "Die Veranstaltungen konnten nicht geladen werden.";
    const errorMessage = document.createElement("p");
    errorMessage.className = "event-list__empty";
    errorMessage.textContent = error instanceof Error ? error.message : "Unbekannter Fehler.";
    eventList.replaceChildren(errorMessage);
  }
}

function renderActivityMessage(list, message, className = "activity-list__message") {
  list.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.className = className;
  paragraph.textContent = message;
  list.append(paragraph);
}

function renderActivityItems(list, items, sourceKey, label, details) {
  activityItemsBySource[sourceKey] = items;
  list.replaceChildren();
  if (!items.length) {
    renderActivityMessage(list, "Derzeit sind keine Einträge vorhanden.");
    return;
  }

  items.forEach((item, index) => {
    const itemLabel = label(item);
    if (typeof itemLabel !== "string" || !itemLabel) {
      return;
    }

    const itemId = `${sourceKey}-${index}`;
    const wrapper = document.createElement("label");
    wrapper.className = "activity-list__item";
    wrapper.htmlFor = itemId;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = itemId;
    checkbox.name = "extra-activity";
    checkbox.value = itemLabel;
    checkbox.dataset.activitySource = sourceKey;
    checkbox.dataset.activityIndex = String(index);

    const text = document.createElement("span");
    text.className = "activity-list__text";
    const title = document.createElement("strong");
    title.textContent = itemLabel;
    text.append(title);

    const itemDetails = details(item);
    if (Array.isArray(itemDetails)) {
      const detailsContainer = document.createElement("div");
      detailsContainer.className = "activity-list__details";
      itemDetails.forEach(([heading, value]) => {
        if (typeof value !== "string" || !value) {
          return;
        }
        const detail = document.createElement("div");
        const detailHeading = document.createElement("strong");
        detailHeading.className = "activity-list__detail-heading";
        detailHeading.textContent = heading;
        const detailText = document.createElement("span");
        detailText.textContent = value;
        detail.append(detailHeading, detailText);
        detailsContainer.append(detail);
      });
      if (detailsContainer.childElementCount) {
        text.append(detailsContainer);
      }
    }

    wrapper.append(text, checkbox);
    list.append(wrapper);
  });
}

async function loadActivitySource(source) {
  try {
    const response = await fetch(source.url);
    if (!response.ok) {
      throw new Error(`Daten konnten nicht geladen werden (${response.status}).`);
    }
    const rawData = await response.text();
    const items = rawData.trim() ? JSON.parse(rawData) : [];
    if (!Array.isArray(items)) {
      throw new Error("Das Datenformat ist ungültig.");
    }
    renderActivityItems(activityLists[source.key], items, source.key, source.label, source.details);
  } catch (error) {
    renderActivityMessage(
      activityLists[source.key],
      error instanceof Error ? error.message : "Unbekannter Fehler.",
      "activity-list__message activity-list__message--error",
    );
  }
}

function selectedActivities() {
  const selected = {};
  document.querySelectorAll('input[name="extra-activity"]:checked').forEach((checkbox) => {
    const sourceKey = checkbox.dataset.activitySource;
    const itemIndex = Number(checkbox.dataset.activityIndex);
    const item = activityItemsBySource[sourceKey]?.[itemIndex];
    if (!item) {
      return;
    }
    selected[sourceKey] ??= [];
    selected[sourceKey].push(item);
  });
  return selected;
}

function createSummaryText(label, value) {
  const wrapper = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = label;
  const text = document.createElement("span");
  text.textContent = value;
  wrapper.append(heading, text);
  return wrapper;
}

function renderSummary() {
  const selected = selectedActivities();
  summaryContent.replaceChildren();

  const eventSection = document.createElement("section");
  eventSection.className = "summary-section";
  const eventHeading = document.createElement("h3");
  eventHeading.textContent = "Hauptevent";
  eventSection.append(eventHeading);

  if (selectedMainEvent) {
    const eventTitle = document.createElement("h4");
    eventTitle.textContent = selectedMainEvent.title;
    eventSection.append(eventTitle);
    const eventFacts = document.createElement("div");
    eventFacts.className = "summary-facts";
    eventFacts.append(
      createSummaryText("Kategorie", selectedMainEvent.category || "Keine Kategorie"),
      createSummaryText("Spielstätte", selectedMainEvent.venue),
      createSummaryText(
        "Termin",
        formatDate(selectedMainEvent.dates[selectedDateIndex]),
      ),
      createSummaryText(
        "Beschreibung",
        selectedMainEvent.description || "Keine Beschreibung vorhanden.",
      ),
    );
    eventSection.append(eventFacts);
  } else {
    const noEvent = document.createElement("p");
    noEvent.textContent = "Noch kein Hauptevent ausgewählt.";
    eventSection.append(noEvent);
  }
  summaryContent.append(eventSection);

  const activitiesSection = document.createElement("section");
  activitiesSection.className = "summary-section";
  const activitiesHeading = document.createElement("h3");
  activitiesHeading.textContent = "Extra-Aktivitäten";
  activitiesSection.append(activitiesHeading);

  const selectedActivityCount = Object.values(selected).reduce(
    (count, items) => count + items.length,
    0,
  );
  if (!selectedActivityCount) {
    const noActivities = document.createElement("p");
    noActivities.textContent = "Keine Extra-Aktivitäten ausgewählt.";
    activitiesSection.append(noActivities);
  } else {
    activitySources.forEach((source) => {
      const items = selected[source.key] || [];
      if (!items.length) {
        return;
      }
      const group = document.createElement("div");
      group.className = "summary-activity-group";
      const groupHeading = document.createElement("h4");
      groupHeading.textContent = {
        restaurants: "Nationale Küche",
        museums: "Museen",
        activities: "Andere Aktivitäten",
      }[source.key];
      group.append(groupHeading);
      items.forEach((item) => {
        const itemBlock = document.createElement("div");
        itemBlock.className = "summary-activity";
        const itemTitle = document.createElement("h5");
        itemTitle.textContent = source.label(item);
        itemBlock.append(itemTitle);
        source.details(item).forEach(([label, value]) => {
          if (typeof value === "string" && value) {
            itemBlock.append(createSummaryText(label, value));
          }
        });
        group.append(itemBlock);
      });
      activitiesSection.append(group);
    });
  }
  summaryContent.append(activitiesSection);
}

function buildShareMessage() {
  const selected = selectedActivities();
  const lines = ["Hallo, wir haben uns was ausgesucht:", ""];

  lines.push("Hauptevent:");
  if (selectedMainEvent) {
    lines.push(
      selectedMainEvent.title,
      `Kategorie: ${selectedMainEvent.category || "Keine Kategorie"}`,
      `Spielstätte: ${selectedMainEvent.venue}`,
      `Termin: ${formatDate(selectedMainEvent.dates[selectedDateIndex])}`,
      `Beschreibung: ${selectedMainEvent.description || "Keine Beschreibung vorhanden."}`,
      `Link: ${selectedMainEvent.link}`,
    );
  } else {
    lines.push("Noch kein Hauptevent ausgewählt.");
  }

  lines.push("", "Extra-Aktivitäten:");
  activitySources.forEach((source) => {
    const items = selected[source.key] || [];
    if (!items.length) {
      return;
    }
    lines.push("", {
      restaurants: "Nationale Küche:",
      museums: "Museen:",
      activities: "Andere Aktivitäten:",
    }[source.key]);
    items.forEach((item) => {
      lines.push(`- ${source.label(item)}`);
      source.details(item).forEach(([label, value]) => {
        if (typeof value === "string" && value) {
          lines.push(`  ${label}: ${value}`);
        }
      });
    });
  });

  return lines.join("\n");
}

function updateShareMessage() {
  const message = buildShareMessage();
  shareMessage.value = message;
  whatsappShare.href = `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function loadActivities() {
  activitySources.forEach((source) => loadActivitySource(source));
}

categoryFilter.addEventListener("change", renderEventList);
venueFilter.addEventListener("change", renderEventList);
dateFromFilter.addEventListener("change", renderEventList);
dateToFilter.addEventListener("change", renderEventList);
weekdayFilters.forEach((filter) => filter.addEventListener("change", renderEventList));
eventDatePrevious.addEventListener("click", () => {
  if (selectedDateIndex > 0) {
    selectedDateIndex -= 1;
    renderEventCalendar();
  }
});
eventDateNext.addEventListener("click", () => {
  if (selectedMainEvent && selectedDateIndex < selectedMainEvent.dates.length - 1) {
    selectedDateIndex += 1;
    renderEventCalendar();
  }
});

copyShareMessage.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(shareMessage.value);
    copyStatus.textContent = "Nachricht kopiert.";
  } catch {
    copyStatus.textContent = "Kopieren nicht möglich. Bitte die Nachricht manuell kopieren.";
  }
});

finishShareButton.addEventListener("click", () => {
  renderSummary();
  updateShareMessage();
  summaryShare.hidden = false;
  finishShareButton.hidden = true;
});

showStep(currentStep);
loadEvents();
loadActivities();

setInterval(() => {
  const nextLayer = (activeLayer + 1) % layers.length;
  pictureIndex = (pictureIndex + 1) % pictures.length;
  setBackground(layers[nextLayer], pictures[pictureIndex]);
  layers[nextLayer].classList.add("background__image--active");
  layers[activeLayer].classList.remove("background__image--active");
  activeLayer = nextLayer;
}, 7000);
