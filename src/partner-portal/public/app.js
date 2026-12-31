// The partner portal page. It keeps the token in memory only and writes text with textContent.
'use strict';
/* global document, fetch, URLSearchParams */

let partnerToken = '';
let knownTypes = [];
/** The endpoint whose log is open, and the cursor of its next page. */
let opened;
let nextCursor = null;
/** Rises with each log load, so a late reply never fills the log of another endpoint. */
let loads = 0;

const byId = (id) => document.getElementById(id);

function showMessage(text) {
  byId('message').textContent = text;
}

async function call(method, path, body) {
  const headers = { authorization: `Bearer ${partnerToken}` };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }
  const reply = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = reply.status === 204 ? undefined : await reply.json();
  if (!reply.ok) {
    const details = (data?.error?.details ?? []).map((d) => `${d.field}: ${d.message}`).join(', ');
    throw new Error(
      details ? `${data.error.message} ${details}` : (data?.error?.message ?? `Request failed: ${reply.status}`),
    );
  }
  return data;
}

function authLabel(auth) {
  if (auth.type === 'apiKey') return `API key in ${auth.headerName}`;
  if (auth.type === 'basic') return `Basic as ${auth.username}`;
  if (auth.type === 'bearer') return 'Bearer token';
  return 'No auth';
}

function endpointLabel(endpoint) {
  const types = endpoint.eventTypes.length === 0 ? 'all event types' : endpoint.eventTypes.join(', ');
  const mark = endpoint.disabled ? ' Disabled. It gets no webhooks. Delete it and register it again.' : '';
  return `${endpoint.url} (${authLabel(endpoint.auth)}, ${types})${mark}`;
}

