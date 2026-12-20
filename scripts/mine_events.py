#!/usr/bin/env python3
"""Collect Vienna 2027 events from oeticket.com into a JSON snapshot."""

from __future__ import annotations

import argparse
import html as html_lib
import json
import logging
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.parse import urlencode, urljoin
from urllib.request import Request, urlopen


START_URL = (
    "https://www.oeticket.com/city/wien-600/"
    "?sort=DateAsc&dateFrom=2027-01-01&dateTo=2027-12-31"
)
DEFAULT_OUTPUT_DIR = Path("data")
USER_AGENT = "parent-present-2026-event-miner/0.1"
TARGET_YEAR = "2027"
API_BASE_URL = "https://public-api.eventim.com/websearch/search/api/exploration"
API_WEB_ID = "web__oeticket-at"
API_LANGUAGE = "DE"
API_RETAIL_PARTNER = "EOE"
LOGGER = logging.getLogger(__name__)


@dataclass
class Page:
    url: str
    json_ld: list[dict[str, Any]] = field(default_factory=list)
    links: set[str] = field(default_factory=set)
    canonical_url: str | None = None
    next_page_url: str | None = None
    metadata: dict[str, str] = field(default_factory=dict)
    source_categories: list[str] = field(default_factory=list)


class PageParser(HTMLParser):
    """Extract the page data needed by the initial scraper."""

    def __init__(self) -> None:
        super().__init__()
        self.json_ld_text: list[str] = []
        self.links: set[str] = set()
        self.canonical_url: str | None = None
        self.next_page_url: str | None = None
        self.metadata: dict[str, str] = {}
        self._script_depth = 0
        self._script_is_json_ld = False
        self._script_buffer: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag == "a" and attributes.get("href"):
            href = attributes["href"] or ""
            self.links.add(href)
            if attributes.get("data-qa") == "nextPage":
                self.next_page_url = href
        elif tag == "link" and attributes.get("rel", "").lower() == "canonical":
            self.canonical_url = attributes.get("href")
        elif tag == "meta":
            key = attributes.get("property") or attributes.get("name")
            value = attributes.get("content")
            if key and value:
                self.metadata[key.lower()] = value.strip()
        elif tag == "script":
            self._script_depth += 1
            self._script_is_json_ld = (
                attributes.get("type", "").lower() == "application/ld+json"
            )
            self._script_buffer = []

    def handle_data(self, data: str) -> None:
        if self._script_depth and self._script_is_json_ld:
            self._script_buffer.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag != "script" or not self._script_depth:
            return
        if self._script_is_json_ld:
            self.json_ld_text.append("".join(self._script_buffer))
        self._script_depth -= 1
        self._script_is_json_ld = False
        self._script_buffer = []


def parse_page(html: str, url: str) -> Page:
    parser = PageParser()
    parser.feed(html)
    json_ld: list[dict[str, Any]] = []

    for script in parser.json_ld_text:
        try:
            value = json.loads(html_lib.unescape(script))
        except json.JSONDecodeError:
            continue
        values = value if isinstance(value, list) else [value]
        json_ld.extend(item for item in values if isinstance(item, dict))

    categories = extract_categories(html)
    return Page(
        url=url,
        json_ld=json_ld,
        links={urljoin(url, link) for link in parser.links},
        canonical_url=urljoin(url, parser.canonical_url)
        if parser.canonical_url
        else None,
        next_page_url=urljoin(url, parser.next_page_url)
        if parser.next_page_url
        else None,
        metadata=parser.metadata,
        source_categories=categories,
    )


def extract_categories(html: str) -> list[str]:
    categories: list[str] = []
    for key in ("event_series_genre", "event_series_sub_genre"):
        match = re.search(rf'"{key}":\[(.*?)\]', html)
        if not match:
            continue
        try:
            values = json.loads(f"[{match.group(1)}]")
        except json.JSONDecodeError:
            continue
        categories.extend(value for value in values if isinstance(value, str))
    return categories


def fetch_page(url: str) -> Page:
    LOGGER.info("Fetching %s", url)
    request = Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urlopen(request, timeout=30) as response:
            charset = response.headers.get_content_charset() or "utf-8"
            html = response.read().decode(charset, errors="replace")
    except OSError as error:
        raise RuntimeError(f"Could not fetch {url}: {error}") from error
    return parse_page(html, url)


