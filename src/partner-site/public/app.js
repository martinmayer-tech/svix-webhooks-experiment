// The partner site page. It reads one partner's BFF and writes every value with textContent or value.
// It keeps no data between loads and sends no credentials.
'use strict';
/* global document, fetch, URLSearchParams, AbortController, setTimeout, clearTimeout */

const PAGE_SIZE = 20;
const FETCH_LIMIT_MS = 10_000;
const LOADING = 'Loading webhooks.';
const EMPTY = 'No webhooks yet.';
const UNREACHABLE = 'The webhook service is not reachable.';

const byId = (id) => document.getElementById(id);

let bffUrl = '';
let eventTypes = [];
let olderCursor = null;
// Each counter names the latest request of its kind. A reply to an older request is dropped.
let latestSummary = 0;
let latestList = 0;
let latestDetail = 0;
let configLoading = false;
let configLoaded = false;

function showStatus(text) {
  byId('status').textContent = text;
}

/**
 * Reads one JSON reply. Any reply other than 200, a network fault, or a body that is not JSON throws.
 * A reply that has not ended after FETCH_LIMIT_MS, its body included, throws as well.
 */
async function readJson(url) {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), FETCH_LIMIT_MS);
  try {
    const reply = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: limit.signal });
    if (reply.status !== 200) {
      throw new Error(`The call failed with status ${reply.status}.`);
    }
    // The await keeps the timer running until the body ends.
    return await reply.json();
  } finally {
    clearTimeout(timer);
  }
}

function readBff(path) {
  return readJson(`${bffUrl}${path}`);
}

function listPath(cursor) {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
  const eventType = byId('type-filter').value;
  if (eventType !== '') query.set('eventType', eventType);
  if (cursor !== null) query.set('cursor', cursor);
  return `/v1/webhooks?${query}`;
}

function clearSummary() {
  byId('summary-total').textContent = '';
  byId('summary-last-received').textContent = '';
  byId('summary-counts').replaceChildren();
}

function clearDetail() {
  byId('detail').hidden = true;
  byId('detail-id').textContent = '';
  byId('detail-data').textContent = '';
}

function setOlderCursor(cursor) {
  olderCursor = cursor;
  byId('older-page').hidden = cursor === null;
}

/**
 * The error state: the message, and no rows, summary, detail, or older page. It moves every
 * counter on first, so each request still open counts as late and its reply is dropped.
 */
function showError() {
  latestSummary += 1;
  latestList += 1;
  latestDetail += 1;
  byId('webhook-rows').replaceChildren();
  clearSummary();
  clearDetail();
  setOlderCursor(null);
  showStatus(UNREACHABLE);
}

function renderSummary(summary) {
  byId('summary-total').textContent = String(summary.total);
  byId('summary-last-received').textContent = summary.lastReceivedAt ?? 'Never';
  const counts = eventTypes
    .filter((eventType) => Object.hasOwn(summary.byEventType, eventType))
    .map((eventType) => {
      const item = document.createElement('li');
      item.dataset.eventType = eventType;
      item.textContent = `${eventType}: ${summary.byEventType[eventType]}`;
      return item;
    });
  byId('summary-counts').replaceChildren(...counts);
}

function cell(text, column) {
  const td = document.createElement('td');
  td.dataset.column = column;
  td.textContent = text;
  return td;
}

function webhookRow(view) {
  const row = document.createElement('tr');
  row.dataset.testid = 'webhook-row';
  row.dataset.webhookId = view.id;
  const open = document.createElement('button');
  open.type = 'button';
  open.textContent = 'Open';
  open.dataset.testid = 'open-webhook';
  open.setAttribute('aria-label', `Open ${view.id}`);
  open.addEventListener('click', () => openWebhook(view.id));
  const openCell = document.createElement('td');
  openCell.append(open);
  row.append(
    cell(view.eventType, 'type'),
    cell(view.resource, 'resource'),
    cell(view.action, 'action'),
    cell(view.subjectId, 'subject'),
    cell(view.receivedAt, 'received'),
    openCell,
  );
  return row;
}

/** Shows one list page. Its rows replace the rows on show, in the BFF order, newest first. */
function renderList(list) {
  byId('webhook-rows').replaceChildren(...list.data.map(webhookRow));
  setOlderCursor(list.nextCursor);
  showStatus(list.data.length === 0 ? EMPTY : '');
}

/**
 * Shows the summary reply while its request is the latest summary request. A failure counts only
 * while no newer list request has started, because the error state would clear that newer list.
 */
async function showSummaryReply(summaryRequest, listRequest) {
  try {
    const summary = await readBff('/v1/summary');
    if (summaryRequest === latestSummary) renderSummary(summary);
  } catch {
    if (summaryRequest === latestSummary && listRequest === latestList) showError();
  }
}

/** Shows the list reply while its request is the latest list request. */
async function showListReply(listRequest, cursor) {
  try {
    const list = await readBff(listPath(cursor));
    if (listRequest === latestList) renderList(list);
  } catch {
    if (listRequest === latestList) showError();
  }
}

/** Reads the summary and the first page again. The filter stays as selected. Each reply counts on its own. */
async function refresh() {
  const summaryRequest = ++latestSummary;
  const listRequest = ++latestList;
  showStatus(LOADING);
  await Promise.all([showSummaryReply(summaryRequest, listRequest), showListReply(listRequest, null)]);
}

/** Reads one list page: the first page with a null cursor, or the older page. */
async function loadList(cursor) {
  const listRequest = ++latestList;
  showStatus(LOADING);
  await showListReply(listRequest, cursor);
}

/** Opens one webhook. A failure counts only while no newer list request has started, as for the summary. */
async function openWebhook(id) {
  const detailRequest = ++latestDetail;
  const listRequest = latestList;
  try {
    const view = await readBff(`/v1/webhooks/${encodeURIComponent(id)}`);
    if (detailRequest !== latestDetail) return;
    byId('detail-id').textContent = view.id;
    byId('detail-data').textContent = JSON.stringify(view.data, null, 2);
    byId('detail').hidden = false;
  } catch {
    if (detailRequest === latestDetail && listRequest === latestList) showError();
  }
}

function fillTypeFilter() {
  const filter = byId('type-filter');
  for (const eventType of eventTypes) {
    const option = document.createElement('option');
    option.value = eventType;
    option.textContent = eventType;
    filter.append(option);
  }
}

/** Reads the config, then turns on the filter and the older page. It runs until it succeeds once. */
async function loadConfig() {
  configLoading = true;
  showStatus(LOADING);
  try {
    const config = await readJson('/config.json');
    bffUrl = config.bffUrl;
    eventTypes = config.eventTypes;
  } catch {
    showError();
    return;
  } finally {
    configLoading = false;
  }
  configLoaded = true;
  fillTypeFilter();
  byId('type-filter').addEventListener('change', () => loadList(null));
  byId('older-page').addEventListener('click', () => loadList(olderCursor));
}

/** Loads the page, and the config first if no load of it has succeeded. A click during that load adds nothing. */
async function load() {
  if (configLoading) return;
  if (!configLoaded) await loadConfig();
  if (configLoaded) await refresh();
}

byId('refresh').addEventListener('click', () => load());
load();
