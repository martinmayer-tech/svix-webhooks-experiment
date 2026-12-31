// The partner portal page. It keeps the token in memory only and writes text with textContent.
'use strict';
/* global document, fetch, URLSearchParams */

let partnerToken = '';
let knownTypes = [];
/** The endpoint whose log is open, and the cursor of its next page. */
let opened;
let nextCursor = null;
/** The endpoint that the form changes. The form registers a new one when it is undefined. */
let changing;
/** The endpoint whose signing secret is open. */
let secretOf;
/** Rises with each secret call, so a late reply never shows an old secret or that of another endpoint. */
let secretCalls = 0;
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
  const mark = endpoint.disabled ? ''
    + ' Disabled. It gets no webhooks, and events of this time never arrive. Fix the receiver, and then turn it on.' : '';
  return `${endpoint.url} (${authLabel(endpoint.auth)}, ${types})${mark}`;
}

function endpointButton(text, endpoint, run) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.setAttribute('aria-label', `${text === 'Deliveries' || text === 'Signing secret' ? `${text} of` : text} ${endpoint.url}`);
  button.addEventListener('click', () => run(endpoint));
  return button;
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
    item.append(text);
    if (endpoint.disabled) item.append(endpointButton('Turn on', endpoint, turnOn), ' ');
    item.append(
      endpointButton('Deliveries', endpoint, openDeliveries),
      ' ',
      endpointButton('Change', endpoint, startChange),
      ' ',
      endpointButton('Signing secret', endpoint, openSecret),
      ' ',
      endpointButton('Delete', endpoint, ({ id }) => deleteEndpoint(id)),
    );
    list.append(item);
  }
}

const endpointPath = (id) => `/v1/endpoints/${encodeURIComponent(id)}`;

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
    await call('DELETE', endpointPath(id));
    showMessage('Endpoint deleted.');
    if (opened?.id === id) closeDeliveries();
    if (secretOf?.id === id) hideSecret();
    if (changing?.id === id) endChange();
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
}

const openedPath = (rest) => `${endpointPath(opened.id)}/${rest}`;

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
  // The secret of another endpoint above this log is easy to copy by mistake.
  if (secretOf !== undefined && secretOf.id !== endpoint.id) hideSecret();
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

function turnOn({ id }) {
  return report(async () => {
    await call('POST', `${endpointPath(id)}/enable`);
    await refresh();
  }, 'Endpoint turned on.');
}

function hideSecret() {
  secretCalls += 1;
  secretOf = undefined;
  byId('secret-value').textContent = '';
  byId('secret').hidden = true;
}

/** Shows the secret that a call gives, unless a later call or a close came in between. */
async function showSecret(endpoint, method, path) {
  const mine = (secretCalls += 1);
  byId('secret-value').textContent = '';
  // Svix allows ten rotations a day, so a double click must not use two.
  byId('rotate-secret').disabled = true;
  try {
    const { key } = await call(method, `${endpointPath(endpoint.id)}/${path}`);
    if (mine === secretCalls) byId('secret-value').textContent = key;
  } finally {
    if (mine === secretCalls) byId('rotate-secret').disabled = false;
  }
}

function openSecret(endpoint) {
  secretOf = endpoint;
  byId('secret-title').textContent = `Signing secret of ${endpoint.url}`;
  byId('secret').hidden = false;
  return report(() => showSecret(endpoint, 'GET', 'secret'));
}

function rotateSecret() {
  const endpoint = secretOf;
  return report(async () => {
    try {
      await showSecret(endpoint, 'POST', 'secret/rotate');
    } catch (error) {
      // The rotation can have worked with its reply lost, so the page reads the secret in use.
      if (secretOf === endpoint) await showSecret(endpoint, 'GET', 'secret').catch(() => undefined);
      throw error;
    }
  }, `New signing secret for ${endpoint.url}. The old one works for 24 hours more.`);
}

/** Fills the form with the present values. The auth stays as it is until the partner picks another. */
function startChange(endpoint) {
  endChange();
  changing = endpoint;
  const form = byId('register-form');
  form.url.value = endpoint.url;
  form.description.value = endpoint.description;
  for (const tick of form.querySelectorAll('input[name="eventType"]')) tick.checked = endpoint.eventTypes.includes(tick.value);
  const keep = document.createElement('option');
  keep.value = 'keep';
  keep.textContent = `Keep the present one (${authLabel(endpoint.auth)})`;
  byId('auth-type').prepend(keep);
  byId('auth-type').value = 'keep';
  byId('form-title').textContent = `Change ${endpoint.url}`;
  byId('save-endpoint').textContent = 'Save';
  byId('cancel-change').hidden = false;
  showAuthFields();
  form.url.focus();
}

/** Makes the form register new endpoints again, with no value left. */
function endChange() {
  changing = undefined;
  byId('auth-type').querySelector('[value="keep"]')?.remove();
  byId('register-form').reset();
  byId('form-title').textContent = 'Register an endpoint';
  byId('save-endpoint').textContent = 'Register';
  byId('cancel-change').hidden = true;
  showAuthFields();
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

/** Sends only the fields that differ, so a change by another client in the meantime stays. */
async function saveChange(form, eventTypes) {
  const endpoint = changing;
  const body = {};
  if (form.url.value !== endpoint.url) body.url = form.url.value;
  if (form.description.value !== endpoint.description) body.description = form.description.value;
  if ([...eventTypes].sort().join() !== [...endpoint.eventTypes].sort().join()) body.eventTypes = eventTypes.length > 0 ? eventTypes : null;
  if (form.authType.value !== 'keep') body.auth = readAuth(form);
  if (Object.keys(body).length === 0) throw new Error('Change at least one field.');
  await call('PATCH', endpointPath(endpoint.id), body);
  if (changing === endpoint) endChange();
  // The open log and the open secret show the old URL.
  if (opened?.id === endpoint.id) closeDeliveries();
  if (secretOf?.id === endpoint.id) hideSecret();
  await refresh();
}

async function register(event) {
  event.preventDefault();
  const form = event.target;
  const eventTypes = [...form.querySelectorAll('input[name="eventType"]:checked')].map((tick) => tick.value);
  if (changing !== undefined) return report(() => saveChange(form, eventTypes), 'Endpoint changed.');
  const body = { url: form.url.value, auth: readAuth(form) };
  if (form.description.value !== '') body.description = form.description.value;
  if (eventTypes.length > 0) body.eventTypes = eventTypes;
  try {
    await call('POST', '/v1/endpoints', body);
    // A cleared form keeps a second click from registering the same URL again.
    if (changing === undefined) endChange();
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
  byId('cancel-change').addEventListener('click', endChange);
  byId('rotate-secret').addEventListener('click', rotateSecret);
  byId('hide-secret').addEventListener('click', hideSecret);
  byId('test-form').addEventListener('submit', sendTest);
  byId('replay-form').addEventListener('submit', replay);
  byId('status-filter').addEventListener('change', () => report(reloadAttempts));
  byId('refresh-attempts').addEventListener('click', () => report(reloadAttempts, 'Deliveries refreshed.'));
  byId('more-attempts').addEventListener('click', () => report(() => loadAttempts(true)));
  showAuthFields();
});