def fetch_api(path: str, params: dict[str, Any]) -> dict[str, Any]:
    query = urlencode(
        [(key, value) for key, value in params.items() if value is not None],
        doseq=True,
    )
    url = f"{API_BASE_URL}{path}?{query}"
    LOGGER.info("Fetching API %s", url)
    request = Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
    )
    try:
        with urlopen(request, timeout=30) as response:
            charset = response.headers.get_content_charset() or "utf-8"
            value = json.loads(response.read().decode(charset, errors="replace"))
    except (OSError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Could not fetch API data from {url}: {error}") from error
    if not isinstance(value, dict):
        raise RuntimeError(f"Unexpected API response from {url}")
    return value


def api_params(page: int) -> dict[str, Any]:
    return {
        "language": API_LANGUAGE,
        "retail_partner": API_RETAIL_PARTNER,
        "webId": API_WEB_ID,
        "page": page,
        "page_size": 100,
        "city_names": "Wien",
        "date_from": f"{TARGET_YEAR}-01-01",
        "date_to": f"{TARGET_YEAR}-12-31",
        "sort": "DateAsc",
    }


def fetch_all_api_items(path: str, item_key: str) -> list[dict[str, Any]]:
    first_page = fetch_api(path, api_params(1))
    items = first_page.get(item_key)
    total_pages = first_page.get("totalPages", 1)
    if not isinstance(items, list) or not isinstance(total_pages, int):
        raise RuntimeError(f"Unexpected {item_key} response from the Eventim API")

    all_items = [item for item in items if isinstance(item, dict)]
    LOGGER.info(
        "API %s page 1/%d returned %d items",
        item_key,
        total_pages,
        len(items),
    )
    for page in range(2, total_pages + 1):
        response = fetch_api(path, api_params(page))
        page_items = response.get(item_key)
        if not isinstance(page_items, list):
            raise RuntimeError(f"Unexpected {item_key} response on API page {page}")
        all_items.extend(item for item in page_items if isinstance(item, dict))
        LOGGER.info(
            "API %s page %d/%d returned %d items",
            item_key,
            page,
            total_pages,
            len(page_items),
        )
    return all_items


def category_value(value: dict[str, Any]) -> str | None:
    categories = value.get("categories", [])
    if not isinstance(categories, list):
        return None
    names = [
        category["name"]
        for category in categories
        if isinstance(category, dict) and isinstance(category.get("name"), str)
    ]
    return " / ".join(dict.fromkeys(names)) or None


def api_event_records() -> list[dict[str, Any]]:
    product_groups = fetch_all_api_items("/v2/productGroups", "productGroups")
    group_metadata = {
        group.get("productGroupId"): group
        for group in product_groups
        if isinstance(group.get("productGroupId"), str)
    }
    products = fetch_all_api_items("/v1/products", "products")
    records: dict[tuple[str, str, str], dict[str, Any]] = {}

    for product in products:
        type_attributes = product.get("typeAttributes", {})
        live_event = (
            type_attributes.get("liveEntertainment", {})
            if isinstance(type_attributes, dict)
            else {}
        )
        if not isinstance(live_event, dict):
            continue
        start_date = live_event.get("startDate")
        location = live_event.get("location", {})
        title = product.get("name")
        group_id = product.get("productGroupId")
        venue = location.get("name") if isinstance(location, dict) else None
        group = group_metadata.get(group_id, {})
        link = group.get("link")
        if not isinstance(start_date, str) or not start_date.startswith(TARGET_YEAR):
            continue
        if not all(
            isinstance(value, str) and value
            for value in (title, group_id, link, venue)
        ):
            continue

        key = (group_id, title, venue)
        record = records.setdefault(
            key,
            {
                "title": title,
                "dates": [],
                "link": link,
                "description": product.get("description")
                or group.get("description"),
                "category": category_value(product) or category_value(group),
                "venue": venue,
            },
        )
        record["dates"].append(start_date)

    if not records:
        raise RuntimeError("The Eventim API returned no 2027 event records.")
    for record in records.values():
        record["dates"] = sorted(set(record["dates"]))
    result = sorted(
        records.values(), key=lambda record: (record["dates"][0], record["title"])
    )
    LOGGER.info("Collected %d event records from the Eventim API", len(result))
    return result


def load_page(path: Path) -> Page:
    try:
        html = path.read_text(encoding="utf-8")
    except OSError as error:
        raise RuntimeError(f"Could not read {path}: {error}") from error
    return parse_page(html, path.resolve().as_uri())


def json_ld_type(value: dict[str, Any]) -> set[str]:
    types = value.get("@type", [])
    return {types} if isinstance(types, str) else set(types)


def event_record(page: Page, value: dict[str, Any]) -> dict[str, Any] | None:
    types = json_ld_type(value)
    if not types.intersection({"EventSeries", "Event"}):
        return None

    sub_events = value.get("subEvent", [])
    if not isinstance(sub_events, list):
        sub_events = []
    if "Event" in types:
        sub_events = [value]

    dates = [
        item["startDate"]
        for item in sub_events
        if isinstance(item, dict) and isinstance(item.get("startDate"), str)
    ]
    dates = [date for date in dates if date.startswith(TARGET_YEAR)]
    first_event = sub_events[0] if sub_events and isinstance(sub_events[0], dict) else {}
    location = first_event.get("location", {})
    if not isinstance(location, dict):
        location = {}

    title = value.get("name") or first_event.get("name")
    link = page.canonical_url or value.get("url") or page.url
    venue = location.get("name")
    if not all(isinstance(item, str) and item for item in (title, link, venue)):
        return None
    if not dates:
        return None

    description = value.get("description") or page.metadata.get("og:description")
    categories = page.source_categories or [None]
    category = " / ".join(categories) if categories[0] else None

    return {
        "title": title,
        "dates": dates,
        "link": link,
        "description": description,
        "category": category,
        "venue": venue,
    }


def listing_records(page: Page, value: dict[str, Any]) -> list[dict[str, Any]]:
    if value.get("@type") != "ItemList":
        return []

    records: list[dict[str, Any]] = []
    for entry in value.get("itemListElement", []):
        item = entry.get("item") if isinstance(entry, dict) else None
        if not isinstance(item, dict):
            continue
        start_date = item.get("startDate")
        title = item.get("name")
        link = item.get("url")
        location = item.get("location")
        venue = location.get("name") if isinstance(location, dict) else None
        if not all(isinstance(field, str) and field for field in (title, link, venue)):
            continue
        if not isinstance(start_date, str) or not start_date.startswith(TARGET_YEAR):
            continue
        event_type = item.get("@type")
        category = event_type.removesuffix("Event") if isinstance(event_type, str) else None
        records.append(
            {
                "title": title,
                "dates": [start_date],
                "link": link,
                "description": None,
                "category": category,
                "venue": venue,
            }
        )
    return records


def page_records(page: Page) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for value in page.json_ld:
        records.extend(listing_records(page, value))
        record = event_record(page, value)
        if record:
            records.append(record)
    return records


def enrich_records(records: list[dict[str, Any]]) -> None:
    detail_records: dict[str, dict[str, Any]] = {}
    links = sorted({record["link"] for record in records})
    LOGGER.info("Enriching %d event series from detail pages", len(links))
    for link in links:
        detail_page = fetch_page(link)
        matching_records = [
            record
            for record in page_records(detail_page)
            if record["link"] == link
        ]
        if not matching_records:
            raise RuntimeError(f"No event details were found at {link}")
        detail_records[link] = matching_records[0]

    for record in records:
        detail = detail_records[record["link"]]
        if detail["description"] is not None:
            record["description"] = detail["description"]
        if detail["category"] is not None:
            record["category"] = detail["category"]
        if detail["venue"] is not None:
            record["venue"] = detail["venue"]


def collect_events(
    start_page: Page,
    *,
    follow_pagination: bool = True,
    enrich_details: bool = True,
) -> list[dict[str, Any]]:
    pages = [start_page]

    next_page_url = start_page.next_page_url if follow_pagination else None
    seen_pages = {start_page.url}
    while next_page_url and next_page_url not in seen_pages:
        seen_pages.add(next_page_url)
        LOGGER.info("Following listing pagination: %s", next_page_url)
        page = fetch_page(next_page_url)
        pages.append(page)
        next_page_url = page.next_page_url

    records: dict[tuple[str, str, str], dict[str, Any]] = {}
    for page in pages:
        for record in page_records(page):
            key = (record["link"], record["title"], record["venue"])
            existing = records.get(key)
            if existing:
                existing["dates"] = sorted(set(existing["dates"] + record["dates"]))
                if existing["description"] is None:
                    existing["description"] = record["description"]
                if existing["category"] is None:
                    existing["category"] = record["category"]
            else:
                records[key] = record

    if not records:
        raise RuntimeError("No event-series records were found.")
    result = sorted(
        records.values(), key=lambda record: (record["dates"][0], record["title"])
    )
    LOGGER.info("Collected %d event records before enrichment", len(result))
    if enrich_details:
        enrich_records(result)
    return result


def write_snapshot(events: list[dict[str, Any]], source_url: str, output_dir: Path) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.now(timezone.utc).replace(microsecond=0)
    output_path = output_dir / f"events-{generated_at.strftime('%Y-%m-%dT%H-%M-%SZ')}.json"
    snapshot = {
        "generatedAt": generated_at.isoformat().replace("+00:00", "Z"),
        "sourceUrl": source_url,
        "events": events,
    }
    output_path.write_text(
        json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    LOGGER.info("Wrote %d events to %s", len(events), output_path)
    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        type=Path,
        help="Parse a saved HTML page instead of fetching the configured listing URL.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Directory for timestamped snapshots (default: data).",
    )
    parser.add_argument(
        "--enrich-details",
        action="store_true",
        help="Fetch detail pages when parsing an HTML input fixture.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    source_url = str(args.input) if args.input else START_URL
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
    )
    LOGGER.info("Starting event miner for %s", source_url)
    try:
        if args.input:
            start_page = load_page(args.input)
            events = collect_events(
                start_page,
                follow_pagination=False,
                enrich_details=args.enrich_details,
            )
        else:
            events = api_event_records()
        output_path = write_snapshot(events, source_url, args.output_dir)
    except RuntimeError as error:
        LOGGER.error("%s", error)
        return 1

    print(f"Wrote {len(events)} events to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
