// The partner portal page. It keeps the token in memory only and writes text with textContent.
'use strict';
/* global document, fetch */

let partnerToken = '';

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
    item.append(text, remove);
    list.append(item);
  }
}

async function refresh() {
  const { data } = await call('GET', '/v1/endpoints');
  renderEndpoints(data);
}

async function loadEventTypes() {
  const { data } = await call('GET', '/v1/event-types');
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
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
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
  showAuthFields();
});
