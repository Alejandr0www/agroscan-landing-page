const menu = document.querySelector('#menu');
const navigation = document.querySelector('#navigation');
menu.addEventListener('click', () => { const open = navigation.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); });
navigation.addEventListener('click', event => { if (event.target.closest('a')) { navigation.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); } });
const authStatus = document.querySelector('#auth-status');
const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const loginTab = document.querySelector('#login-tab');
const registerTab = document.querySelector('#register-tab');
const accountStore = 'agroscan-demo-accounts-v1';

function accounts() {
  const saved = localStorage.getItem(accountStore);
  const values = saved ? JSON.parse(saved) : [];
  return Array.isArray(values) ? values : [];
}
function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
async function passwordDigest(password, salt) {
  const encoder = new TextEncoder();
  const saltBytes = new Uint8Array(salt.match(/.{2}/g).map(part => parseInt(part, 16)));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256'}, key, 256);
  return hex(new Uint8Array(bits));
}
function authTab(mode) {
  const registering = mode === 'register';
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  loginTab.setAttribute('aria-selected', String(!registering));
  registerTab.setAttribute('aria-selected', String(registering));
  authStatus.textContent = '';
}
function beginSession(account) {
  sessionStorage.setItem('agroscan-session', account.id);
  location.assign('dashboard.html');
}
loginTab.addEventListener('click', () => authTab('login'));
registerTab.addEventListener('click', () => authTab('register'));
document.querySelectorAll('[data-auth-open]').forEach(link => link.addEventListener('click', () => authTab(link.dataset.authOpen)));
registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = registerForm.querySelector('button[type="submit"]');
  const name = document.querySelector('#register-name').value.trim();
  const email = document.querySelector('#register-email').value.trim().toLowerCase();
  const password = document.querySelector('#register-password').value;
  const confirm = document.querySelector('#register-confirm').value;
  if (!name) { authStatus.textContent = 'Escribe tu nombre.'; return; }
  if (password !== confirm) { authStatus.textContent = 'Las contraseñas no coinciden.'; return; }
  button.disabled = true;
  try {
    if (!window.crypto || !crypto.subtle) throw new Error('crypto');
    const users = accounts();
    if (users.some(account => account.email === email)) { authStatus.textContent = 'Ya existe un perfil de prueba con ese correo en este navegador.'; return; }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const id = hex(crypto.getRandomValues(new Uint8Array(12)));
    const account = {id, name, email, role:document.querySelector('#role').value, salt, passwordHash:await passwordDigest(password, salt)};
    users.push(account);
    localStorage.setItem(accountStore, JSON.stringify(users));
    registerForm.reset();
    authStatus.textContent = '';
    beginSession(account);
  } catch (error) {
    authStatus.textContent = 'No se pudo guardar el perfil. Verifica que el navegador permita almacenamiento y usa la página publicada.';
  } finally { button.disabled = false; }
});
loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  const email = document.querySelector('#login-email').value.trim().toLowerCase();
  const password = document.querySelector('#login-password').value;
  button.disabled = true;
  try {
    const account = accounts().find(entry => entry.email === email);
    if (!account || await passwordDigest(password, account.salt) !== account.passwordHash) {
      authStatus.textContent = 'Correo o contraseña incorrectos. Si aún no tienes perfil de prueba, regístrate.';
      return;
    }
    loginForm.reset();
    authStatus.textContent = '';
    beginSession(account);
  } catch (error) {
    authStatus.textContent = 'No se pudo iniciar sesión en esta demo. Revisa la configuración del navegador.';
  } finally { button.disabled = false; }
});
document.querySelector('#contact-form').addEventListener('submit', event => { event.preventDefault(); document.querySelector('#contact-status').textContent = 'Gracias. Esta es una prueba: tu consulta no ha sido enviada.'; event.target.reset(); });
if (sessionStorage.getItem('agroscan-session')) {
  document.querySelectorAll('[data-auth-open="login"]').forEach(link => {
    link.textContent = 'Ir a mi panel';
    link.href = 'dashboard.html';
    link.addEventListener('click', event => { event.preventDefault(); location.assign('dashboard.html'); });
  });
}
if (location.hash === '#registro') authTab('register');

// Public, account-free diagnosis simulation.
const publicDemo = document.querySelector('#public-demo-form');
if (publicDemo) publicDemo.addEventListener('submit', event => {
  event.preventDefault();
  const choice = publicDemo.querySelector('input[name="demo-crop"]:checked');
  if (!choice) { publicDemo.reportValidity(); return; }
  const potato = choice.value === 'papa';
  const result = potato ? 'Posible rancha' : 'Posible roya';
  document.querySelector('#public-demo-result').innerHTML = '<p class="eyebrow">SIMULACIÓN · RESULTADO DE EJEMPLO</p><h3>' + result + '</h3><p>Cultivo: ' + (potato ? 'Papa' : 'Maíz') + '</p><p><span class="demo-severity">Severidad moderada</span> · Confianza ilustrativa: ' + (potato ? '86' : '82') + '%</p><p>Observa las hojas vecinas, registra los síntomas y solicita una evaluación técnica.</p><p class="demo-warning">No se analizó una fotografía real. Consulta a un especialista antes de aplicar cualquier producto.</p>';
});