function renderEndpoints(endpoints) {
  const list = byId('endpoints');
  list.replaceChildren();
  if (endpoints.length === 0) {
    const item = document.createElement('li');
    item.textContent = 'No endpoints yet.';
    list.append(item);
    return;
  }
  for (const endpoint of endpoints) {
    const item = document.createElement('li');
    item.dataset.endpointId = endpoint.id;
    const text = document.createElement('span');
    text.textContent = `${endpointLabel(endpoint)} `;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${endpoint.url}`);
    remove.addEventListener('click', () => deleteEndpoint(endpoint.id));
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'Deliveries';
    open.setAttribute('aria-label', `Deliveries of ${endpoint.url}`);
    open.addEventListener('click', () => openDeliveries(endpoint));
    item.append(text, open, ' ', remove);
    list.append(item);
  }
}

async function refresh() {
  const { data } = await call('GET', '/v1/endpoints');
  renderEndpoints(data);
}

async function loadEventTypes() {
  const { data } = await call('GET', '/v1/event-types');
  knownTypes = data;
  const box = byId('event-types');
  box.replaceChildren();
  for (const type of data) {
    const label = document.createElement('label');
    const tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.name = 'eventType';
    tick.value = type;
    label.append(tick, ` ${type}`);
    box.append(label);
  }
}

async function deleteEndpoint(id) {
  try {
    await call('DELETE', `/v1/endpoints/${encodeURIComponent(id)}`);
    showMessage('Endpoint deleted.');
    if (opened?.id === id) closeDeliveries();
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
}

const openedPath = (rest) => `/v1/endpoints/${encodeURIComponent(opened.id)}/${rest}`;

/** Runs one call and shows its result, or its error. */
async function report(run, text) {
  try {
    await run();
    if (text !== undefined) showMessage(text);
  } catch (error) {
    showMessage(error.message);
  }
}

function statusLabel(attempt) {
  return attempt.statusCode === null ? attempt.status : `${attempt.status} (${attempt.statusCode})`;
}

function attemptRow(attempt) {
  const row = document.createElement('tr');
  row.dataset.attemptId = attempt.id;
  const time = new Date(attempt.createdAt).toLocaleString();
  for (const text of [time, attempt.eventType ?? 'unknown', statusLabel(attempt), attempt.response, attempt.trigger]) {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.append(cell);
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Retry';
  retry.setAttribute('aria-label', `Retry ${attempt.eventType ?? 'message'} from ${time}`);
  retry.addEventListener('click', () =>
    report(
      () => call('POST', openedPath(`messages/${encodeURIComponent(attempt.messageId)}/retry`)),
      'Retry sent. Refresh to see the result.',
    ),
  );
  const action = document.createElement('td');
  action.append(retry);
  row.append(action);
  return row;
}

/** Loads the first page of the open log, or the next one after the rows it shows. */
async function loadAttempts(older = false) {
  const load = (loads += 1);
  const query = new URLSearchParams();
  if (byId('status-filter').value !== '') query.set('status', byId('status-filter').value);
  if (older && nextCursor !== null) query.set('cursor', nextCursor);
  const page = await call('GET', openedPath(`attempts?${query}`));
  if (load !== loads) return;
  const rows = page.data.map(attemptRow);
  if (older) byId('attempts').append(...rows);
  else byId('attempts').replaceChildren(...rows);
  nextCursor = page.nextCursor;
  byId('more-attempts').hidden = nextCursor === null;
  byId('no-attempts').hidden = byId('attempts').childElementCount > 0;
}

/** Clears the rows first, so no row or cursor of another filter stays when the load is slow or fails. */
function reloadAttempts() {
  nextCursor = null;
  byId('attempts').replaceChildren();
  byId('more-attempts').hidden = true;
  byId('no-attempts').hidden = true;
  return loadAttempts();
}

function closeDeliveries() {
  loads += 1;
  opened = undefined;
  byId('deliveries').hidden = true;
}

function openDeliveries(endpoint) {
  opened = endpoint;
  byId('deliveries-title').textContent = `Deliveries of ${endpoint.url}`;
  byId('status-filter').value = '';
  const types = endpoint.eventTypes.length === 0 ? knownTypes : endpoint.eventTypes;
  byId('test-type').replaceChildren(
    ...types.map((type) => {
      const option = document.createElement('option');
      option.value = type;
      option.textContent = type;
      return option;
    }),
  );
  byId('deliveries').hidden = false;
  return report(reloadAttempts);
}

function sendTest(event) {
  event.preventDefault();
  const eventType = byId('test-type').value;
  return report(() => call('POST', openedPath('test'), { eventType }), 'Test event sent. Refresh to see the result.');
}

function replay(event) {
  event.preventDefault();
  return report(
    () => call('POST', openedPath('replay'), { since: new Date(byId('since').value).toISOString() }),
    'Replay started. Refresh to see the results.',
  );
}

function showAuthFields() {
  const chosen = byId('auth-type').value;
  for (const block of document.querySelectorAll('[data-auth]')) {
    block.hidden = block.dataset.auth !== chosen;
  }
}

function readAuth(form) {
  const type = form.authType.value;
  if (type === 'bearer') return { type, token: form.bearerToken.value };
  if (type === 'apiKey') return { type, headerName: form.headerName.value, key: form.apiKey.value };
  if (type === 'basic') return { type, username: form.username.value, password: form.password.value };
  return { type: 'none' };
}

async function register(event) {
  event.preventDefault();
  const form = event.target;
  const eventTypes = [...form.querySelectorAll('input[name="eventType"]:checked')].map((tick) => tick.value);
  const body = { url: form.url.value, auth: readAuth(form) };
  if (form.description.value !== '') body.description = form.description.value;
  if (eventTypes.length > 0) body.eventTypes = eventTypes;
  try {
    await call('POST', '/v1/endpoints', body);
    for (const secret of ['bearerToken', 'apiKey', 'password']) form[secret].value = '';
    showMessage('Endpoint registered.');
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
}

async function signIn(event) {
  event.preventDefault();
  partnerToken = byId('token').value.trim();
  byId('token').value = '';
  try {
    await refresh();
    await loadEventTypes();
    byId('workspace').hidden = false;
    byId('sign-in').hidden = true;
    showMessage('Signed in.');
  } catch (error) {
    partnerToken = '';
    byId('workspace').hidden = true;
    showMessage(error.message);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  byId('token-form').addEventListener('submit', signIn);
  byId('register-form').addEventListener('submit', register);
  byId('auth-type').addEventListener('change', showAuthFields);
  byId('test-form').addEventListener('submit', sendTest);
  byId('replay-form').addEventListener('submit', replay);
  byId('status-filter').addEventListener('change', () => report(reloadAttempts));
  byId('refresh-attempts').addEventListener('click', () => report(reloadAttempts, 'Deliveries refreshed.'));
  byId('more-attempts').addEventListener('click', () => report(() => loadAttempts(true)));
  showAuthFields();
});
