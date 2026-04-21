const msg = document.getElementById('mensaje');

document.getElementById('formAlumno').addEventListener('submit', (e) => {
    e.preventDefault();
    procesarLogin('/api/login/alumno', { matricula: document.getElementById('matricula').value, password: document.getElementById('passwordAlumno').value });
});

document.getElementById('formPersonal').addEventListener('submit', (e) => {
    e.preventDefault();
    procesarLogin('/api/login/personal', { identificador: document.getElementById('identificador').value, password: document.getElementById('passwordPersonal').value });
});

async function procesarLogin(url, body) {
    try {
        const resp = await fetch(url, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        const data = await resp.json();
        if (!resp.ok) { msg.textContent = data.error; msg.className = "text-danger mt-2"; return; }
        localStorage.setItem('token', data.token);
        localStorage.setItem('usuario', data.usuario);
        localStorage.setItem('rol', data.rol);
        window.location.href = 'dashboard.html';
    } catch (e) { msg.textContent = "Error de servidor."; msg.className = "text-danger mt-2"; }
}